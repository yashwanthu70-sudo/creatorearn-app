
import base64
import io
import random
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import threading
import time
import urllib.parse
import urllib.request

from datetime import datetime, timedelta
from functools import wraps
from email.message import EmailMessage

from flask import Flask, jsonify, request, g, send_from_directory
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

from db import get_db_connection

# Load .env settings
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


app = Flask(__name__)

# Set ALLOWED_ORIGINS in .env (comma separated) to allow only your site,
# for example ALLOWED_ORIGINS=https://yoursite.com
_origins = [
    o.strip()
    for o in (os.getenv("ALLOWED_ORIGINS") or "").split(",")
    if o.strip()
]

if _origins:
    CORS(app, origins=_origins)
else:
    CORS(app)

# ------------------------------------------------------------
# VIDEO UPLOAD SETTINGS
# ------------------------------------------------------------

UPLOAD_FOLDER = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "uploads"
)

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app.config["MAX_CONTENT_LENGTH"] = 200 * 1024 * 1024

ALLOWED_VIDEO_EXTENSIONS = {
    ".mp4", ".mov", ".webm", ".m4v"
}

# ------------------------------------------------------------
# SETTINGS
# ------------------------------------------------------------

OTP_LIFETIME = 600
OTP_COOLDOWN = int(os.getenv("OTP_COOLDOWN", "30"))
MAX_OTP_TRIES = 5

TOKEN_LIFETIME_DAYS = 30

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

otp_store = {}
reset_tokens = {}
store_lock = threading.Lock()


# ------------------------------------------------------------
# SMALL HELPERS
# ------------------------------------------------------------

def normalize_phone(value):
    value = str(value).strip()

    if not re.fullmatch(r"\+?[\d\s\-()]+", value):
        return None

    digits = re.sub(r"\D", "", value)

    if not value.startswith("+"):
        if len(digits) == 11 and digits.startswith("0"):
            digits = digits[1:]

        if len(digits) == 10:
            digits = "91" + digits

    if not 11 <= len(digits) <= 15:
        return None

    return "+" + digits


def clean_contact(value):
    value = str(value).strip()

    if "@" in value:
        if EMAIL_PATTERN.match(value):
            return "email", value.lower()
        return None, None

    phone = normalize_phone(value)

    if phone:
        return "phone", phone

    return None, None


def hash_otp(salt, otp):
    return hashlib.sha256((salt + otp).encode()).hexdigest()


def close_all(cursor, connection):
    if cursor:
        cursor.close()

    if connection and connection.is_connected():
        connection.close()


# ------------------------------------------------------------
# SECURE LOGIN TOKEN HELPERS
# ------------------------------------------------------------

def create_auth_token(cursor, user_id):
    token = secrets.token_urlsafe(32)

    token_hash = hashlib.sha256(
        token.encode()
    ).hexdigest()

    expires_at = datetime.now() + timedelta(
        days=TOKEN_LIFETIME_DAYS
    )

    cursor.execute(
        """
        INSERT INTO user_sessions
        (user_id, token_hash, expires_at)
        VALUES (%s, %s, %s)
        """,
        (user_id, token_hash, expires_at)
    )

    return token


def require_auth(route_function):

    @wraps(route_function)
    def wrapper(*args, **kwargs):

        authorization = request.headers.get(
            "Authorization", ""
        )

        if not authorization.startswith("Bearer "):
            return jsonify({
                "message": "Please sign in first."
            }), 401

        token = authorization[7:].strip()

        if not token:
            return jsonify({
                "message": "Invalid login token."
            }), 401

        token_hash = hashlib.sha256(
            token.encode()
        ).hexdigest()

        connection = None
        cursor = None

        try:
            connection = get_db_connection()
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT user_id
                FROM user_sessions
                WHERE token_hash = %s
                AND expires_at > NOW()
                LIMIT 1
                """,
                (token_hash,)
            )

            session = cursor.fetchone()

            if session is None:
                return jsonify({
                    "message": "Your login has expired. Please sign in again."
                }), 401

            g.user_id = session[0]
            g.token_hash = token_hash

        except Exception as error:
            print("Authentication error:", error)

            return jsonify({
                "message": "Could not verify your login."
            }), 500

        finally:
            close_all(cursor, connection)

        return route_function(*args, **kwargs)

    return wrapper


def optional_user_id():
    """Returns the signed-in user's id, or None for visitors."""

    authorization = request.headers.get("Authorization", "")

    if not authorization.startswith("Bearer "):
        return None

    token = authorization[7:].strip()

    if not token:
        return None

    token_hash = hashlib.sha256(token.encode()).hexdigest()

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT user_id
            FROM user_sessions
            WHERE token_hash = %s
            AND expires_at > NOW()
            LIMIT 1
            """,
            (token_hash,)
        )

        row = cursor.fetchone()

        return row[0] if row else None

    except Exception as error:
        print("Optional auth error:", error)
        return None

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# EMAIL AND SMS HELPERS
# ------------------------------------------------------------

def send_email(to_address, subject, body):

    host = os.getenv("SMTP_HOST")
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    sender = os.getenv("SMTP_FROM") or user

    if not host or not user or not password or not sender:
        raise ValueError(
            "SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM must be configured."
        )

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = to_address
    message.set_content(body)

    with smtplib.SMTP(host, port, timeout=15) as server:
        server.starttls()
        server.login(user, password)
        server.send_message(message)


def send_sms(to_number, body):

    sid = os.getenv("TWILIO_ACCOUNT_SID")
    token = os.getenv("TWILIO_AUTH_TOKEN")

    if not sid or not token or not os.getenv("TWILIO_FROM"):
        raise ValueError("Twilio settings are not configured.")

    url = (
        "https://api.twilio.com/2010-04-01/Accounts/"
        + sid + "/Messages.json"
    )

    data = urllib.parse.urlencode({
        "To": to_number,
        "From": os.getenv("TWILIO_FROM"),
        "Body": body
    }).encode()

    login = base64.b64encode(
        (sid + ":" + token).encode()
    ).decode()

    api_request = urllib.request.Request(url, data=data)
    api_request.add_header(
        "Authorization", "Basic " + login
    )

    urllib.request.urlopen(api_request, timeout=15).read()


def email_is_configured():
    return all(
        os.getenv(name)
        for name in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD")
    )


def deliver_otp(kind, contact, otp):
    """Returns "sent", "console" or "failed"."""

    text = (
        "Your CreatorEarn OTP is " + otp +
        ". It works for 10 minutes. Do not share it with anyone."
    )

    if kind == "email":

        if not email_is_configured():
            # Local testing: email is not set up, so show the OTP here.
            print("=" * 50)
            print("EMAIL IS NOT SET UP (SMTP_PASSWORD is empty in .env).")
            print("OTP for " + contact + " is: " + otp)
            print("=" * 50)
            return "console"

        try:
            send_email(
                contact,
                "Your CreatorEarn OTP",
                text
            )
            print("OTP email sent to " + contact)
            return "sent"

        except Exception as error:
            print(
                "OTP email delivery failed:",
                type(error).__name__,
                error
            )
            return "failed"

    try:
        send_sms(contact, text)
        print("OTP SMS sent.")
        return "sent"

    except Exception as error:
        print(
            "OTP SMS delivery failed:",
            type(error).__name__,
            error
        )
        return "failed"


# ------------------------------------------------------------
# DATABASE SCHEMA
# ------------------------------------------------------------

ALLOWED_FILTERS = {
    "none",
    "grayscale(100%)",
    "sepia(100%)",
    "brightness(1.3)",
    "contrast(1.5)",
    "saturate(1.8)",
    "sepia(40%) saturate(1.4)",
    "saturate(1.1) hue-rotate(-20deg) brightness(1.05)",
    "sepia(60%) contrast(1.1) brightness(0.9)",
    "contrast(0.85) brightness(1.15) saturate(0.8)"
}

ALLOWED_SPEEDS = (0.5, 1.0, 1.5, 2.0)


def clean_filter(value):
    value = (value or "none").strip()
    return value if value in ALLOWED_FILTERS else "none"


def clean_speed(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 1.0
    return number if number in ALLOWED_SPEEDS else 1.0


def ensure_schema():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SHOW COLUMNS FROM users LIKE 'phone'"
        )

        if cursor.fetchone() is None:
            cursor.execute(
                """
                ALTER TABLE users
                ADD COLUMN phone VARCHAR(20) NULL UNIQUE
                """
            )

        # Add any missing video columns. Each one is separate, so one
        # problem never stops the others.
        for column, definition in (
            ("file_size", "BIGINT NULL"),
            ("created_at", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"),
            ("hidden_from_grid", "TINYINT(1) NOT NULL DEFAULT 0"),
            ("hide_likes", "TINYINT(1) NOT NULL DEFAULT 0"),
            ("comments_off", "TINYINT(1) NOT NULL DEFAULT 0"),
            ("filter_css", "VARCHAR(80) NOT NULL DEFAULT 'none'"),
            ("playback_speed", "FLOAT NOT NULL DEFAULT 1")
        ):
            try:
                cursor.execute(
                    "SHOW COLUMNS FROM videos LIKE %s", (column,)
                )

                exists = cursor.fetchall()

                if not exists:
                    cursor.execute(
                        "ALTER TABLE videos ADD COLUMN "
                        + column + " " + definition
                    )
                    print("Added videos column:", column)

            except Exception as column_error:
                print(
                    "Could not add videos column",
                    column, ":", column_error
                )

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS video_likes (
                video_id BIGINT NOT NULL,
                user_id INT NOT NULL,
                PRIMARY KEY (video_id, user_id)
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS video_comments (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                video_id BIGINT NOT NULL,
                user_id INT NOT NULL,
                comment_text VARCHAR(500) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX (video_id)
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_earnings (
                user_id INT PRIMARY KEY,
                correct INT NOT NULL DEFAULT 0,
                wrong INT NOT NULL DEFAULT 0,
                skipped INT NOT NULL DEFAULT 0
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS captcha_challenges (
                id VARCHAR(40) PRIMARY KEY,
                user_id INT NOT NULL,
                answer VARCHAR(20) NOT NULL,
                created_at BIGINT NOT NULL,
                used TINYINT NOT NULL DEFAULT 0
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS legacy_wallet_migrations (
                user_id INT PRIMARY KEY,
                migrated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS withdrawals (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                amount_paise INT NOT NULL,
                method VARCHAR(20) NOT NULL,
                upi_id VARCHAR(80) NULL,
                account_name VARCHAR(80) NULL,
                account_number VARCHAR(25) NULL,
                ifsc VARCHAR(15) NULL,
                status VARCHAR(10) NOT NULL,
                created_at BIGINT NOT NULL,
                verify_after BIGINT NOT NULL,
                processed_at BIGINT NULL,
                note VARCHAR(120) NULL
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_plans (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                plan_key VARCHAR(10) NOT NULL,
                amount INT NOT NULL,
                upi_ref VARCHAR(40) NOT NULL,
                utr VARCHAR(20) NULL,
                status VARCHAR(12) NOT NULL,
                created_at BIGINT NOT NULL,
                started_at BIGINT NULL,
                expires_at BIGINT NULL
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_follows (
                follower_id INT NOT NULL,
                following_id INT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (follower_id, following_id)
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_sessions (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                token_hash CHAR(64) NOT NULL UNIQUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at DATETIME NOT NULL,
                CONSTRAINT fk_user_sessions_user
                    FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        """)

        connection.commit()

        print("Database schema checked successfully.")

    except Exception as error:
        print("Database schema error:", error)

        if connection and connection.is_connected():
            connection.rollback()

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# HOME AND DATABASE TEST
# ------------------------------------------------------------

