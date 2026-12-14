import re
import secrets
import smtplib
from datetime import timedelta
from functools import wraps
from flask import Blueprint, request, session, jsonify, current_app
from flask_mail import Message
from extensions import db, bcrypt, mail, limiter
from models import Admin, PasswordResetOTP, AdminActivityLog, utcnow_naive

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


def admin_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("admin_id"):
            return jsonify(error="Authentication required."), 401
        admin = db.session.get(Admin, session["admin_id"])
        if not admin or not admin.is_active:
            session.clear()
            return jsonify(error="Authentication required."), 401
        if request.method in ("POST", "PUT", "PATCH", "DELETE"):
            token = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token")
            if not token or not secrets.compare_digest(token, session.get("csrf_token", "")):
                return jsonify(error="Invalid CSRF token."), 403
        return view(admin, *args, **kwargs)
    return wrapped


def log_activity(admin, action, details=None):
    db.session.add(AdminActivityLog(admin_id=admin.id, action=action, details=details))


@auth_bp.post("/auth/login")
@limiter.limit("5 per 10 minutes")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    admin = Admin.query.filter_by(email=email).first()
    if not admin or not admin.is_active:
        return jsonify(error="Invalid email or password."), 401
    if admin.locked_until and admin.locked_until > utcnow_naive():
        return jsonify(error="Account temporarily locked. Try again later."), 423
    if not admin.check_password(password):
        admin.login_attempts = (admin.login_attempts or 0) + 1
        if admin.login_attempts >= 5:
            admin.locked_until = utcnow_naive() + timedelta(minutes=15)
        db.session.commit()
        return jsonify(error="Invalid email or password."), 401
    admin.login_attempts = 0
    admin.locked_until = None
    log_activity(admin, "Admin logged in")
    db.session.commit()
    session.clear()
    session.permanent = bool(data.get("rememberMe", True))
    session["admin_id"] = admin.id
    session["csrf_token"] = secrets.token_urlsafe(32)
    return jsonify(admin={"id": admin.id, "email": admin.email}, csrf_token=session["csrf_token"])


@auth_bp.post("/auth/logout")
@admin_required
def logout(admin):
    log_activity(admin, "Admin logged out")
    db.session.commit()
    session.clear()
    return jsonify(message="Logged out.")


@auth_bp.get("/auth/session")
@admin_required
def auth_session(admin):
    return jsonify(admin={"id": admin.id, "email": admin.email}, csrf_token=session["csrf_token"])


@auth_bp.post("/auth/forgot-password/request")
@limiter.limit("3 per 10 minutes")
def request_reset():
    data = request.get_json(silent=True) or request.form
    email = str(data.get("email", "")).strip().lower()
    generic = "If the email is registered, an OTP will be sent."
    admin = Admin.query.filter_by(email=email).first()
    if not admin:
        return jsonify(message=generic)
    otp_record = PasswordResetOTP.query.filter_by(admin_id=admin.id).order_by(PasswordResetOTP.id.desc()).first()
    now = utcnow_naive()
    active_record = otp_record and otp_record.expires_at > now
    if active_record and otp_record.last_sent_at:
        elapsed = (now - otp_record.last_sent_at).total_seconds()
        if elapsed < 30:
            return jsonify(message=generic)
        if otp_record.resend_count >= 3:
            return jsonify(message=generic)
    otp = f"{secrets.randbelow(1000000):06d}"
    otp_hash = bcrypt.generate_password_hash(otp).decode("utf-8")
    record = PasswordResetOTP(
        admin_id=admin.id,
        otp_hash=otp_hash,
        expires_at=now + timedelta(minutes=5),
        attempts=0,
        resend_count=(otp_record.resend_count + 1 if active_record else 1),
        last_sent_at=now,
        verified=False
    )
    db.session.add(record)
    db.session.commit()
    try:
        mail.send(Message(
            subject="KOREX password reset OTP",
            recipients=[admin.email],
            body=f"Your KOREX password reset OTP is {otp}. It expires in 5 minutes."
        ))
    except (smtplib.SMTPException, OSError, RuntimeError):
        current_app.logger.exception("Password recovery email could not be sent.")
        record.otp_hash = bcrypt.generate_password_hash(secrets.token_urlsafe(16)).decode("utf-8")
        record.expires_at = utcnow_naive()
        db.session.commit()
        return jsonify(message=generic), 202
    return jsonify(message=generic)


@auth_bp.post("/auth/forgot-password/verify")
@limiter.limit("10 per 10 minutes")
def verify_reset():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    otp = str(data.get("otp", "")).strip()
    admin = Admin.query.filter_by(email=email).first()
    if not admin:
        return jsonify(error="Invalid or expired OTP."), 400
    record = PasswordResetOTP.query.filter_by(admin_id=admin.id, verified=False).order_by(PasswordResetOTP.id.desc()).first()
    if not record or record.expires_at < utcnow_naive():
        return jsonify(error="Invalid or expired OTP."), 400
    if record.attempts >= 5:
        return jsonify(error="Too many verification attempts."), 429
    if not re.fullmatch(r"\d{6}", otp) or not bcrypt.check_password_hash(record.otp_hash, otp):
        record.attempts += 1
        db.session.commit()
        return jsonify(error="Invalid or expired OTP."), 400
    record.verified = True
    db.session.commit()
    session.clear()
    session["password_reset_admin_id"] = admin.id
    session["password_reset_record_id"] = record.id
    session["password_reset_verified"] = True
    return jsonify(message="OTP verified.")


def valid_password(password):
    return len(password) >= 8 and re.search(r"[A-Z]", password) and re.search(r"[a-z]", password) and re.search(r"\d", password) and re.search(r"[^A-Za-z0-9]", password)


@auth_bp.post("/auth/forgot-password/reset")
@limiter.limit("5 per 10 minutes")
def reset_password():
    data = request.get_json(silent=True) or {}
    password = str(data.get("password", ""))
    confirm = str(data.get("confirmPassword", data.get("confirm_password", "")))
    if not valid_password(password):
        return jsonify(error="Password does not meet the required strength."), 400
    if password != confirm:
        return jsonify(error="Passwords do not match."), 400
    admin_id = session.get("password_reset_admin_id")
    record_id = session.get("password_reset_record_id")
    if not session.get("password_reset_verified") or not admin_id or not record_id:
        return jsonify(error="Verify the OTP before resetting the password."), 400
    record = db.session.get(PasswordResetOTP, record_id)
    admin = db.session.get(Admin, admin_id)
    if not record or not record.verified or record.expires_at < utcnow_naive():
        return jsonify(error="Reset session expired."), 400
    admin.set_password(password)
    record.otp_hash = bcrypt.generate_password_hash(secrets.token_urlsafe(16)).decode("utf-8")
    record.verified = False
    record.expires_at = utcnow_naive()
    admin.login_attempts = 0
    admin.locked_until = None
    log_activity(admin, "Password reset")
    db.session.commit()
    session.pop("password_reset_admin_id", None)
    session.pop("password_reset_record_id", None)
    session.pop("password_reset_verified", None)
    return jsonify(message="Password changed successfully.")
