import os, uuid
from flask import Blueprint, request, jsonify, send_from_directory, current_app
from werkzeug.utils import secure_filename
from extensions import db
from models import Service
from file_validation import has_valid_image_content
from routes.auth import admin_required, log_activity

services_bp = Blueprint("services", __name__, url_prefix="/api")
UPLOAD_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads", "services"))


def service_json(item):
    return {
        "id": item.id, "title": item.title, "category": item.category,
        "shortDescription": item.short_description, "detailedDescription": item.detailed_description,
        "features": [x.strip() for x in (item.key_features or "").splitlines() if x.strip()],
        "technologies": [x.strip() for x in (item.technologies or "").split(",\n") if x.strip()],
        "benefits": item.benefits, "howItWorks": item.how_it_works, "examples": item.examples,
        "status": "Active" if item.is_active else "Inactive",
        "image": f"/api/uploads/services/{item.image_path}" if item.image_path else None,
        "createdAt": item.created_at.isoformat() if item.created_at else None
    }


@services_bp.get("/services")
def public_services():
    items = Service.query.filter_by(is_active=True).order_by(Service.created_at.desc()).all()
    return jsonify(items=[service_json(x) for x in items])


@services_bp.get("/services/<int:service_id>")
def public_service(service_id):
    item = Service.query.filter_by(id=service_id, is_active=True).first_or_404()
    return jsonify(service_json(item))


@services_bp.get("/admin/services")
@admin_required
def admin_services(_admin):
    items = Service.query.order_by(Service.created_at.desc()).all()
    return jsonify(items=[service_json(x) for x in items])


@services_bp.post("/admin/services")
@admin_required
def create_service(admin):
    data = request.form
    title = str(data.get("title", "")).strip()
    if not title:
        return jsonify(error="Service title is required."), 400
    try:
        image_path = save_image(request.files.get("image"))
    except ValueError as error:
        return jsonify(error=str(error)), 400
    item = Service(
        title=title, category=data.get("category"), short_description=data.get("shortDescription"),
        detailed_description=data.get("detailedDescription"),
        key_features=data.get("features"), technologies=data.get("technologies"),
        benefits=data.get("benefits"), how_it_works=data.get("howItWorks"), examples=data.get("examples"),
        is_active=str(data.get("status", "Active")).lower() == "active", image_path=image_path
    )
    db.session.add(item)
    log_activity(admin, "Created service", title)
    db.session.commit()
    return jsonify(service_json(item)), 201


@services_bp.put("/admin/services/<int:service_id>")
@admin_required
def update_service(admin, service_id):
    item = db.session.get(Service, service_id)
    if not item:
        return jsonify(error="Service not found."), 404
    data = request.form
    for field, attr in (("title","title"),("category","category"),("shortDescription","short_description"),
                        ("detailedDescription","detailed_description"),("features","key_features"),
                        ("technologies","technologies"),("benefits","benefits"),("howItWorks","how_it_works"),("examples","examples")):
        if field in data:
            setattr(item, attr, str(data[field]).strip())
    if "status" in data:
        item.is_active = str(data["status"]).lower() == "active"
    if request.files.get("image"):
        try:
            item.image_path = save_image(request.files["image"])
        except ValueError as error:
            return jsonify(error=str(error)), 400
    if not item.title:
        return jsonify(error="Service title is required."), 400
    log_activity(admin, "Updated service", item.title)
    db.session.commit()
    return jsonify(service_json(item))


@services_bp.delete("/admin/services/<int:service_id>")
@admin_required
def delete_service(admin, service_id):
    item = db.session.get(Service, service_id)
    if not item:
        return jsonify(error="Service not found."), 404
    title = item.title
    db.session.delete(item)
    log_activity(admin, "Deleted service", title)
    db.session.commit()
    return jsonify(message="Service deleted.")


def save_image(file):
    if not file:
        return None
    if not has_valid_image_content(file):
        raise ValueError("Upload a valid PNG, JPEG, GIF, or WEBP image.")
    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)
    if size > current_app.config["MAX_IMAGE_SIZE"]:
        raise ValueError("Service images must be 5 MB or smaller.")
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    filename = f"{uuid.uuid4().hex}_{secure_filename(file.filename)}"
    file.save(os.path.join(UPLOAD_DIR, filename))
    return filename


@services_bp.get("/uploads/services/<path:filename>")
def service_image(filename):
    return send_from_directory(UPLOAD_DIR, filename)
