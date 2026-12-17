import os
from flask import Flask, jsonify
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError, SQLAlchemyError

from config import Config
from extensions import db, migrate, bcrypt, mail, cors, limiter
from models import seed_admin


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    if not app.config["DATABASE_URL_CONFIGURED"]:
        app.logger.warning("DATABASE_URL is empty in KOREX_BACKEND/.env; MySQL-backed routes are unavailable.")
    if not os.getenv("SECRET_KEY") and not os.getenv("FLASK_SECRET_KEY"):
        app.logger.warning("SECRET_KEY is not configured; sessions will not survive application restarts.")
    if app.config["RATELIMIT_STORAGE_URI"].startswith("memory://"):
        if app.config["APP_ENV"] == "production":
            raise RuntimeError("Production requires a persistent RATELIMIT_STORAGE_URI such as Redis.")
        app.logger.warning("Rate limits use process-local memory in development; configure Redis for production.")

    db.init_app(app)
    migrate.init_app(app, db)
    bcrypt.init_app(app)
    mail.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}}, supports_credentials=True)
    limiter.init_app(app)

    from routes.auth import auth_bp
    from routes.services import services_bp
    from routes.projects import projects_bp
    from routes.careers import careers_bp
    from routes.applications import applications_bp
    from routes.internship_applications import internship_applications_bp
    from routes.messages import messages_bp
    from routes.dashboard import dashboard_bp
    from routes.settings import settings_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(services_bp)
    app.register_blueprint(projects_bp)
    app.register_blueprint(careers_bp)
    app.register_blueprint(applications_bp)
    app.register_blueprint(internship_applications_bp)
    app.register_blueprint(messages_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(settings_bp)

    @app.get("/")
    def welcome():
        return jsonify(message="Welcome to the KOREX backend.")

    @app.get("/api/health")
    def database_health():
        if not app.config["DATABASE_URL_CONFIGURED"]:
            return jsonify(
                status="error",
                message="DATABASE_URL is not configured in KOREX_BACKEND/.env.",
                database="korex",
            ), 503
        try:
            database_url = make_url(app.config["SQLALCHEMY_DATABASE_URI"])
        except (ArgumentError, ValueError):
            return jsonify(
                status="error",
                message="DATABASE_URL is invalid. URL-encode special characters in the password.",
                database="korex",
            ), 503
        if (
            database_url.drivername != "mysql+pymysql"
            or database_url.host not in {"localhost", "127.0.0.1"}
            or database_url.port not in {None, 3306}
            or database_url.database != "korex"
            or database_url.username != "root"
            or not database_url.password
        ):
            return jsonify(
                status="error",
                message="DATABASE_URL must target root@localhost:3306/korex using mysql+pymysql and include a password.",
                database="korex",
            ), 503
        try:
            with db.engine.connect() as connection:
                selected_database = connection.execute(text("SELECT DATABASE()")).scalar_one_or_none()
        except SQLAlchemyError as error:
            original = getattr(error, "orig", None)
            arguments = getattr(original, "args", ())
            driver_code = arguments[0] if arguments and isinstance(arguments[0], int) else "unknown"
            app.logger.error(
                "Database health check failed (%s; MySQL driver code %s).",
                type(error).__name__,
                driver_code,
            )
            return jsonify(
                status="error",
                message="KOREX backend could not connect to MySQL. Check DATABASE_URL, credentials, and database permissions.",
                database="korex",
            ), 503
        if selected_database != "korex":
            app.logger.error(
                "Database health check selected unexpected schema: %r",
                selected_database,
            )
            return jsonify(
                status="error",
                message="KOREX backend could not connect to MySQL.",
                database="korex",
            ), 503
        return jsonify(
            status="success",
            message="KOREX backend connected to MySQL",
            database="korex",
        ), 200

    @app.cli.command("seed-admin")
    def seed_admin_command():
        with app.app_context():
            admin = seed_admin()
            db.session.commit()
            print("Admin ready: " + admin.email)

    @app.errorhandler(413)
    def payload_too_large(_error):
        return jsonify(error="The uploaded file is too large."), 413

    @app.errorhandler(429)
    def too_many_requests(_error):
        return jsonify(error="Too many requests. Please wait and try again."), 429

    @app.errorhandler(500)
    def internal_error(_error):
        app.logger.exception("Unhandled server error")
        return jsonify(error="An internal server error occurred."), 500

    @app.errorhandler(SQLAlchemyError)
    def database_error(error):
        app.logger.error("Database request failed (%s).", type(error).__name__)
        return jsonify(error="KOREX could not query the database. Check DATABASE_URL, database connectivity, and the schema."), 503

    return app


app = create_app()

if __name__ == "__main__":
    debug_enabled = Config.APP_ENV == "development" and os.getenv("FLASK_DEBUG", "true").strip().lower() == "true"
    app.run(host="127.0.0.1", port=5000, debug=debug_enabled)
