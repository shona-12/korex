from datetime import date, datetime
from flask import Blueprint, request, jsonify
from extensions import db
from models import JobOpening
from routes.auth import admin_required, log_activity

careers_bp = Blueprint("careers", __name__, url_prefix="/api")


def job_json(job):
    return {
        "id": job.id, "title": job.title, "department": job.department, "location": job.location,
        "employmentType": job.employment_type, "description": job.description,
        "qualification": job.qualification, "experience": job.experience,
        "skills": [x.strip() for x in (job.required_skills or "").split(",\n") if x.strip()],
        "salary": job.salary, "deadline": job.deadline.isoformat() if job.deadline else None,
        "status": job.status
    }


@careers_bp.get("/jobs")
@careers_bp.get("/careers")
def public_jobs():
    today = date.today()
    jobs = JobOpening.query.filter(JobOpening.status == "ACTIVE").filter(
        (JobOpening.deadline.is_(None)) | (JobOpening.deadline >= today)
    ).order_by(JobOpening.created_at.desc()).all()
    return jsonify(items=[job_json(x) for x in jobs])


@careers_bp.get("/jobs/<int:job_id>")
@careers_bp.get("/careers/<int:job_id>")
def public_job(job_id):
    job = db.session.get(JobOpening, job_id)
    if not job or job.status != "ACTIVE" or (job.deadline and job.deadline < date.today()):
        return jsonify(error="Job not found or not active."), 404
    return jsonify(job_json(job))


@careers_bp.get("/admin/jobs")
@careers_bp.get("/admin/careers")
@admin_required
def admin_jobs(_admin):
    items = JobOpening.query.order_by(JobOpening.created_at.desc()).all()
    return jsonify(items=[job_json(x) for x in items])


@careers_bp.post("/admin/jobs")
@careers_bp.post("/admin/careers")
@admin_required
def create_job(admin):
    data = request.get_json(silent=True) or request.form
    title = str(data.get("title", "")).strip()
    if not title:
        return jsonify(error="Job title is required."), 400
    status = str(data.get("status", "ACTIVE")).upper()
    if status not in {"ACTIVE", "INACTIVE"}:
        return jsonify(error="Job status must be ACTIVE or INACTIVE."), 400
    job = JobOpening(
        title=title, department=data.get("department"), location=data.get("location"),
        employment_type=data.get("employmentType"), description=data.get("description"),
        qualification=data.get("qualification"), experience=data.get("experience"),
        required_skills=data.get("skills"), salary=data.get("salary"),
        status=status
    )
    if data.get("deadline"):
        try:
            job.deadline = datetime.strptime(str(data["deadline"]), "%Y-%m-%d").date()
        except ValueError:
            return jsonify(error="Invalid application deadline."), 400
    db.session.add(job)
    log_activity(admin, "Created job opening", title)
    db.session.commit()
    return jsonify(job_json(job)), 201


@careers_bp.put("/admin/jobs/<int:job_id>")
@careers_bp.patch("/admin/jobs/<int:job_id>")
@careers_bp.put("/admin/careers/<int:job_id>")
@careers_bp.patch("/admin/careers/<int:job_id>")
@admin_required
def update_job(admin, job_id):
    job = db.session.get(JobOpening, job_id)
    if not job:
        return jsonify(error="Job not found."), 404
    data = request.get_json(silent=True) or request.form
    mapping = {"title":"title","department":"department","location":"location","employmentType":"employment_type",
               "description":"description","qualification":"qualification","experience":"experience",
               "requiredSkills":"required_skills","skills":"required_skills","salary":"salary","status":"status"}
    for field, attr in mapping.items():
        if field in data:
            setattr(job, attr, str(data[field]).strip())
    if "deadline" in data:
        if not data["deadline"]:
            job.deadline = None
        else:
            try:
                job.deadline = datetime.strptime(str(data["deadline"]), "%Y-%m-%d").date()
            except ValueError:
                return jsonify(error="Invalid application deadline."), 400
    if not job.title:
        return jsonify(error="Job title is required."), 400
    if job.status not in {"ACTIVE", "INACTIVE"}:
        return jsonify(error="Job status must be ACTIVE or INACTIVE."), 400
    log_activity(admin, "Updated job opening", job.title)
    db.session.commit()
    return jsonify(job_json(job))


@careers_bp.delete("/admin/jobs/<int:job_id>")
@careers_bp.delete("/admin/careers/<int:job_id>")
@admin_required
def delete_job(admin, job_id):
    job = db.session.get(JobOpening, job_id)
    if not job:
        return jsonify(error="Job not found."), 404
    if job.applications:
        return jsonify(error="This job has applications. Set it to INACTIVE instead of deleting it."), 409
    title = job.title
    db.session.delete(job)
    log_activity(admin, "Deleted job opening", title)
    db.session.commit()
    return jsonify(message="Job opening deleted.")