# ------------------------------------------------------------
# SERVE THE WEBSITE FROM FLASK (one link for app + server)
# Open  http://YOUR-LINK/app  . Handy with a tunnel such as
# cloudflared or ngrok so other phones can open it.
# ------------------------------------------------------------

PUBLIC_FILES = {
    "index.html", "script.js", "style.css", "pwa.js", "sw.js",
    "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
    "apple-touch-icon.png"
}


def website_folder():

    here = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.getenv("FRONT_DIR") or "",
        os.path.join(here, ".."),
        here
    ]

    for folder in candidates:
        if folder and os.path.isfile(os.path.join(folder, "index.html")):
            return os.path.abspath(folder)

    return None


@app.route("/app")
def website_home():
    return website_file("index.html")


@app.route("/download/android")
def download_android_app():
    folder = website_folder()
    apk_folder = os.path.join(folder, "downloads") if folder else ""
    filename = "CreatorEarn.apk"

    if not apk_folder or not os.path.isfile(os.path.join(apk_folder, filename)):
        return jsonify({"message": "Android app download is not available."}), 404

    return send_from_directory(
        apk_folder,
        filename,
        as_attachment=True,
        download_name="CreatorEarn.apk",
        mimetype="application/vnd.android.package-archive"
    )

@app.route("/.well-known/assetlinks.json")
def asset_links():
    folder = website_folder()
    well_known = os.path.join(folder, ".well-known") if folder else ""
    if not well_known or not os.path.isfile(os.path.join(well_known, "assetlinks.json")):
        return jsonify({"message": "Not found."}), 404
    return send_from_directory(well_known, "assetlinks.json", mimetype="application/json")


@app.route("/<name>")
def website_file(name):

    folder = website_folder()

    if name not in PUBLIC_FILES or folder is None:
        return jsonify({"message": "Not found."}), 404

    return send_from_directory(folder, name)


@app.route("/")
def home():
    return jsonify({
        "message": "CreatorEarn backend is running!"
    })


