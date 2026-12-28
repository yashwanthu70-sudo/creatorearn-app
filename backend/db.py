import os

import mysql.connector

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


def get_db_connection():
    """Connects to MySQL using settings from .env (laptop) or Render's
    Environment page (server). Nothing secret is written in this file."""

    settings = {
        "host": os.getenv("DB_HOST", "127.0.0.1"),
        "port": int(os.getenv("DB_PORT", "3306")),
        "user": os.getenv("DB_USER", "root"),
        "password": os.getenv("DB_PASSWORD", ""),
        "database": os.getenv("DB_NAME", "creatorearn"),
        "connection_timeout": 15,
    }

    # Cloud databases (Aiven, TiDB Cloud ...) need an encrypted connection.
    # Set DB_SSL=1 on Render. Optionally set DB_SSL_CA to the CA file path.
    if os.getenv("DB_SSL") == "1":
        settings["ssl_disabled"] = False
        if os.getenv("DB_SSL_CA"):
            settings["ssl_ca"] = os.getenv("DB_SSL_CA")
    else:
        settings["ssl_disabled"] = True

    return mysql.connector.connect(**settings)