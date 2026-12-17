import os
from datetime import datetime, timezone
from extensions import db, bcrypt


def utcnow_naive():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Admin(db.Model):
    __tablename__ = "admins"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow_naive, onupdate=utcnow_naive)
    login_attempts = db.Column(db.Integer, default=0, nullable=False)
    locked_until = db.Column(db.DateTime, nullable=True)

    def set_password(self, password):
        self.password_hash = bcrypt.generate_password_hash(password).decode("utf-8")

    def check_password(self, password):
        return bcrypt.check_password_hash(self.password_hash, password)


class Service(db.Model):
    __tablename__ = "services"
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    category = db.Column(db.String(100))
    short_description = db.Column(db.Text)
    detailed_description = db.Column(db.Text)
    key_features = db.Column(db.Text)
    technologies = db.Column(db.Text)
    benefits = db.Column(db.Text)
    how_it_works = db.Column(db.Text)
    examples = db.Column(db.Text)
    image_path = db.Column(db.String(255))
    is_active = db.Column(db.Boolean, default=True, nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow_naive, onupdate=utcnow_naive)


class Project(db.Model):
    __tablename__ = "projects"
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    category = db.Column(db.String(100))
    description = db.Column(db.Text)
    technologies = db.Column(db.Text)
    project_url = db.Column(db.String(500))
    status = db.Column(db.String(20), default="Draft", nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow_naive, onupdate=utcnow_naive)
    files = db.relationship("ProjectFile", backref="project", cascade="all, delete-orphan")


class ProjectFile(db.Model):
    __tablename__ = "project_files"
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    original_name = db.Column(db.String(255), nullable=False)
    stored_name = db.Column(db.String(255), nullable=False)
    file_type = db.Column(db.String(100))
    file_size = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)


class JobOpening(db.Model):
    __tablename__ = "job_openings"
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    department = db.Column(db.String(100))
    location = db.Column(db.String(255))
    employment_type = db.Column(db.String(100))
    description = db.Column(db.Text)
    qualification = db.Column(db.String(255))
    experience = db.Column(db.String(100))
    required_skills = db.Column(db.Text)
    salary = db.Column(db.String(100))
    deadline = db.Column(db.Date)
    status = db.Column(db.String(20), default="ACTIVE", nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow_naive, onupdate=utcnow_naive)
    applications = db.relationship("Application", backref="job", passive_deletes="all")


class Application(db.Model):
    __tablename__ = "applications"
    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(255), nullable=False)
    contact_number = db.Column(db.String(30), nullable=False)
    email = db.Column(db.String(255), nullable=False, index=True)
    college_name = db.Column(db.String(255), nullable=False)
    full_address = db.Column(db.Text, nullable=False)
    qualification = db.Column(db.String(100), nullable=False)
    cgpa_percentage = db.Column(db.Numeric(5, 2), nullable=False)
    graduation_year = db.Column(db.Integer, nullable=False)
    job_id = db.Column(db.Integer, db.ForeignKey("job_openings.id", ondelete="RESTRICT"), nullable=False, index=True)
    status = db.Column(db.String(30), default="NEW", nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow_naive, onupdate=utcnow_naive)
    resume = db.relationship("Resume", backref="application", uselist=False, cascade="all, delete-orphan")


class Resume(db.Model):
    __tablename__ = "resumes"
    id = db.Column(db.Integer, primary_key=True)
    application_id = db.Column(db.Integer, db.ForeignKey("applications.id", ondelete="CASCADE"), unique=True, nullable=False)
    original_name = db.Column(db.String(255), nullable=False)
    stored_name = db.Column(db.String(255), nullable=False)
    file_type = db.Column(db.String(100))
    file_size = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)


class ContactMessage(db.Model):
    __tablename__ = "contact_messages"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(255), nullable=False)
    email = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(50))
    subject = db.Column(db.String(255), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False, nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)


class PasswordResetOTP(db.Model):
    __tablename__ = "password_reset_otps"
    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey("admins.id", ondelete="CASCADE"), nullable=False, index=True)
    otp_hash = db.Column(db.String(255), nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)
    attempts = db.Column(db.Integer, default=0, nullable=False)
    resend_count = db.Column(db.Integer, default=0, nullable=False)
    last_sent_at = db.Column(db.DateTime, nullable=False)
    verified = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)


class AdminActivityLog(db.Model):
    __tablename__ = "admin_activity_logs"
    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey("admins.id", ondelete="SET NULL"), index=True)
    action = db.Column(db.String(255), nullable=False)
    details = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)
    admin = db.relationship("Admin")


class WebsiteSettings(db.Model):
    __tablename__ = "website_settings"
    id = db.Column(db.Integer, primary_key=True)
    company_name = db.Column(db.String(255))
    company_email = db.Column(db.String(255))
    contact_number = db.Column(db.String(50))
    address = db.Column(db.Text)
    logo_path = db.Column(db.String(255))
    website_title = db.Column(db.String(255))
    website_description = db.Column(db.Text)
    social_links = db.Column(db.Text)
    footer_information = db.Column(db.Text)
    updated_at = db.Column(db.DateTime, default=utcnow_naive, onupdate=utcnow_naive)


class InternshipApplication(db.Model):
    __tablename__ = "internship_applications"

    id = db.Column(db.Integer, primary_key=True)
    first_name = db.Column(db.String(100), nullable=False)
    last_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(255), nullable=False, index=True)
    phone = db.Column(db.String(30), nullable=False)
    college = db.Column(db.String(255), nullable=False)
    area_of_interest = db.Column(db.String(255), nullable=False)
    current_year = db.Column(db.String(50), nullable=False)
    location = db.Column(db.String(255), nullable=False)
    technical_skills = db.Column(db.Text)
    previous_experience = db.Column(db.Text)
    availability = db.Column(db.String(50), nullable=False)
    motivation = db.Column(db.Text)
    status = db.Column(db.String(30), default="NEW", nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow_naive, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow_naive, onupdate=utcnow_naive)

def seed_admin():
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_INITIAL_PASSWORD", "")
    if not email or not password:
        raise RuntimeError("Set ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD in the local .env before seeding an administrator.")
    admin = Admin.query.filter_by(email=email).first()
    if not admin:
        admin = Admin(email=email)
        db.session.add(admin)
    admin.set_password(password)
    admin.is_active = True
    return admin
