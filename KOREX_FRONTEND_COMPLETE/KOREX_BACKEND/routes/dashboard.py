from flask import Blueprint, jsonify
from models import Service, Project, JobOpening, Application, AdminActivityLog
from routes.auth import admin_required

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api")


@dashboard_bp.get("/admin/dashboard")
@dashboard_bp.get("/dashboard")
@admin_required
def dashboard(_admin):
    from routes.applications import application_json
    return jsonify(
        totalServices=Service.query.count(),
        totalProjects=Project.query.count(),
        activeJobs=JobOpening.query.filter_by(status="ACTIVE").count(),
        inactiveJobs=JobOpening.query.filter_by(status="INACTIVE").count(),
        totalApplications=Application.query.count(),
        newApplications=Application.query.filter_by(status="NEW").count(),
        recentApplications=[application_json(x) for x in Application.query.order_by(Application.created_at.desc()).limit(5).all()],
        recentProjects=[{
            "id": x.id, "title": x.title, "category": x.category, "description": x.description,
            "status": x.status, "createdAt": x.created_at.isoformat() if x.created_at else None
        } for x in Project.query.order_by(Project.created_at.desc()).limit(5).all()],
        recentActivities=[{
            "id": x.id, "action": x.action, "details": x.details,
            "createdAt": x.created_at.isoformat() if x.created_at else None
        } for x in AdminActivityLog.query.order_by(AdminActivityLog.created_at.desc()).limit(10).all()]
    )
