import re
from flask import Blueprint, request, jsonify
from extensions import db
from extensions import limiter
from models import ContactMessage
from routes.auth import admin_required, log_activity

messages_bp = Blueprint("messages", __name__, url_prefix="/api")


def message_json(item):
    return {
        "id": item.id, "name": item.name, "email": item.email, "phone": item.phone, "subject": item.subject,
        "message": item.message, "status": "Read" if item.is_read else "Unread",
        "receivedAt": item.created_at.isoformat() if item.created_at else None
    }


@messages_bp.post("/contact")
@messages_bp.post("/messages")
@limiter.limit("5 per minute")
def create_message():
    data = request.get_json(silent=True) or request.form
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip()
    phone = str(data.get("phone", "")).strip()
    subject = str(data.get("subject", "")).strip()
    message = str(data.get("message", "")).strip()
    if not all((name, email, subject, message)):
        return jsonify(error="Complete all contact form fields."), 400
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return jsonify(error="Enter a valid email address."), 400
    if len(name) > 255 or len(email) > 255 or len(phone) > 50 or len(subject) > 255:
        return jsonify(error="One or more contact fields exceed the allowed length."), 400
    item = ContactMessage(name=name, email=email, phone=phone, subject=subject, message=message)
    db.session.add(item)
    db.session.commit()
    return jsonify(message="Your message has been sent successfully."), 201


@messages_bp.get("/admin/messages")
@admin_required
def list_messages(_admin):
    items = ContactMessage.query.order_by(ContactMessage.created_at.desc()).all()
    return jsonify(items=[message_json(x) for x in items])


@messages_bp.patch("/admin/messages/<int:message_id>")
@admin_required
def update_message(admin, message_id):
    item = db.session.get(ContactMessage, message_id)
    if not item:
        return jsonify(error="Message not found."), 404
    data = request.get_json(silent=True) or {}
    if "isRead" in data:
        item.is_read = bool(data["isRead"])
    elif "status" in data:
        item.is_read = str(data["status"]).lower() == "read"
    log_activity(admin, "Updated contact message", item.subject)
    db.session.commit()
    return jsonify(message_json(item))


@messages_bp.delete("/admin/messages/<int:message_id>")
@admin_required
def delete_message(admin, message_id):
    item = db.session.get(ContactMessage, message_id)
    if not item:
        return jsonify(error="Message not found."), 404
    db.session.delete(item)
    log_activity(admin, "Deleted contact message", item.subject)
    db.session.commit()
    return jsonify(message="Message deleted.")
