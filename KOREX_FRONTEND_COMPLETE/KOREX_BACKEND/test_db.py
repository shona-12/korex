import logging

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError
from sqlalchemy.exc import SQLAlchemyError

from config import Config


EXPECTED_DATABASE = "korex_db"


def main():
    if not Config.DATABASE_URL_CONFIGURED:
        print("MySQL connection failed: DATABASE_URL is empty in KOREX_BACKEND/.env.")
        return 1
    try:
        url = make_url(Config.SQLALCHEMY_DATABASE_URI)
    except (ArgumentError, ValueError):
        print("MySQL connection failed: DATABASE_URL is invalid. URL-encode special characters in the password.")
        return 1
    if (
        url.drivername != "mysql+pymysql"
        or url.host not in {"localhost", "127.0.0.1"}
        or url.port not in {None, 3306}
        or url.database != EXPECTED_DATABASE
        or url.username != "root"
        or not url.password
    ):
        print("MySQL connection failed: set DATABASE_URL for root@localhost:3306/korex_db, including the URL-encoded password.")
        return 1

    engine = None
    try:
        engine = create_engine(
            Config.SQLALCHEMY_DATABASE_URI,
            pool_pre_ping=True,
            connect_args={"connect_timeout": 5},
        )
        with engine.connect() as connection:
            database = connection.execute(text("SELECT DATABASE()")).scalar_one_or_none()
    except SQLAlchemyError as error:
        original = getattr(error, "orig", None)
        arguments = getattr(original, "args", ())
        driver_code = arguments[0] if arguments and isinstance(arguments[0], int) else "unknown"
        logging.error(
            "MySQL connection test failed (%s; MySQL driver code %s).",
            type(error).__name__,
            driver_code,
        )
        print("MySQL connection failed. Check MySQL, DATABASE_URL, password encoding, and permissions.")
        return 1
    finally:
        if engine is not None:
            engine.dispose()

    if database != EXPECTED_DATABASE:
        logging.error("Connected to an unexpected MySQL schema: %r", database)
        print(f"Connected to an unexpected database. Expected: {EXPECTED_DATABASE}")
        return 1

    print("MySQL connected successfully!")
    print(f"Database: {database}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