@app.route("/api/db-test")
def database_test():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("SELECT DATABASE()")
        result = cursor.fetchone()

        return jsonify({
            "status": "success",
            "database": result[0]
        })

    except Exception as error:
        print("Database error:", error)

        return jsonify({
            "status": "error",
            "message": "Could not connect to MySQL"
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# REGISTRATION
# ------------------------------------------------------------

@app.route("/api/register", methods=["POST"])
def register():

    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "message": "Please send account details"
        }), 400

    username = str(data.get("username", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    phone_text = str(data.get("phone", "")).strip()

    if not username or not email or not password:
        return jsonify({
            "message": "Username, email and password are required"
        }), 400

    if len(username) > 50 or len(email) > 100:
        return jsonify({
            "message": "Username or email is too long."
        }), 400

    if not EMAIL_PATTERN.match(email):
        return jsonify({
            "message": "Please enter a valid email"
        }), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password must be at least 8 characters"
        }), 400

    phone = None

    if phone_text:
        phone = normalize_phone(phone_text)

        if not phone:
            return jsonify({
                "message": "Please enter a valid phone number"
            }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        password_hash = generate_password_hash(password)

        cursor.execute(
            """
            INSERT INTO users
            (username, email, phone, password_hash)
            VALUES (%s, %s, %s, %s)
            """,
            (username, email, phone, password_hash)
        )

        user_id = cursor.lastrowid
        token = create_auth_token(cursor, user_id)

        connection.commit()

        return jsonify({
            "message": "CreatorEarn account created successfully!",
            "username": username,
            "email": email,
            "token": token
        }), 201

    except Exception as error:
        print("Registration error:", error)

        if connection:
            connection.rollback()

        if getattr(error, "errno", None) == 1062:
            return jsonify({
                "message": "Username, email or phone number already exists."
            }), 409

        return jsonify({
            "message": "Could not create account. Check the Flask terminal for the error."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# LOGIN
# ------------------------------------------------------------

@app.route("/api/login", methods=["POST"])
def login():

    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "message": "Please send your login details"
        }), 400

    login_name = str(data.get("login", "")).strip()
    password = str(data.get("password", ""))

    if not login_name or not password:
        return jsonify({
            "message": "Username or email and password are required"
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT id, username, email, password_hash
            FROM users
            WHERE username = %s OR email = %s
            LIMIT 1
            """,
            (login_name, login_name)
        )

        user = cursor.fetchone()

        if user is None or not check_password_hash(
            user[3], password
        ):
            return jsonify({
                "message": "Wrong username or password."
            }), 401

        token = create_auth_token(cursor, user[0])

        connection.commit()

        return jsonify({
            "message": "Signed in successfully!",
            "username": user[1],
            "email": user[2],
            "token": token
        })

    except Exception as error:
        print("Sign in error:", error)

        return jsonify({
            "message": "Could not sign in. Check the Flask terminal for the error."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# GET MY PROFILE
# ------------------------------------------------------------

@app.route("/api/profile", methods=["GET"])
@require_auth
def get_profile():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT display_name, profile_username, pronouns,
                   bio, gender, profile_photo, profile_links
            FROM users
            WHERE id = %s
            LIMIT 1
            """,
            (g.user_id,)
        )

        profile = cursor.fetchone()

        if profile is None:
            return jsonify({
                "message": "User account not found."
            }), 404

        try:
            links = json.loads(profile[6]) if profile[6] else []

            if not isinstance(links, list):
                links = []

        except (ValueError, TypeError):
            links = []

        cursor.execute(
            "SELECT COUNT(*) FROM user_follows WHERE following_id = %s",
            (g.user_id,)
        )
        followers_count = cursor.fetchone()[0]

        cursor.execute(
            "SELECT COUNT(*) FROM user_follows WHERE follower_id = %s",
            (g.user_id,)
        )
        following_count = cursor.fetchone()[0]

        return jsonify({
            "followers": int(followers_count),
            "following": int(following_count),
            "display_name": profile[0] or "",
            "profile_username": profile[1] or "",
            "pronouns": profile[2] or "",
            "bio": profile[3] or "",
            "gender": profile[4] or "",
            "profile_photo": profile[5] or "",
            "profile_links": links
        })

    except Exception as error:
        print("Get profile error:", error)

        return jsonify({
            "message": "Could not load profile."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# PUBLIC CREATOR PROFILE
# ------------------------------------------------------------

@app.route("/api/users/<int:user_id>/profile", methods=["GET"])
def get_public_profile(user_id):

    connection = None
    cursor = None

    try:
        viewer_id = optional_user_id()

        connection = get_db_connection()
        cursor = connection.cursor()

        # Get creator profile
        cursor.execute(
            """
            SELECT id, username, display_name,
                   profile_username, pronouns, bio,
                   profile_photo, profile_links
            FROM users
            WHERE id = %s
            LIMIT 1
            """,
            (user_id,)
        )

        profile = cursor.fetchone()

        if profile is None:
            return jsonify({
                "message": "Creator not found."
            }), 404

        # Decode profile links
        try:
            links = json.loads(profile[7]) if profile[7] else []

            if not isinstance(links, list):
                links = []

        except (ValueError, TypeError):
            links = []

        # Get creator's public videos
        cursor.execute(
            """
            SELECT
                v.id,
                v.original_filename,
                v.stored_filename,
                v.caption,
                v.created_at,
                v.hide_likes,

                (SELECT COUNT(*)
                 FROM video_likes l
                 WHERE l.video_id = v.id),

                (SELECT COUNT(*)
                 FROM video_comments c
                 WHERE c.video_id = v.id),

                (SELECT COUNT(*)
                 FROM video_likes l
                 WHERE l.video_id = v.id
                 AND l.user_id = %s),

                v.comments_off,
                v.filter_css,
                v.playback_speed

            FROM videos v

            WHERE v.user_id = %s
            AND v.hidden_from_grid = 0

            ORDER BY v.created_at DESC, v.id DESC
            """,
            (
                viewer_id if viewer_id is not None else -1,
                user_id
            )
        )

        videos = []

        for video in cursor.fetchall():

            videos.append({
                "id": video[0],
                "original_filename": video[1],
                "stored_filename": video[2],
                "video_url": "/api/videos/" + video[2],
                "caption": video[3] or "",
                "created_at": str(video[4]),
                "hide_likes": bool(video[5]),
                "likes": int(video[6]),
                "comments": int(video[7]),
                "liked": video[8] > 0,
                "comments_off": bool(video[9]),
                "filter": video[10] or "none",
                "speed": float(video[11] or 1)
            })

        cursor.execute(
            "SELECT COUNT(*) FROM user_follows WHERE following_id = %s",
            (user_id,)
        )
        followers_count = cursor.fetchone()[0]

        cursor.execute(
            "SELECT COUNT(*) FROM user_follows WHERE follower_id = %s",
            (user_id,)
        )
        following_count = cursor.fetchone()[0]

        is_following = False

        if viewer_id is not None:
            cursor.execute(
                """
                SELECT COUNT(*) FROM user_follows
                WHERE follower_id = %s AND following_id = %s
                """,
                (viewer_id, user_id)
            )
            is_following = cursor.fetchone()[0] > 0

        return jsonify({
            "profile": {
                "followers": int(followers_count),
                "following": int(following_count),
                "is_following": is_following,
                "is_me": viewer_id == user_id,
                "id": profile[0],
                "username": profile[1],
                "display_name": profile[2] or profile[1],
                "profile_username": profile[3] or profile[1],
                "pronouns": profile[4] or "",
                "bio": profile[5] or "",
                "profile_photo": profile[6] or "",
                "profile_links": links
            },
            "videos": videos
        })

    except Exception as error:
        print("Public profile error:", error)

        return jsonify({
            "message": "Could not load creator profile."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# UPDATE MY PROFILE
# ------------------------------------------------------------

@app.route("/api/profile", methods=["PUT"])
@require_auth
def update_profile():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "message": "Please send profile details."
        }), 400

    display_name = str(
        data.get("display_name", "")
    ).strip()

    profile_username = str(
        data.get("profile_username", "")
    ).strip()

    pronouns = str(
        data.get("pronouns", "")
    ).strip()

    bio = str(
        data.get("bio", "")
    ).strip()

    gender = str(
        data.get("gender", "")
    ).strip()

    profile_photo = data.get("profile_photo", "")
    links = data.get("profile_links", [])

    if len(display_name) > 100:
        return jsonify({
            "message": "Name must be 100 characters or less."
        }), 400

    if len(profile_username) > 50:
        return jsonify({
            "message": "Profile username must be 50 characters or less."
        }), 400

    if len(pronouns) > 50:
        return jsonify({
            "message": "Pronouns must be 50 characters or less."
        }), 400

    if len(bio) > 2000:
        return jsonify({
            "message": "Bio must be 2000 characters or less."
        }), 400

    if len(gender) > 30:
        return jsonify({
            "message": "Gender must be 30 characters or less."
        }), 400

    if profile_photo is None:
        profile_photo = ""

    if not isinstance(profile_photo, str):
        return jsonify({
            "message": "Invalid profile photo."
        }), 400

    if profile_photo:

        match = re.fullmatch(
            r"data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/]*={0,2})",
            profile_photo
        )

        if not match:
            return jsonify({
                "message": "Please upload a valid image."
            }), 400

        try:
            image_bytes = base64.b64decode(
                match.group(2),
                validate=True
            )

        except Exception:
            return jsonify({
                "message": "Invalid image data."
            }), 400

        if len(image_bytes) > 2 * 1024 * 1024:
            return jsonify({
                "message": "Profile photo must be 2 MB or smaller."
            }), 400

    if not isinstance(links, list) or len(links) > 5:
        return jsonify({
            "message": "You can add up to 5 profile links."
        }), 400

    clean_links = []

    for link in links:

        if not isinstance(link, str):
            return jsonify({
                "message": "Invalid profile link."
            }), 400

        link = link.strip()

        if len(link) > 500:
            return jsonify({
                "message": "A profile link is too long."
            }), 400

        if link:
            parsed = urllib.parse.urlparse(link)

            if parsed.scheme not in ("http", "https") or not parsed.netloc:
                return jsonify({
                    "message": "Profile links must start with http:// or https://."
                }), 400

            clean_links.append(link)

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            UPDATE users
            SET display_name = %s,
                profile_username = %s,
                pronouns = %s,
                bio = %s,
                gender = %s,
                profile_photo = %s,
                profile_links = %s
            WHERE id = %s
            """,
            (
                display_name,
                profile_username,
                pronouns,
                bio,
                gender,
                profile_photo,
                json.dumps(clean_links),
                g.user_id
            )
        )

        connection.commit()

        return jsonify({
            "message": "Profile saved successfully!"
        })

    except Exception as error:
        print("Update profile error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not save profile."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# SERVE UPLOADED VIDEOS
# ------------------------------------------------------------

@app.route("/api/videos/<filename>", methods=["GET"])
def serve_uploaded_video(filename):

    if not re.fullmatch(
        r"[0-9a-f]{32}\.(mp4|mov|webm|m4v)",
        filename,
        re.IGNORECASE
    ):
        return jsonify({"message": "Video not found."}), 404

    return send_from_directory(
        UPLOAD_FOLDER,
        filename,
        as_attachment=False
    )


# ------------------------------------------------------------
# REAL VIDEO UPLOAD
# ------------------------------------------------------------

@app.route("/api/upload-video", methods=["POST"])
@require_auth
def upload_video():

    video_file = request.files.get("video")
    caption = request.form.get("caption", "").strip()
    video_filter = clean_filter(request.form.get("filter"))
    video_speed = clean_speed(request.form.get("speed"))

    if not video_file or not video_file.filename:
        return jsonify({
            "message": "Please select a video."
        }), 400

    if len(caption) > 2200:
        return jsonify({
            "message": "Caption must be 2200 characters or less."
        }), 400

    original_filename = secure_filename(video_file.filename)

    if not original_filename:
        return jsonify({
            "message": "Invalid video filename."
        }), 400

    extension = os.path.splitext(original_filename)[1].lower()

    if extension not in ALLOWED_VIDEO_EXTENSIONS:
        return jsonify({
            "message": "Only MP4, MOV, WEBM and M4V videos are allowed."
        }), 400

    stored_filename = secrets.token_hex(16) + extension

    file_path = os.path.join(
        UPLOAD_FOLDER,
        stored_filename
    )

    connection = None
    cursor = None
    file_saved = False

    try:
        video_file.save(file_path)
        file_saved = True

        file_size = os.path.getsize(file_path)

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            INSERT INTO videos
            (
                user_id,
                original_filename,
                stored_filename,
                caption,
                file_size,
                filter_css,
                playback_speed
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                g.user_id,
                original_filename,
                stored_filename,
                caption,
                file_size,
                video_filter,
                video_speed
            )
        )

        video_id = cursor.lastrowid

        connection.commit()

        return jsonify({
            "message": "Video uploaded successfully!",
            "video_id": video_id,
            "filename": original_filename,
            "video_url": "/api/videos/" + stored_filename,
            "file_size": file_size
        }), 201

    except Exception as error:
        print("Video upload error:", error)

        if connection:
            connection.rollback()

        if file_saved and os.path.exists(file_path):
            os.remove(file_path)

        return jsonify({
            "message": "Video upload failed. Check the Flask terminal."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# GET MY VIDEOS
# ------------------------------------------------------------

@app.route("/api/my-videos", methods=["GET"])
@require_auth
def get_my_videos():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT v.id, v.original_filename, v.stored_filename,
                   v.caption, v.file_size, v.created_at,
                   v.hidden_from_grid, v.hide_likes, v.comments_off,
                   (SELECT COUNT(*) FROM video_likes l
                    WHERE l.video_id = v.id),
                   (SELECT COUNT(*) FROM video_likes l
                    WHERE l.video_id = v.id AND l.user_id = %s),
                   (SELECT COUNT(*) FROM video_comments c
                    WHERE c.video_id = v.id),
                   v.filter_css, v.playback_speed
            FROM videos v
            WHERE v.user_id = %s
            ORDER BY v.created_at DESC
            """,
            (g.user_id, g.user_id)
        )

        videos = [
            {
                "id": video[0],
                "original_filename": video[1],
                "stored_filename": video[2],
                "filename": video[1],
                "video_url": "/api/videos/" + video[2],
                "caption": video[3] or "",
                "file_size": video[4],
                "created_at": str(video[5]),
                "hidden_from_grid": bool(video[6]),
                "hide_likes": bool(video[7]),
                "comments_off": bool(video[8]),
                "likes": int(video[9]),
                "liked": video[10] > 0,
                "comments": int(video[11]),
                "filter": video[12] or "none",
                "speed": float(video[13] or 1)
            }
            for video in cursor.fetchall()
        ]

        return jsonify({"videos": videos})

    except Exception as error:
        print("Get videos error:", error)

        return jsonify({
            "message": "Could not load your videos.",
            "detail": str(error)
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# PUBLIC REELS FEED
# ------------------------------------------------------------

@app.route("/api/reels", methods=["GET"])
def get_reels():

    connection = None
    cursor = None

    try:
        viewer_id = optional_user_id()

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            SELECT
                v.id,
                v.original_filename,
                v.stored_filename,
                v.caption,
                v.created_at,
                v.hide_likes,
                v.comments_off,
                u.username,
                u.display_name,
                u.profile_username,
                u.profile_photo,
                v.user_id,

                (SELECT COUNT(*)
                 FROM video_likes l
                 WHERE l.video_id = v.id),

                (SELECT COUNT(*)
                 FROM video_comments c
                 WHERE c.video_id = v.id),

                (SELECT COUNT(*)
                 FROM video_likes l
                 WHERE l.video_id = v.id
                 AND l.user_id = %s),

                (SELECT COUNT(*)
                 FROM user_follows f
                 WHERE f.follower_id = %s
                 AND f.following_id = v.user_id),

                v.filter_css,
                v.playback_speed

            FROM videos v
            JOIN users u ON v.user_id = u.id

            WHERE v.hidden_from_grid = 0

            ORDER BY v.created_at DESC, v.id DESC
        """, (
            viewer_id if viewer_id is not None else -1,
            viewer_id if viewer_id is not None else -1
        ))

        reels = []

        for video in cursor.fetchall():

            is_mine = (
                viewer_id is not None
                and video[11] == viewer_id
            )

            reels.append({
                "id": video[0],
                "creator_id": video[11],
                "original_filename": video[1],
                "stored_filename": video[2],
                "video_url": "/api/videos/" + video[2],
                "caption": video[3] or "",
                "created_at": str(video[4]),
                "hide_likes": bool(video[5]),
                "comments_off": bool(video[6]),
                "username": video[7],
                "display_name": video[8] or video[7],
                "profile_username": video[9] or video[7],
                "profile_photo": video[10] or "",
                "is_mine": is_mine,
                "likes": int(video[12]),
                "comments": int(video[13]),
                "liked": video[14] > 0,
                "is_following": video[15] > 0,
                "filter": video[16] or "none",
                "speed": float(video[17] or 1)
            })

        return jsonify({"reels": reels})

    except Exception as error:
        print("Get reels error:", error)

        return jsonify({
            "message": "Could not load reels."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# FIND A PUBLIC REEL
# ------------------------------------------------------------

def find_public_reel(cursor, video_id):

    cursor.execute(
        """
        SELECT id, user_id, comments_off, hidden_from_grid
        FROM videos
        WHERE id = %s
        LIMIT 1
        """,
        (video_id,)
    )

    row = cursor.fetchone()

    if row is None:
        return None

    if row[3] and row[1] != g.user_id:
        return None

    return row


# ------------------------------------------------------------
# LIKE ANY PUBLIC REEL
# ------------------------------------------------------------

@app.route("/api/reels/<int:video_id>/like", methods=["POST"])
@require_auth
def toggle_reel_like(video_id):

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        if find_public_reel(cursor, video_id) is None:
            return jsonify({"message": "Reel not found."}), 404

        cursor.execute(
            """
            SELECT 1 FROM video_likes
            WHERE video_id = %s AND user_id = %s
            """,
            (video_id, g.user_id)
        )

        if cursor.fetchone() is None:
            cursor.execute(
                """
                INSERT INTO video_likes (video_id, user_id)
                VALUES (%s, %s)
                """,
                (video_id, g.user_id)
            )
            liked = True

        else:
            cursor.execute(
                """
                DELETE FROM video_likes
                WHERE video_id = %s AND user_id = %s
                """,
                (video_id, g.user_id)
            )
            liked = False

        cursor.execute(
            "SELECT COUNT(*) FROM video_likes WHERE video_id = %s",
            (video_id,)
        )

        likes = cursor.fetchone()[0]
        connection.commit()

        return jsonify({
            "liked": liked,
            "likes": int(likes)
        })

    except Exception as error:
        print("Like reel error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not update the like."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# GET PUBLIC REEL COMMENTS
# ------------------------------------------------------------

@app.route("/api/reels/<int:video_id>/comments", methods=["GET"])
def get_reel_comments(video_id):

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT hidden_from_grid FROM videos WHERE id = %s",
            (video_id,)
        )

        row = cursor.fetchone()

        if row is None or row[0]:
            return jsonify({
                "message": "Reel not found."
            }), 404

        cursor.execute(
            """
            SELECT c.id, c.comment_text, u.username
            FROM video_comments c
            JOIN users u ON u.id = c.user_id
            WHERE c.video_id = %s
            ORDER BY c.id ASC
            """,
            (video_id,)
        )

        comments = [
            {
                "id": r[0],
                "text": r[1],
                "username": r[2]
            }
            for r in cursor.fetchall()
        ]

        return jsonify({"comments": comments})

    except Exception as error:
        print("Get reel comments error:", error)

        return jsonify({
            "message": "Could not load comments."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# ADD PUBLIC REEL COMMENT
# ------------------------------------------------------------

@app.route("/api/reels/<int:video_id>/comments", methods=["POST"])
@require_auth
def add_reel_comment(video_id):

    data = request.get_json(silent=True) or {}
    comment_text = str(data.get("text") or "").strip()

    if not comment_text or len(comment_text) > 500:
        return jsonify({
            "message": "Comment must be 1 to 500 characters."
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        reel = find_public_reel(cursor, video_id)

        if reel is None:
            return jsonify({
                "message": "Reel not found."
            }), 404

        if reel[2]:
            return jsonify({
                "message": "Commenting is turned off."
            }), 403

        cursor.execute(
            """
            INSERT INTO video_comments
            (video_id, user_id, comment_text)
            VALUES (%s, %s, %s)
            """,
            (video_id, g.user_id, comment_text)
        )

        connection.commit()

        return jsonify({
            "message": "Comment added."
        }), 201

    except Exception as error:
        print("Add reel comment error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not add the comment."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# FOLLOW / UNFOLLOW A CREATOR
# ------------------------------------------------------------

@app.route("/api/users/<int:user_id>/follow", methods=["POST"])
@require_auth
def toggle_follow(user_id):

    if user_id == g.user_id:
        return jsonify({
            "message": "You cannot follow yourself."
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT id FROM users WHERE id = %s LIMIT 1",
            (user_id,)
        )

        if cursor.fetchone() is None:
            return jsonify({
                "message": "Creator not found."
            }), 404

        cursor.execute(
            """
            SELECT 1 FROM user_follows
            WHERE follower_id = %s AND following_id = %s
            """,
            (g.user_id, user_id)
        )

        if cursor.fetchone() is None:
            cursor.execute(
                """
                INSERT INTO user_follows (follower_id, following_id)
                VALUES (%s, %s)
                """,
                (g.user_id, user_id)
            )
            following = True

        else:
            cursor.execute(
                """
                DELETE FROM user_follows
                WHERE follower_id = %s AND following_id = %s
                """,
                (g.user_id, user_id)
            )
            following = False

        cursor.execute(
            "SELECT COUNT(*) FROM user_follows WHERE following_id = %s",
            (user_id,)
        )

        followers = cursor.fetchone()[0]

        connection.commit()

        return jsonify({
            "following": following,
            "followers": int(followers)
        })

    except Exception as error:
        print("Follow error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not update follow."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# HANDLE VIDEOS THAT EXCEED THE UPLOAD LIMIT
# ------------------------------------------------------------

@app.errorhandler(413)
def video_too_large(error):
    return jsonify({
        "message": "Video is too large. Maximum size is 200 MB."
    }), 413


# ------------------------------------------------------------
# FIND MY VIDEO
# ------------------------------------------------------------

def find_my_video(cursor, video_id):

    cursor.execute(
        """
        SELECT id, stored_filename
        FROM videos
        WHERE id = %s AND user_id = %s
        LIMIT 1
        """,
        (video_id, g.user_id)
    )

    return cursor.fetchone()


# ------------------------------------------------------------
# UPDATE MY VIDEO
# ------------------------------------------------------------

@app.route("/api/my-videos/<int:video_id>", methods=["PUT"])
@require_auth
def update_my_video(video_id):

    data = request.get_json(silent=True) or {}

    fields = []
    values = []

    if "caption" in data:
        caption = str(data.get("caption") or "").strip()

        if len(caption) > 2200:
            return jsonify({
                "message": "Caption must be 2200 characters or less."
            }), 400

        fields.append("caption = %s")
        values.append(caption)

    for key in ("hidden_from_grid", "hide_likes", "comments_off"):
        if key in data:
            fields.append(key + " = %s")
            values.append(1 if data.get(key) else 0)

    if not fields:
        return jsonify({
            "message": "Nothing to update."
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        if find_my_video(cursor, video_id) is None:
            return jsonify({
                "message": "Video not found."
            }), 404

        cursor.execute(
            "UPDATE videos SET " + ", ".join(fields)
            + " WHERE id = %s AND user_id = %s",
            tuple(values) + (video_id, g.user_id)
        )

        connection.commit()

        return jsonify({
            "message": "Video updated."
        })

    except Exception as error:
        print("Update video error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not update the video."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# DELETE MY VIDEO
# ------------------------------------------------------------

@app.route("/api/my-videos/<int:video_id>", methods=["DELETE"])
@require_auth
def delete_my_video(video_id):

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        video = find_my_video(cursor, video_id)

        if video is None:
            return jsonify({
                "message": "Video not found."
            }), 404

        cursor.execute(
            "DELETE FROM video_likes WHERE video_id = %s",
            (video_id,)
        )

        cursor.execute(
            "DELETE FROM video_comments WHERE video_id = %s",
            (video_id,)
        )

        cursor.execute(
            """
            DELETE FROM videos
            WHERE id = %s AND user_id = %s
            """,
            (video_id, g.user_id)
        )

        connection.commit()

        file_path = os.path.join(UPLOAD_FOLDER, video[1])

        if os.path.exists(file_path):
            os.remove(file_path)

        return jsonify({
            "message": "Video deleted."
        })

    except Exception as error:
        print("Delete video error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not delete the video."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# LIKE MY VIDEO
# ------------------------------------------------------------

@app.route("/api/my-videos/<int:video_id>/like", methods=["POST"])
@require_auth
def toggle_video_like(video_id):

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        if find_my_video(cursor, video_id) is None:
            return jsonify({
                "message": "Video not found."
            }), 404

        cursor.execute(
            """
            SELECT 1 FROM video_likes
            WHERE video_id = %s AND user_id = %s
            """,
            (video_id, g.user_id)
        )

        if cursor.fetchone() is None:
            cursor.execute(
                """
                INSERT INTO video_likes (video_id, user_id)
                VALUES (%s, %s)
                """,
                (video_id, g.user_id)
            )
            liked = True

        else:
            cursor.execute(
                """
                DELETE FROM video_likes
                WHERE video_id = %s AND user_id = %s
                """,
                (video_id, g.user_id)
            )
            liked = False

        cursor.execute(
            "SELECT COUNT(*) FROM video_likes WHERE video_id = %s",
            (video_id,)
        )

        likes = cursor.fetchone()[0]
        connection.commit()

        return jsonify({
            "liked": liked,
            "likes": int(likes)
        })

    except Exception as error:
        print("Like video error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not update the like."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# GET MY VIDEO COMMENTS
# ------------------------------------------------------------

@app.route("/api/my-videos/<int:video_id>/comments", methods=["GET"])
@require_auth
def get_video_comments(video_id):

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        if find_my_video(cursor, video_id) is None:
            return jsonify({
                "message": "Video not found."
            }), 404

        cursor.execute(
            """
            SELECT c.id, c.comment_text, u.username
            FROM video_comments c
            JOIN users u ON u.id = c.user_id
            WHERE c.video_id = %s
            ORDER BY c.id ASC
            """,
            (video_id,)
        )

        comments = [
            {
                "id": row[0],
                "text": row[1],
                "username": row[2]
            }
            for row in cursor.fetchall()
        ]

        return jsonify({"comments": comments})

    except Exception as error:
        print("Get comments error:", error)

        return jsonify({
            "message": "Could not load comments."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# ADD COMMENT TO MY VIDEO
# ------------------------------------------------------------

@app.route("/api/my-videos/<int:video_id>/comments", methods=["POST"])
@require_auth
def add_video_comment(video_id):

    data = request.get_json(silent=True) or {}
    comment_text = str(data.get("text") or "").strip()

    if not comment_text or len(comment_text) > 500:
        return jsonify({
            "message": "Comment must be 1 to 500 characters."
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT comments_off
            FROM videos
            WHERE id = %s AND user_id = %s
            """,
            (video_id, g.user_id)
        )

        row = cursor.fetchone()

        if row is None:
            return jsonify({
                "message": "Video not found."
            }), 404

        if row[0]:
            return jsonify({
                "message": "Commenting is turned off."
            }), 403

        cursor.execute(
            """
            INSERT INTO video_comments
            (video_id, user_id, comment_text)
            VALUES (%s, %s, %s)
            """,
            (video_id, g.user_id, comment_text)
        )

        connection.commit()

        return jsonify({
            "message": "Comment added."
        }), 201

    except Exception as error:
        print("Add comment error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not add the comment."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# PLANS (30 DAYS / 7 DAYS FIRST-TIME OFFER) AND UPI PAYMENT
# ------------------------------------------------------------

ORDER_LIFETIME = 300  # seconds the QR code stays valid

PLANS = {
    "d30": {
        "name": "30 Days",
        "days": 30,
        "price": 299,
        "original": None,
        "first_time_only": False
    },
    "d7": {
        "name": "7 Days",
        "days": 7,
        "price": 50,
        "original": 150,
        "first_time_only": True
    }
}


def get_active_plan(cursor, user_id):
    cursor.execute(
        """
        SELECT id, plan_key, started_at, expires_at
        FROM user_plans
        WHERE user_id = %s AND status = 'active' AND expires_at > %s
        ORDER BY expires_at DESC
        LIMIT 1
        """,
        (user_id, int(time.time()))
    )
    return cursor.fetchone()


def has_bought_before(cursor, user_id):
    cursor.execute(
        "SELECT COUNT(*) FROM user_plans WHERE user_id = %s AND status = 'active'",
        (user_id,)
    )
    return cursor.fetchone()[0] > 0


def plan_json(plan_key):
    plan = PLANS[plan_key]
    return {
        "key": plan_key,
        "name": plan["name"],
        "days": plan["days"],
        "price": plan["price"],
        "original": plan["original"]
    }


@app.route("/api/my-plan", methods=["GET"])
@require_auth
def my_plan():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        row = get_active_plan(cursor, g.user_id)

        if not row:
            return jsonify({"active": False, "server_time": int(time.time())})

        return jsonify({
            "active": True,
            "plan": plan_json(row[1]),
            "started_at": int(row[2]),
            "expires_at": int(row[3]),
            "server_time": int(time.time())
        })

    except Exception as error:
        print("My plan error:", error)
        return jsonify({"message": "Could not check your plan."}), 500

    finally:
        close_all(cursor, connection)


@app.route("/api/plans", methods=["GET"])
@require_auth
def list_plans():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        first_time = not has_bought_before(cursor, g.user_id)

        return jsonify({
            "plans": [
                plan_json(key)
                for key, plan in PLANS.items()
                if first_time or not plan["first_time_only"]
            ]
        })

    except Exception as error:
        print("List plans error:", error)
        return jsonify({"message": "Could not load the plans."}), 500

    finally:
        close_all(cursor, connection)


@app.route("/api/plans/order", methods=["POST"])
@require_auth
def create_plan_order():

    data = request.get_json(silent=True) or {}
    plan_key = str(data.get("plan", ""))

    if plan_key not in PLANS:
        return jsonify({"message": "Unknown plan."}), 400

    upi_id = (os.getenv("UPI_ID") or "").strip()
    upi_name = (os.getenv("UPI_NAME") or "CreatorEarn").strip()[:25]

    if not re.fullmatch(r"[\w.\-]{2,40}@[\w.\-]{2,20}", upi_id):
        print("UPI_ID is missing or invalid in .env")
        return jsonify({
            "message": "Payments are not set up yet. Add UPI_ID to .env and restart Flask."
        }), 503

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        if get_active_plan(cursor, g.user_id):
            return jsonify({
                "message": "You already have an active plan."
            }), 400

        plan = PLANS[plan_key]

        if plan["first_time_only"] and has_bought_before(cursor, g.user_id):
            return jsonify({
                "message": "This offer is only for first-time buyers."
            }), 400

        reference = "CE" + secrets.token_hex(6).upper()

        cursor.execute(
            """
            INSERT INTO user_plans
                (user_id, plan_key, amount, upi_ref, status, created_at)
            VALUES (%s, %s, %s, %s, 'pending', %s)
            """,
            (
                g.user_id, plan_key, plan["price"],
                reference, int(time.time())
            )
        )

        connection.commit()
        order_id = cursor.lastrowid

        link = (
            "upi://pay?pa=" + urllib.parse.quote(upi_id, safe="@")
            + "&pn=" + urllib.parse.quote(upi_name)
            + "&am=" + "{:.2f}".format(plan["price"])
            + "&cu=INR"
            + "&tn=" + urllib.parse.quote("CreatorEarn " + plan["name"])
            + "&tr=" + reference
        )

        created = int(time.time())

        return jsonify({
            "order_id": order_id,
            "reference": reference,
            "expires_at": created + ORDER_LIFETIME,
            "server_time": created,
            "amount": plan["price"],
            "plan": plan_json(plan_key),
            "upi_link": link
        })

    except Exception as error:
        print("Create order error:", error)

        if connection:
            connection.rollback()

        return jsonify({"message": "Could not start the payment."}), 500

    finally:
        close_all(cursor, connection)


@app.route("/api/plans/order/<int:order_id>/confirm", methods=["POST"])
@require_auth
def confirm_plan_order(order_id):

    data = request.get_json(silent=True) or {}
    utr = str(data.get("utr", "")).strip()

    if not re.fullmatch(r"\d{12}", utr):
        return jsonify({
            "message": "Enter the 12-digit UTR / transaction ID from your payment app."
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT plan_key, status, created_at
            FROM user_plans
            WHERE id = %s AND user_id = %s
            """,
            (order_id, g.user_id)
        )

        order = cursor.fetchone()

        if not order:
            return jsonify({"message": "Order not found."}), 404

        if order[1] != "pending":
            return jsonify({"message": "This order is already used."}), 400

        if int(time.time()) - int(order[2]) > ORDER_LIFETIME:

            cursor.execute(
                "UPDATE user_plans SET status = 'expired' WHERE id = %s",
                (order_id,)
            )
            connection.commit()

            return jsonify({
                "message": "This QR code has expired. Please select the plan again.",
                "expired": True
            }), 410

        plan = PLANS[order[0]]

        if get_active_plan(cursor, g.user_id):
            return jsonify({"message": "You already have an active plan."}), 400

        if plan["first_time_only"] and has_bought_before(cursor, g.user_id):
            return jsonify({
                "message": "This offer is only for first-time buyers."
            }), 400

        cursor.execute(
            "SELECT COUNT(*) FROM user_plans WHERE utr = %s",
            (utr,)
        )

        if cursor.fetchone()[0] > 0:
            return jsonify({
                "message": "This transaction ID was already used."
            }), 400

        now = int(time.time())
        expires = now + plan["days"] * 86400

        # DEMO MODE: the plan starts as soon as the UTR is entered.
        # The app cannot check the bank. The UTR is saved so you can
        # match it with your bank statement. For automatic checking,
        # use a payment gateway (for example Razorpay).
        cursor.execute(
            """
            UPDATE user_plans
            SET status = 'active', utr = %s,
                started_at = %s, expires_at = %s
            WHERE id = %s
            """,
            (utr, now, expires, order_id)
        )

        connection.commit()

        print("PLAN ACTIVATED: user", g.user_id, "plan", order[0],
              "UTR", utr, "- check your bank statement.")

        return jsonify({
            "message": "Plan activated!",
            "active": True,
            "plan": plan_json(order[0]),
            "started_at": now,
            "expires_at": expires,
            "server_time": now
        })

    except Exception as error:
        print("Confirm order error:", error)

        if connection:
            connection.rollback()

        return jsonify({"message": "Could not activate the plan."}), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# CAPTCHA + EARNINGS (EVERYTHING IS CHECKED ON THE SERVER)
# ------------------------------------------------------------

PAISE_PER_CORRECT = 15
CAPTCHA_SECONDS = 60
CAPTCHA_GRACE = 3

earn_lock = threading.Lock()

DIGITS = "23456789"
LOWER = "abcdefghjkmnpqrstuvwxyz"
UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"

FONT_PATHS = (
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSerif-Bold.ttf",
    "C:/Windows/Fonts/georgiab.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/Library/Fonts/Georgia Bold.ttf",
    "DejaVuSerif-Bold.ttf",
    "arialbd.ttf"
)


def load_captcha_font(size):

    from PIL import ImageFont

    for path in FONT_PATHS:
        try:
            return ImageFont.truetype(path, size)
        except Exception:
            continue

    try:
        return ImageFont.load_default(size)
    except TypeError:
        return ImageFont.load_default()


def new_captcha_text():

    kind = random.choice(("numbers", "letters", "mixed"))
    length = random.randint(6, 10)
    rng = random.SystemRandom()

    if kind == "numbers":
        chars, label = DIGITS, "Numbers " + str(length)
    elif kind == "letters":
        chars, label = LOWER + UPPER, "Letters " + str(length)
    else:
        chars = LOWER + UPPER + DIGITS
        label = "Letters and numbers " + str(length)

    return "".join(rng.choice(chars) for _ in range(length)), label


def draw_captcha(text):

    from PIL import Image, ImageDraw

    width, height = 600, 180
    image = Image.new("RGB", (width, height), (242, 242, 242))
    draw = ImageDraw.Draw(image)

    for _ in range(7):
        color = tuple(random.randint(90, 200) for _ in range(3))
        points = [
            (random.randint(0, width), random.randint(0, height))
            for _ in range(4)
        ]
        draw.line(points, fill=color, width=random.randint(1, 3))

    size = min(80, int((width - 40) / len(text) * 1.25))
    font = load_captcha_font(size)
    step = (width - 40) / len(text)

    for index, char in enumerate(text):

        layer = Image.new("RGBA", (size * 2, size * 2), (0, 0, 0, 0))
        layer_draw = ImageDraw.Draw(layer)
        color = tuple(random.randint(10, 110) for _ in range(3)) + (255,)

        layer_draw.text(
            (size, size), char, font=font, fill=color, anchor="mm"
        )

        layer = layer.rotate(
            random.uniform(-20, 20), resample=Image.BICUBIC
        )

        x = int(20 + step * index + step / 2 - size)
        y = int(height / 2 - size + random.randint(-14, 14))
        image.paste(layer, (x, y), layer)

    draw = ImageDraw.Draw(image)

    for _ in range(80):
        x, y = random.randint(0, width - 1), random.randint(0, height - 1)
        draw.point((x, y), fill=(60, 60, 60))

    buffer = io.BytesIO()
    image.save(buffer, format="PNG")

    return "data:image/png;base64," + base64.b64encode(
        buffer.getvalue()
    ).decode("ascii")


def wallet_for(cursor, user_id):

    cursor.execute(
        "SELECT correct, wrong, skipped FROM user_earnings WHERE user_id = %s",
        (user_id,)
    )

    row = cursor.fetchone() or (0, 0, 0)

    cursor.execute(
        """
        SELECT COALESCE(SUM(amount_paise), 0)
        FROM withdrawals
        WHERE user_id = %s AND status IN ('pending', 'paid')
        """,
        (user_id,)
    )

    held = int(cursor.fetchone()[0] or 0)
    earned = int(row[0]) * PAISE_PER_CORRECT

    return {
        "correct": int(row[0]),
        "wrong": int(row[1]),
        "skipped": int(row[2]),
        "earned": earned / 100,
        "held": held / 100,
        "balance": max(0, earned - held) / 100
    }


@app.route("/api/wallet/migrate-legacy", methods=["POST"])
@require_auth
def migrate_legacy_wallet():

    migration_key = os.getenv("WALLET_MIGRATION_KEY")
    data = request.get_json(silent=True) or {}
    provided_key = data.get("key")

    if not migration_key:
        return jsonify({"message": "Legacy wallet migration is disabled."}), 503

    if not isinstance(provided_key, str) or not hmac.compare_digest(
        provided_key, migration_key
    ):
        return jsonify({"message": "Invalid migration key."}), 403

    counts = {}

    for field in ("correct", "wrong", "skipped"):
        value = data.get(field, 0)

        if isinstance(value, bool):
            return jsonify({"message": "Invalid legacy earnings data."}), 400

        try:
            count = int(value)
        except (TypeError, ValueError):
            return jsonify({"message": "Invalid legacy earnings data."}), 400

        if count < 0 or count > 2147483647:
            return jsonify({"message": "Invalid legacy earnings data."}), 400

        counts[field] = count

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT user_id FROM legacy_wallet_migrations WHERE user_id = %s",
            (g.user_id,)
        )

        if cursor.fetchone() is not None:
            return jsonify({"message": "Legacy wallet was already migrated."}), 409

        cursor.execute(
            """
            SELECT correct, wrong, skipped
            FROM user_earnings
            WHERE user_id = %s
            FOR UPDATE
            """,
            (g.user_id,)
        )
        existing = cursor.fetchone()

        if existing and any(int(value) > 0 for value in existing):
            return jsonify({
                "message": "Server earnings already exist; legacy migration was not applied."
            }), 409

        if existing:
            cursor.execute(
                """
                UPDATE user_earnings
                SET correct = %s, wrong = %s, skipped = %s
                WHERE user_id = %s
                """,
                (counts["correct"], counts["wrong"], counts["skipped"], g.user_id)
            )
        else:
            cursor.execute(
                """
                INSERT INTO user_earnings (user_id, correct, wrong, skipped)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    g.user_id, counts["correct"],
                    counts["wrong"], counts["skipped"]
                )
            )

        cursor.execute(
            "INSERT INTO legacy_wallet_migrations (user_id) VALUES (%s)",
            (g.user_id,)
        )
        connection.commit()

        return jsonify({
            "message": "Legacy wallet migrated.",
            "wallet": wallet_for(cursor, g.user_id)
        })

    except Exception as error:
        print("Legacy wallet migration error:", type(error).__name__, error)

        if connection:
            connection.rollback()

        return jsonify({"message": "Could not migrate the legacy wallet."}), 500

    finally:
        close_all(cursor, connection)


def add_stat(cursor, user_id, column):

    if column not in ("correct", "wrong", "skipped"):
        return

    cursor.execute(
        "SELECT user_id FROM user_earnings WHERE user_id = %s",
        (user_id,)
    )

    if cursor.fetchone() is None:
        cursor.execute(
            "INSERT INTO user_earnings (user_id, correct, wrong, skipped) "
            "VALUES (%s, 0, 0, 0)",
            (user_id,)
        )

    cursor.execute(
        "UPDATE user_earnings SET " + column + " = " + column +
        " + 1 WHERE user_id = %s",
        (user_id,)
    )


def issue_captcha(cursor, user_id):

    text, label = new_captcha_text()
    challenge_id = secrets.token_hex(16)

    cursor.execute(
        """
        INSERT INTO captcha_challenges (id, user_id, answer, created_at, used)
        VALUES (%s, %s, %s, %s, 0)
        """,
        (challenge_id, user_id, text, int(time.time()))
    )

    return {
        "id": challenge_id,
        "image": draw_captcha(text),
        "label": label,
        "seconds": CAPTCHA_SECONDS
    }


def plan_required_response():
    return jsonify({
        "message": "Your plan has ended. Please choose a plan to continue.",
        "plan_expired": True
    }), 402


@app.route("/api/captcha/new", methods=["POST"])
@require_auth
def captcha_new():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        if not get_active_plan(cursor, g.user_id):
            return plan_required_response()

        cursor.execute(
            "DELETE FROM captcha_challenges WHERE created_at < %s",
            (int(time.time()) - 600,)
        )

        challenge = issue_captcha(cursor, g.user_id)
        connection.commit()

        return jsonify({
            "captcha": challenge,
            "wallet": wallet_for(cursor, g.user_id)
        })

    except Exception as error:
        print("Captcha new error:", type(error).__name__, error)

        if connection:
            connection.rollback()

        return jsonify({"message": "Could not create a captcha."}), 500

    finally:
        close_all(cursor, connection)


@app.route("/api/captcha/answer", methods=["POST"])
@require_auth
def captcha_answer():

    data = request.get_json(silent=True) or {}
    challenge_id = str(data.get("id", ""))
    typed = data.get("answer")
    typed = None if typed is None else str(typed).strip()[:30]

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        if not get_active_plan(cursor, g.user_id):
            return plan_required_response()

        with earn_lock:

            cursor.execute(
                """
                SELECT answer, created_at, used
                FROM captcha_challenges
                WHERE id = %s AND user_id = %s
                """,
                (challenge_id, g.user_id)
            )

            row = cursor.fetchone()

            if row is None or int(row[2]) == 1:
                result = "invalid"

            else:
                cursor.execute(
                    "UPDATE captcha_challenges SET used = 1 WHERE id = %s",
                    (challenge_id,)
                )

                age = int(time.time()) - int(row[1])

                if typed is None:
                    result = "skipped"
                elif age > CAPTCHA_SECONDS + CAPTCHA_GRACE:
                    result = "skipped"
                elif typed == row[0]:
                    result = "correct"
                else:
                    result = "wrong"

                add_stat(cursor, g.user_id, result)

            connection.commit()

        challenge = issue_captcha(cursor, g.user_id)
        connection.commit()

        return jsonify({
            "result": result,
            "captcha": challenge,
            "wallet": wallet_for(cursor, g.user_id)
        })

    except Exception as error:
        print("Captcha answer error:", type(error).__name__, error)

        if connection:
            connection.rollback()

        return jsonify({"message": "Could not check your answer."}), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# WITHDRAWALS (PENDING 24 HOURS, THEN PAID BY THE OWNER)
# ------------------------------------------------------------

MIN_WITHDRAW = 50
MAX_WITHDRAW = 100000
VERIFY_SECONDS = 24 * 60 * 60


def withdrawal_json(row):

    account = row[5] or ""

    return {
        "id": row[0],
        "amount": row[1] / 100,
        "method": row[2],
        "upi_id": row[3],
        "account_last4": account[-4:] if account else None,
        "status": row[6],
        "created_at": int(row[7]),
        "verify_after": int(row[8]),
        "note": row[9]
    }


WITHDRAWAL_COLUMNS = (
    "id, amount_paise, method, upi_id, account_name, account_number, "
    "status, created_at, verify_after, note"
)


@app.route("/api/withdrawals", methods=["GET"])
@require_auth
def list_withdrawals():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT " + WITHDRAWAL_COLUMNS + """
            FROM withdrawals
            WHERE user_id = %s
            ORDER BY created_at DESC, id DESC
            """,
            (g.user_id,)
        )

        rows = [withdrawal_json(row) for row in cursor.fetchall()]

        held = sum(
            row["amount"] for row in rows
            if row["status"] in ("pending", "paid")
        )

        return jsonify({
            "withdrawals": rows,
            "held": round(held, 2),
            "wallet": wallet_for(cursor, g.user_id),
            "server_time": int(time.time())
        })

    except Exception as error:
        print("List withdrawals error:", error)
        return jsonify({"message": "Could not load your withdrawals."}), 500

    finally:
        close_all(cursor, connection)


@app.route("/api/withdrawals", methods=["POST"])
@require_auth
def create_withdrawal():

    data = request.get_json(silent=True) or {}

    try:
        amount = round(float(data.get("amount")), 2)
    except (TypeError, ValueError):
        return jsonify({"message": "Enter a valid amount."}), 400

    if amount < MIN_WITHDRAW:
        return jsonify({
            "message": "Minimum withdrawal is ₹" + str(MIN_WITHDRAW) + "."
        }), 400

    if amount > MAX_WITHDRAW:
        return jsonify({"message": "That amount is too large."}), 400

    method = str(data.get("method", ""))
    upi_id = None
    account_name = None
    account_number = None
    ifsc = None

    if method == "UPI":

        upi_id = str(data.get("upi_id", "")).strip()

        if not re.fullmatch(r"[\w.\-]{2,40}@[\w.\-]{2,20}", upi_id):
            return jsonify({
                "message": "Enter a valid UPI ID, for example name@bank."
            }), 400

    elif method == "Bank transfer":

        account_name = str(data.get("account_name", "")).strip()
        account_number = str(data.get("account_number", "")).strip()
        ifsc = str(data.get("ifsc", "")).strip().upper()

        if not re.fullmatch(r"[A-Za-z .]{2,60}", account_name):
            return jsonify({
                "message": "Enter the account holder name."
            }), 400

        if not re.fullmatch(r"\d{9,18}", account_number):
            return jsonify({
                "message": "Enter a valid account number (9 to 18 digits)."
            }), 400

        if not re.fullmatch(r"[A-Z]{4}0[A-Z0-9]{6}", ifsc):
            return jsonify({
                "message": "Enter a valid IFSC code, for example SBIN0001234."
            }), 400

    else:
        return jsonify({"message": "Choose UPI or Bank transfer."}), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        now = int(time.time())

        with earn_lock:

            balance = wallet_for(cursor, g.user_id)["balance"]

            if amount > balance:
                return jsonify({
                    "message": "Not enough balance. You have ₹{:.2f}.".format(balance)
                }), 400

            cursor.execute(
                """
                INSERT INTO withdrawals
                    (user_id, amount_paise, method, upi_id, account_name,
                     account_number, ifsc, status, created_at, verify_after)
                VALUES (%s, %s, %s, %s, %s, %s, %s, 'pending', %s, %s)
                """,
                (
                    g.user_id, int(round(amount * 100)), method, upi_id,
                    account_name, account_number, ifsc,
                    now, now + VERIFY_SECONDS
                )
            )

            connection.commit()
            withdrawal_id = cursor.lastrowid

        cursor.execute(
            "SELECT " + WITHDRAWAL_COLUMNS + " FROM withdrawals WHERE id = %s",
            (withdrawal_id,)
        )

        return jsonify({
            "message": (
                "Your withdrawal is pending. It will be verified for 24 hours, "
                "then the money is sent to your account."
            ),
            "withdrawal": withdrawal_json(cursor.fetchone())
        }), 201

    except Exception as error:
        print("Create withdrawal error:", error)

        if connection:
            connection.rollback()

        return jsonify({"message": "Could not save your withdrawal."}), 500

    finally:
        close_all(cursor, connection)


# ---------------- OWNER (ADMIN) ----------------

def admin_allowed():

    key = (os.getenv("ADMIN_KEY") or "").strip()
    sent = request.headers.get("X-Admin-Key", "")

    if len(key) < 8:
        return False, (jsonify({
            "message": "Set ADMIN_KEY (at least 8 characters) in .env and restart Flask."
        }), 503)

    if not hmac.compare_digest(key, sent):
        return False, (jsonify({"message": "Wrong admin key."}), 401)

    return True, None


@app.route("/api/admin/withdrawals", methods=["GET"])
def admin_list_withdrawals():

    allowed, error_response = admin_allowed()

    if not allowed:
        return error_response

    status = request.args.get("status", "pending")

    if status not in ("pending", "paid", "rejected"):
        status = "pending"

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT w.id, w.amount_paise, w.method, w.upi_id,
                   w.account_name, w.account_number, w.ifsc,
                   w.status, w.created_at, w.verify_after, w.note,
                   u.username, u.email
            FROM withdrawals w
            JOIN users u ON u.id = w.user_id
            WHERE w.status = %s
            ORDER BY w.created_at ASC
            """,
            (status,)
        )

        now = int(time.time())

        return jsonify({
            "withdrawals": [
                {
                    "id": row[0],
                    "amount": row[1] / 100,
                    "method": row[2],
                    "upi_id": row[3],
                    "account_name": row[4],
                    "account_number": row[5],
                    "ifsc": row[6],
                    "status": row[7],
                    "created_at": int(row[8]),
                    "verify_after": int(row[9]),
                    "ready": now >= int(row[9]),
                    "note": row[10],
                    "username": row[11],
                    "email": row[12]
                }
                for row in cursor.fetchall()
            ]
        })

    except Exception as error:
        print("Admin list error:", error)
        return jsonify({"message": "Could not load withdrawals."}), 500

    finally:
        close_all(cursor, connection)


def admin_set_status(withdrawal_id, new_status):

    allowed, error_response = admin_allowed()

    if not allowed:
        return error_response

    data = request.get_json(silent=True) or {}
    note = str(data.get("note", "")).strip()[:120] or None

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT status, verify_after FROM withdrawals WHERE id = %s",
            (withdrawal_id,)
        )

        row = cursor.fetchone()

        if not row:
            return jsonify({"message": "Withdrawal not found."}), 404

        if row[0] != "pending":
            return jsonify({"message": "This withdrawal is already " + row[0] + "."}), 400

        if new_status == "paid" and int(time.time()) < int(row[1]):
            return jsonify({
                "message": "The 24 hour verification time has not finished yet."
            }), 400

        cursor.execute(
            """
            UPDATE withdrawals
            SET status = %s, processed_at = %s, note = %s
            WHERE id = %s
            """,
            (new_status, int(time.time()), note, withdrawal_id)
        )

        connection.commit()

        return jsonify({"message": "Marked as " + new_status + "."})

    except Exception as error:
        print("Admin update error:", error)

        if connection:
            connection.rollback()

        return jsonify({"message": "Could not update the withdrawal."}), 500

    finally:
        close_all(cursor, connection)


@app.route("/api/admin/withdrawals/<int:withdrawal_id>/paid", methods=["POST"])
def admin_mark_paid(withdrawal_id):
    return admin_set_status(withdrawal_id, "paid")


@app.route("/api/admin/withdrawals/<int:withdrawal_id>/reject", methods=["POST"])
def admin_reject(withdrawal_id):
    return admin_set_status(withdrawal_id, "rejected")


# ------------------------------------------------------------
# LOGOUT
# ------------------------------------------------------------

@app.route("/api/logout", methods=["POST"])
@require_auth
def logout():

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            DELETE FROM user_sessions
            WHERE token_hash = %s
            """,
            (g.token_hash,)
        )

        connection.commit()

        return jsonify({
            "message": "Signed out successfully."
        })

    except Exception as error:
        print("Logout error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not sign out."
        }), 500

    finally:
        close_all(cursor, connection)


# ------------------------------------------------------------
# FORGOT PASSWORD - REQUEST OTP
# ------------------------------------------------------------

@app.route("/api/forgot-password", methods=["POST"])
def forgot_password():

    data = request.get_json(silent=True) or {}

    kind, contact = clean_contact(
        data.get("contact", "")
    )

    if not kind:
        return jsonify({
            "message": "Please enter a valid email or phone number."
        }), 400

    now = time.time()

    with store_lock:

        for key in [
            k for k, v in otp_store.items()
            if now > v["expires_at"]
        ]:
            del otp_store[key]

        for key in [
            k for k, v in reset_tokens.items()
            if now > v["expires_at"]
        ]:
            del reset_tokens[key]

        old = otp_store.get(contact)

        if old and now - old["sent_at"] < OTP_COOLDOWN:
            wait = int(
                OTP_COOLDOWN - (now - old["sent_at"])
            ) + 1

            return jsonify({
                "message": (
                    "Please wait " + str(wait) +
                    " seconds before asking for a new OTP."
                )
            }), 429

        otp_store[contact] = {
            "sent_at": now,
            "expires_at": now + OTP_LIFETIME,
            "user_id": None,
            "salt": "",
            "hash": "",
            "tries": 0
        }

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        column = "email" if kind == "email" else "phone"

        cursor.execute(
            "SELECT id FROM users WHERE " + column + " = %s LIMIT 1",
            (contact,)
        )

        row = cursor.fetchone()

    except Exception as error:
        print("Forgot password error:", error)

        return jsonify({
            "message": "Could not send the OTP. Check the Flask terminal for the error."
        }), 500

    finally:
        close_all(cursor, connection)

    if not row:

        with store_lock:
            otp_store.pop(contact, None)

        return jsonify({
            "message": (
                "No account found with this "
                + ("email." if kind == "email" else "phone number.")
                + " Please enter the email you registered with."
            )
        }), 404

    otp = "{:06d}".format(
        secrets.randbelow(1000000)
    )

    salt = secrets.token_hex(8)

    with store_lock:
        otp_store[contact].update({
            "user_id": row[0],
            "salt": salt,
            "hash": hash_otp(salt, otp)
        })

    result = deliver_otp(kind, contact, otp)

    if result == "failed":

        with store_lock:
            otp_store.pop(contact, None)

        return jsonify({
            "message": (
                "Could not send the OTP. Check SMTP_USER and "
                "SMTP_PASSWORD (Gmail App Password) in .env and "
                "the Flask terminal."
            )
        }), 502

    if result == "console":
        return jsonify({
            "message": (
                "Email is not set up yet, so the OTP was printed "
                "in the Flask terminal. Enter it below."
            )
        })

    return jsonify({
        "message": "OTP sent. Check your inbox and spam folder."
    })


# ------------------------------------------------------------
# VERIFY OTP
# ------------------------------------------------------------

@app.route("/api/verify-otp", methods=["POST"])
def verify_otp():

    data = request.get_json(silent=True) or {}

    kind, contact = clean_contact(
        data.get("contact", "")
    )

    otp = str(data.get("otp", "")).strip()

    if not kind or not re.fullmatch(r"\d{6}", otp):
        return jsonify({
            "message": "Please enter the 6-digit OTP."
        }), 400

    now = time.time()

    with store_lock:

        entry = otp_store.get(contact)

        if (
            not entry
            or not entry["hash"]
            or now > entry["expires_at"]
        ):
            return jsonify({
                "message": "Wrong or expired OTP."
            }), 400

        if entry["tries"] >= MAX_OTP_TRIES:
            del otp_store[contact]

            return jsonify({
                "message": "Too many wrong attempts. Please ask for a new OTP."
            }), 429

        if not hmac.compare_digest(
            entry["hash"],
            hash_otp(entry["salt"], otp)
        ):
            entry["tries"] += 1

            return jsonify({
                "message": "Wrong or expired OTP."
            }), 400

        user_id = entry["user_id"]
        del otp_store[contact]

        token = secrets.token_urlsafe(32)

        reset_tokens[token] = {
            "user_id": user_id,
            "expires_at": now + OTP_LIFETIME
        }

    return jsonify({
        "message": "OTP verified.",
        "reset_token": token
    })


# ------------------------------------------------------------
# RESET PASSWORD
# ------------------------------------------------------------

@app.route("/api/reset-password", methods=["POST"])
def reset_password():

    data = request.get_json(silent=True) or {}

    token = str(data.get("reset_token", ""))
    new_password = str(data.get("new_password", ""))

    if len(new_password) < 8:
        return jsonify({
            "message": "Password must be at least 8 characters"
        }), 400

    with store_lock:

        entry = reset_tokens.get(token)

        if not entry or time.time() > entry["expires_at"]:
            return jsonify({
                "message": "This reset has expired. Please start again."
            }), 400

        user_id = entry["user_id"]

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            UPDATE users
            SET password_hash = %s
            WHERE id = %s
            """,
            (
                generate_password_hash(new_password),
                user_id
            )
        )

        connection.commit()

    except Exception as error:
        print("Reset password error:", error)

        if connection:
            connection.rollback()

        return jsonify({
            "message": "Could not change the password. Check the Flask terminal for the error."
        }), 500

    finally:
        close_all(cursor, connection)

    with store_lock:
        reset_tokens.pop(token, None)

    return jsonify({
        "message": "Password changed successfully!"
    })


# ------------------------------------------------------------
# START FLASK
# ------------------------------------------------------------

# Check the database tables every time the backend starts,
# however it is started (python app.py or flask run).
ensure_schema()

if __name__ == "__main__":
    app.run(debug=os.getenv("FLASK_DEBUG") == "1")
