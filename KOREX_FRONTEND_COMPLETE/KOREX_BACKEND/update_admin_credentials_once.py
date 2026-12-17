"""One-time interactive update of one KOREX admin's email and password."""

import getpass
import re
import secrets
import sys

from sqlalchemy import func, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError, IntegrityError, SQLAlchemyError

from app import app
from extensions import db
from models import Admin
from routes.auth import valid_password


LOCAL_PART = re.compile(r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$")
DOMAIN_LABEL = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$")


class UpdateAborted(Exception):
    pass


def valid_email(email):
    if len(email) > 254 or email.count("@") != 1:
        return False
    local, domain = email.rsplit("@", 1)
    if (
        not local
        or len(local) > 64
        or local.startswith(".")
        or local.endswith(".")
        or ".." in local
        or not LOCAL_PART.fullmatch(local)
    ):
        return False
    labels = domain.split(".")
    return (
        len(domain) <= 253
        and len(labels) >= 2
        and len(labels[-1]) >= 2
        and all(len(label) <= 63 and DOMAIN_LABEL.fullmatch(label) for label in labels)
    )


def validate_database_target():
    if not app.config["DATABASE_URL_CONFIGURED"]:
        raise UpdateAborted("DATABASE_URL is not configured; no changes were made.")
    try:
        database_url = make_url(app.config["SQLALCHEMY_DATABASE_URI"])
    except (ArgumentError, ValueError):
        raise UpdateAborted("DATABASE_URL is invalid; no changes were made.") from None

    if (
        database_url.drivername != "mysql+pymysql"
        or database_url.host not in {"localhost", "127.0.0.1"}
        or database_url.port not in {None, 3306}
        or database_url.database != "korex"
        or database_url.username != "root"
        or not database_url.password
    ):
        raise UpdateAborted(
            "DATABASE_URL must target root@localhost:3306/korex using mysql+pymysql; "
            "no changes were made."
        )


def update_admin(current_email, new_email, new_password):
    validate_database_target()
    with db.session.begin():
        selected_database = db.session.execute(text("SELECT DATABASE()")).scalar_one_or_none()
        if selected_database != "korex":
            raise UpdateAborted("The connected database is not korex; no changes were made.")

        admin = db.session.execute(
            select(Admin)
            .where(Admin.email == current_email)
            .with_for_update()
        ).scalar_one_or_none()
        if admin is None:
            raise UpdateAborted("No admin matched the current email; no changes were made.")

        duplicate = db.session.execute(
            select(Admin.id)
            .where(func.lower(Admin.email) == new_email, Admin.id != admin.id)
            .limit(1)
        ).scalar_one_or_none()
        if duplicate is not None:
            raise UpdateAborted("The new email is already in use; no changes were made.")

        password_holder = Admin()
        password_holder.set_password(new_password)
        result = db.session.execute(
            text(
                "UPDATE admins "
                "SET email = :new_email, password_hash = :password_hash "
                "WHERE id = :admin_id"
            ),
            {
                "new_email": new_email,
                "password_hash": password_holder.password_hash,
                "admin_id": admin.id,
            },
        )
        if result.rowcount != 1:
            raise UpdateAborted("The admin row was not updated exactly once; no changes were committed.")


def main():
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        print("Run this script from an interactive terminal.")
        return 1

    current_email = input("Current admin email: ").strip().lower()
    new_email = input("New admin email: ").strip().lower()
    if not valid_email(current_email):
        print("The current email is not a valid email address.")
        return 1
    if not valid_email(new_email):
        print("The new email is not a valid email address.")
        return 1
    if current_email == new_email:
        print("The new email must differ from the current email.")
        return 1

    new_password = getpass.getpass("New password: ")
    confirmation = getpass.getpass("Confirm new password: ")
    if not secrets.compare_digest(new_password, confirmation):
        print("The passwords do not match.")
        return 1
    if not valid_password(new_password):
        print("Use at least 8 characters with uppercase, lowercase, a digit, and a symbol.")
        return 1
    if len(new_password.encode("utf-8")) > 72:
        print("The password exceeds bcrypt's 72-byte input limit.")
        return 1

    if input("Type UPDATE to apply the change: ") != "UPDATE":
        print("Update cancelled; no changes were made.")
        return 1

    try:
        with app.app_context():
            update_admin(current_email, new_email, new_password)
    except UpdateAborted as error:
        print(str(error))
        return 1
    except IntegrityError:
        print("The database rejected the update; the transaction was rolled back.")
        return 1
    except SQLAlchemyError as error:
        print(
            "Database operation failed "
            f"({type(error).__name__}); the transaction was rolled back."
        )
        return 1

    print("Admin email and password updated successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
