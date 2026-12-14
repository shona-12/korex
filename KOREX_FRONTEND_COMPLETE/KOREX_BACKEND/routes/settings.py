import os, uuid
from flask import Blueprint, request, jsonify
from werkzeug.utils import secure_filename
from extensions import db
from models import WebsiteSettings
from file_validation import has_valid_image_content
from routes.auth import admin_required, log_activity

settings_bp = Blueprint("settings", __name__, url_prefix="/api")
LOGO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))


def settings_json(item):
    if not item:
        return {}
    return {
        "companyName": item.company_name, "companyEmail": item.company_email,
        "contactNumber": item.contact_number, "address": item.address,
        "logo": item.logo_path, "websiteTitle": item.website_title,
        "websiteDescription": item.website_description,
        "socialMediaLinks": item.social_links, "footerInformation": item.footer_information
    }


@settings_bp.get("/settings")
def public_settings():
    item = WebsiteSettings.query.first()
    return jsonify(settings_json(item))


@settings_bp.get("/admin/settings")
@admin_required
def get_admin_settings(_admin):
    item = WebsiteSettings.query.first()
    return jsonify(settings_json(item))


@settings_bp.put("/admin/settings")
@admin_required
def update_settings(admin):
    item = WebsiteSettings.query.first()
    if not item:
        item = WebsiteSettings()
        db.session.add(item)
    data = request.form
    mapping = {
        "companyName":"company_name","companyEmail":"company_email","contactNumber":"contact_number",
        "address":"address","websiteTitle":"website_title","websiteDescription":"website_description",
        "socialMediaLinks":"social_links","footerInformation":"footer_information"
    }
    for field, attr in mapping.items():
        if field in data:
            setattr(item, attr, str(data[field]).strip())
    logo = request.files.get("logo")
    if logo:
        if not has_valid_image_content(logo):
            return jsonify(error="Upload a valid PNG, JPEG, GIF, or WEBP logo."), 400
        logo.seek(0, os.SEEK_END)
        size = logo.tell()
        logo.seek(0)
        if size > 5 * 1024 * 1024:
            return jsonify(error="Logo must be 5 MB or smaller."), 400
        os.makedirs(LOGO_DIR, exist_ok=True)
        filename = f"{uuid.uuid4().hex}_{secure_filename(logo.filename)}"
        logo.save(os.path.join(LOGO_DIR, filename))
        item.logo_path = filename
    log_activity(admin, "Updated website settings")
    db.session.commit()
    return jsonify(settings_json(item))
