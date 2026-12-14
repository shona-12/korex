import os, uuid
from flask import Blueprint, request, jsonify, send_from_directory, current_app
from werkzeug.utils import secure_filename
from extensions import db
from sqlalchemy.exc import SQLAlchemyError
from models import Project, ProjectFile
from file_validation import has_valid_image_content, has_zip_signature
from routes.auth import admin_required, log_activity

projects_bp = Blueprint("projects", __name__, url_prefix="/api")
UPLOAD_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads", "projects"))


def project_json(project, include_private_files=False):
    private_files = [{
        "id": f.id, "name": f.original_name,
        "url": f"/api/admin/projects/files/{f.id}/download"
    } for f in project.files] if include_private_files else []
    images = [f for f in project.files if (f.file_type or "").startswith("image/")]
    return {
        "id": project.id, "title": project.title, "category": project.category,
        "description": project.description, "technologies": [x.strip() for x in (project.technologies or "").split(",\n") if x.strip()],
        "url": project.project_url, "status": project.status,
        "createdAt": project.created_at.isoformat() if project.created_at else None,
        "files": private_files,
        "images": [{"id": f.id, "url": f"/api/projects/files/{f.id}"} for f in images]
    }


@projects_bp.get("/projects")
def public_projects():
    items = Project.query.filter_by(status="Published").order_by(Project.created_at.desc()).all()
    return jsonify(items=[project_json(x) for x in items])


@projects_bp.get("/projects/<int:project_id>")
def public_project(project_id):
    item = Project.query.filter_by(id=project_id, status="Published").first_or_404()
    return jsonify(project_json(item))


@projects_bp.get("/admin/projects")
@admin_required
def admin_projects(_admin):
    items = Project.query.order_by(Project.created_at.desc()).all()
    return jsonify(items=[project_json(x, include_private_files=True) for x in items])


@projects_bp.post("/admin/projects")
@admin_required
def create_project(admin):
    data = request.form
    title = str(data.get("title", "")).strip()
    if not title:
        return jsonify(error="Project title is required."), 400
    project = Project(title=title, category=data.get("category"), description=data.get("description"),
                      technologies=data.get("technologies"), project_url=data.get("url"),
                      status=data.get("status", "Draft"))
    db.session.add(project)
    db.session.flush()
    created_paths = []
    try:
        save_project_uploads(project, request.files, created_paths)
    except ValueError as error:
        db.session.rollback()
        remove_uploaded_files(created_paths)
        return jsonify(error=str(error)), 400
    log_activity(admin, "Created project", title)
    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        remove_uploaded_files(created_paths)
        raise
    return jsonify(project_json(project, include_private_files=True)), 201


@projects_bp.put("/admin/projects/<int:project_id>")
@admin_required
def update_project(admin, project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify(error="Project not found."), 404
    data = request.form
    for field, attr in (("title","title"),("category","category"),("description","description"),
                        ("technologies","technologies"),("url","project_url"),("status","status")):
        if field in data:
            setattr(project, attr, str(data[field]).strip())
    if not project.title:
        return jsonify(error="Project title is required."), 400
    created_paths = []
    try:
        save_project_uploads(project, request.files, created_paths)
    except ValueError as error:
        db.session.rollback()
        remove_uploaded_files(created_paths)
        return jsonify(error=str(error)), 400
    log_activity(admin, "Updated project", project.title)
    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        remove_uploaded_files(created_paths)
        raise
    return jsonify(project_json(project, include_private_files=True))


@projects_bp.delete("/admin/projects/<int:project_id>")
@admin_required
def delete_project(admin, project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify(error="Project not found."), 404
    title = project.title
    db.session.delete(project)
    log_activity(admin, "Deleted project", title)
    db.session.commit()
    return jsonify(message="Project deleted.")


@projects_bp.get("/projects/files/<int:file_id>")
def public_project_file(file_id):
    file = db.session.get(ProjectFile, file_id)
    if not file or not (file.file_type or "").startswith("image/"):
        return jsonify(error="File not found."), 404
    if file.project.status != "Published":
        return jsonify(error="File not found."), 404
    return send_from_directory(UPLOAD_DIR, file.stored_name)


def save_project_uploads(project, files, created_paths):
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    for key in ("images", "files", "zip"):
        for file in files.getlist(key):
            save_project_file(project, file, key, created_paths)


def save_project_file(project, file, upload_kind, created_paths):
    if not file or not file.filename:
        return
    extension = os.path.splitext(file.filename)[1].lower()
    file.stream.seek(0, os.SEEK_END)
    size = file.stream.tell()
    file.seek(0)
    if size > current_app.config["MAX_PROJECT_FILE_SIZE"]:
        raise ValueError("Project files must be 20 MB or smaller.")
    is_image = upload_kind == "images" or (file.mimetype or "").startswith("image/")
    if upload_kind == "images" and not (file.mimetype or "").startswith("image/"):
        raise ValueError("Project image uploads must have an image content type.")
    if is_image:
        if not has_valid_image_content(file):
            raise ValueError("Project images must be valid PNG, JPEG, GIF, or WEBP files.")
        if size > current_app.config["MAX_IMAGE_SIZE"]:
            raise ValueError("Project images must be 5 MB or smaller.")
    if upload_kind == "zip" and (extension != ".zip" or not has_zip_signature(file)):
        raise ValueError("Project archive must be a valid ZIP file.")
    filename = f"{uuid.uuid4().hex}_{secure_filename(file.filename)}"
    stored_path = os.path.join(UPLOAD_DIR, filename)
    file.save(stored_path)
    created_paths.append(stored_path)
    db.session.add(ProjectFile(project_id=project.id, original_name=secure_filename(file.filename),
                               stored_name=filename, file_type=file.mimetype, file_size=size))


def remove_uploaded_files(paths):
    for path in paths:
        try:
            os.remove(path)
        except FileNotFoundError:
            continue


@projects_bp.get("/admin/projects/files/<int:file_id>/download")
@admin_required
def download_project_file(_admin, file_id):
    file = db.session.get(ProjectFile, file_id)
    if not file:
        return jsonify(error="File not found."), 404
    return send_from_directory(UPLOAD_DIR, file.stored_name, as_attachment=True, download_name=file.original_name)
