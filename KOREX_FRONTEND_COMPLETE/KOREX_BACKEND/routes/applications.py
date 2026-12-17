import os, re, uuid
from datetime import date
from flask import Blueprint, request, jsonify, send_from_directory, current_app
from werkzeug.utils import secure_filename
from sqlalchemy.exc import SQLAlchemyError
from extensions import db, limiter
from models import JobOpening, Application, Resume
from file_validation import has_valid_resume_content
from routes.auth import admin_required, log_activity

applications_bp = Blueprint("applications", __name__, url_prefix="/api")
RESUME_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads", "resumes"))
ALLOWED = {
    ".pdf": {"application/pdf", "application/octet-stream"},
    ".doc": {"application/msword", "application/octet-stream"},
    ".docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
    },
}


def application_json(application):
    return {
        "id": application.id, "fullName": application.full_name, "phone": application.contact_number,
        "email": application.email, "address": application.full_address, "college": application.college_name,
        "qualification": application.qualification, "cgpa": float(application.cgpa_percentage),
        "graduationYear": application.graduation_year, "jobId": application.job_id,
        "position": application.job.title if application.job else "", "status": application.status,
        "applicationDate": application.created_at.isoformat() if application.created_at else None,
        "resumeName": application.resume.original_name if application.resume else None,
        "resumeId": application.resume.id if application.resume else None
    }


@applications_bp.post("/applications")
@limiter.limit("5 per minute")
def submit_application():
    data = request.form
    required = ("fullName","phone","email","college","address","qualification","cgpa","graduationYear","jobId")
    missing = [field for field in required if not str(data.get(field, "")).strip()]
    if missing:
        return jsonify(error="Complete all required application fields."), 400
    try:
        job_id = int(data["jobId"])
    except ValueError:
        return jsonify(error="Select a valid job opening."), 400
    job = db.session.get(JobOpening, job_id)
    if not job or job.status != "ACTIVE" or (job.deadline and job.deadline < date.today()):
        return jsonify(error="This job is not active or has expired."), 400
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", str(data["email"]).strip()):
        return jsonify(error="Enter a valid email address."), 400
    digits = re.sub(r"\D", "", str(data["phone"]))
    if not 7 <= len(digits) <= 15:
        return jsonify(error="Enter a valid contact number."), 400
    try:
        cgpa = float(data["cgpa"])
        year = int(data["graduationYear"])
    except ValueError:
        return jsonify(error="CGPA and graduation year must be numeric."), 400
    if cgpa < 0 or cgpa > 100 or year < 1950 or year > date.today().year + 10:
        return jsonify(error="Enter valid education details."), 400
    file = request.files.get("resume")
    if not file or not file.filename:
        return jsonify(error="Resume is required."), 400
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED or file.mimetype not in ALLOWED[ext] or not has_valid_resume_content(file, ext):
        return jsonify(error="Resume must be PDF, DOC or DOCX."), 400
    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)
    if size > current_app.config["MAX_RESUME_SIZE"]:
        return jsonify(error="Resume must be 5 MB or smaller."), 400
    os.makedirs(RESUME_DIR, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}_{secure_filename(file.filename)}"
    file.save(os.path.join(RESUME_DIR, stored_name))
    stored_path = os.path.join(RESUME_DIR, stored_name)
    try:
        application = Application(full_name=str(data["fullName"]).strip(), contact_number=str(data["phone"]).strip(),
                                  email=str(data["email"]).strip(), college_name=str(data["college"]).strip(),
                                  full_address=str(data["address"]).strip(), qualification=str(data["qualification"]).strip(),
                                  cgpa_percentage=cgpa, graduation_year=year, job_id=job.id, status="NEW")
        db.session.add(application)
        db.session.flush()
        db.session.add(Resume(application_id=application.id, original_name=secure_filename(file.filename),
                              stored_name=stored_name, file_type=file.mimetype, file_size=size))
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        try:
            os.remove(stored_path)
        except FileNotFoundError:
            pass
        raise
    return jsonify(message="Application submitted successfully.", application=application_json(application)), 201


@applications_bp.get("/admin/applications")
@admin_required
def list_applications(_admin):
    items = Application.query.order_by(Application.created_at.desc()).all()
    return jsonify(items=[application_json(x) for x in items])


@applications_bp.get("/admin/applications/<int:application_id>")
@admin_required
def get_application(_admin, application_id):
    item = db.session.get(Application, application_id)
    if not item:
        return jsonify(error="Application not found."), 404
    return jsonify(application_json(item))


@applications_bp.patch("/admin/applications/<int:application_id>/status")
@admin_required
def update_application_status(admin, application_id):
    item = db.session.get(Application, application_id)
    if not item:
        return jsonify(error="Application not found."), 404
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).upper().replace(" ", "_")
    allowed = {"NEW","UNDER_REVIEW","SHORTLISTED","INTERVIEW_SCHEDULED","SELECTED","REJECTED"}
    if status not in allowed:
        return jsonify(error="Invalid application status."), 400
    item.status = status
    log_activity(admin, "Updated application status", f"{item.full_name}: {status}")
    db.session.commit()
    return jsonify(application_json(item))


@applications_bp.get("/admin/applications/<int:application_id>/resume")
@admin_required
def download_resume(_admin, application_id):
    application = db.session.get(Application, application_id)
    if not application or not application.resume:
        return jsonify(error="Resume not found."), 404
    return send_from_directory(RESUME_DIR, application.resume.stored_name,
                               as_attachment=True, download_name=application.resume.original_name)


@applications_bp.delete("/admin/applications/<int:application_id>")
@admin_required
def delete_application(admin, application_id):
    application = db.session.get(Application, application_id)
    if not application:
        return jsonify(error="Application not found."), 404
    if application.resume:
        try:
            os.remove(os.path.join(RESUME_DIR, application.resume.stored_name))
        except FileNotFoundError:
            pass
    db.session.delete(application)
    log_activity(admin, "Deleted application", application.full_name)
    db.session.commit()
    return jsonify(message="Application deleted.")
