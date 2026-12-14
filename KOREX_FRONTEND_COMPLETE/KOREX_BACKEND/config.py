import os
import secrets
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

_database_url = (os.getenv("DATABASE_URL") or "").strip()


class Config:
    APP_ENV = os.getenv("APP_ENV", "development").lower()
    _configured_secret = os.getenv("SECRET_KEY") or os.getenv("FLASK_SECRET_KEY")
    if APP_ENV == "production" and (not _configured_secret or len(_configured_secret) < 32):
        raise RuntimeError("Set a strong SECRET_KEY before starting in production.")
    SECRET_KEY = _configured_secret or secrets.token_hex(32)
    DATABASE_URL_CONFIGURED = bool(_database_url)
    SQLALCHEMY_DATABASE_URI = _database_url or "mysql+pymysql://localhost:3306/korex_db"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 280}
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SECURE = APP_ENV == "production" or os.getenv("SESSION_COOKIE_SECURE", "false").lower() == "true"
    SESSION_COOKIE_SAMESITE = os.getenv("SESSION_COOKIE_SAMESITE", "Lax")
    PERMANENT_SESSION_LIFETIME = timedelta(minutes=int(os.getenv("SESSION_EXPIRATION_MINUTES", "480")))
    MAX_CONTENT_LENGTH = 20 * 1024 * 1024
    UPLOAD_FOLDER = str(Path(__file__).resolve().parent / "uploads")
    MAX_RESUME_SIZE = 5 * 1024 * 1024
    MAX_PROJECT_FILE_SIZE = 20 * 1024 * 1024
    MAX_IMAGE_SIZE = 5 * 1024 * 1024
    ALLOWED_RESUME_EXTENSIONS = {"pdf", "doc", "docx"}
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_STRATEGY = "moving-window"
    RATELIMIT_HEADERS_ENABLED = True
    _configured_origins = os.getenv("CORS_ORIGINS")
    if APP_ENV == "production" and not _configured_origins:
        raise RuntimeError("Set production CORS_ORIGINS before starting.")
    CORS_ORIGINS = [
        origin.strip()
        for origin in (_configured_origins or "http://127.0.0.1:5500,http://localhost:5500").split(",")
        if origin.strip()
    ]
    if APP_ENV == "production" and any(
        origin == "*" or "localhost" in origin or "127.0.0.1" in origin
        for origin in CORS_ORIGINS
    ):
        raise RuntimeError("Production CORS_ORIGINS must contain only explicit public website origins.")
    MAIL_SERVER = os.getenv("MAIL_SERVER")
    MAIL_PORT = int(os.getenv("MAIL_PORT", "587"))
    MAIL_USE_TLS = os.getenv("MAIL_USE_TLS", "True").lower() == "true"
    MAIL_USE_SSL = os.getenv("MAIL_USE_SSL", "false").lower() == "true"
    MAIL_USERNAME = os.getenv("MAIL_USERNAME")
    MAIL_PASSWORD = os.getenv("MAIL_PASSWORD")
    MAIL_DEFAULT_SENDER = os.getenv("MAIL_DEFAULT_SENDER")
