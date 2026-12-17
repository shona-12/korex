import re

from flask import Blueprint, current_app, jsonify, request
from sqlalchemy.exc import SQLAlchemyError

from extensions import db, limiter
from models import InternshipApplication
from routes.auth import admin_required, log_activity

internship_applications_bp = Blueprint("internship_applications", __name__, url_prefix="/api")

REQUIRED_FIELDS = {
    "firstName": ("first_name", 100),
    "lastName": ("last_name", 100),
    "email": ("email", 255),
    "phone": ("phone", 30),
    "college": ("college", 255),
    "areaOfInterest": ("area_of_interest", 255),
    "currentYear": ("current_year", 50),
    "location": ("location", 255),
    "availability": ("availability", 50),
}
OPTIONAL_FIELDS = {
    "technicalSkills": ("technical_skills", 5000),
    "previousExperience": ("previous_experience", 10000),
    "motivation": ("motivation", 5000),
}
ALLOWED_STATUSES = {
    "NEW",
    "UNDER_REVIEW",
    "SHORTLISTED",
    "INTERVIEW_SCHEDULED",
    "SELECTED",
    "REJECTED",
}


def internship_application_summary(application):
    return {
        "id": application.id,
        "fullName": f"{application.first_name} {application.last_name}".strip(),
        "email": application.email,
        "college": application.college,
        "areaOfInterest": application.area_of_interest,
        "currentYear": application.current_year,
        "status": application.status,
        "applicationDate": application.created_at.isoformat() if application.created_at else None,
    }


def internship_application_details(application):
    return {
        **internship_application_summary(application),
        "firstName": application.first_name,
        "lastName": application.last_name,
        "phone": application.phone,
        "location": application.location,
        "technicalSkills": application.technical_skills,
        "previousExperience": application.previous_experience,
        "availability": application.availability,
        "motivation": application.motivation,
        "updatedAt": application.updated_at.isoformat() if application.updated_at else None,
    }


@internship_applications_bp.post("/internship-applications")
@limiter.limit("5 per minute")
def submit_internship_application():
    if not request.is_json:
        return jsonify(error="Content-Type must be application/json."), 415

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Request body must be a JSON object."), 400

    application_data = {}
    field_errors = {}

    for input_name, (model_name, max_length) in REQUIRED_FIELDS.items():
        value = data.get(input_name)
        if not isinstance(value, str):
            field_errors[input_name] = "This field is required and must be text."
            continue

        value = value.strip()
        if not value:
            field_errors[input_name] = "This field is required."
        elif len(value) > max_length:
            field_errors[input_name] = f"Must be {max_length} characters or fewer."
        else:
            application_data[model_name] = value

    email = application_data.get("email")
    if email and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        field_errors["email"] = "Enter a valid email address."

    for input_name, (model_name, max_length) in OPTIONAL_FIELDS.items():
        value = data.get(input_name)
        if value is None:
            application_data[model_name] = None
        elif not isinstance(value, str):
            field_errors[input_name] = "Must be text."
        else:
            value = value.strip()
            if len(value) > max_length:
                field_errors[input_name] = f"Must be {max_length} characters or fewer."
            else:
                application_data[model_name] = value or None

    if field_errors:
        return jsonify(error="Please correct the invalid fields.", fields=field_errors), 400

    application = InternshipApplication(**application_data)
    try:
        db.session.add(application)
        db.session.commit()
    except SQLAlchemyError as error:
        db.session.rollback()
        current_app.logger.error(
            "Internship application save failed (%s).",
            type(error).__name__,
        )
        return jsonify(error="Unable to submit your application right now. Please try again later."), 500

    return jsonify(
        message="Your internship application was submitted successfully.",
        applicationId=application.id,
    ), 201


@internship_applications_bp.get("/admin/internship-applications")
@admin_required
def list_internship_applications(_admin):
    applications = InternshipApplication.query.order_by(
        InternshipApplication.created_at.desc(),
        InternshipApplication.id.desc(),
    ).all()
    return jsonify(items=[internship_application_summary(item) for item in applications])


@internship_applications_bp.get("/admin/internship-applications/<int:application_id>")
@admin_required
def get_internship_application(_admin, application_id):
    application = db.session.get(InternshipApplication, application_id)
    if not application:
        return jsonify(error="Internship application not found."), 404
    return jsonify(internship_application_details(application))


@internship_applications_bp.patch("/admin/internship-applications/<int:application_id>/status")
@admin_required
def update_internship_application_status(admin, application_id):
    application = db.session.get(InternshipApplication, application_id)
    if not application:
        return jsonify(error="Internship application not found."), 404

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Invalid application status."), 400

    status = str(data.get("status", "")).strip().upper().replace(" ", "_")
    if status not in ALLOWED_STATUSES:
        return jsonify(error="Invalid application status."), 400

    application.status = status
    log_activity(
        admin,
        "Updated internship application status",
        f"Internship application {application.id}: {status}",
    )
    try:
        db.session.commit()
    except SQLAlchemyError as error:
        db.session.rollback()
        current_app.logger.error(
            "Internship application status update failed (%s).",
            type(error).__name__,
        )
        return jsonify(error="Could not update internship application status."), 500

    return jsonify(
        message="Internship application status updated.",
        applicationId=application.id,
        status=application.status,
    )
