import hmac
import json
import os
import time
from functools import wraps

from flask import Flask, request, send_from_directory, session
from werkzeug.utils import secure_filename

import ai
import db

DB = db.DatabaseDriver()

app = Flask(__name__)

# The dashboard (/dashboard) is behind one shared password. Set your own with
# the DASHBOARD_PASSWORD environment variable; the default is only for local
# development. SECRET_KEY signs the login cookie; without it, a random key is
# made at startup, so everyone is logged out when the server restarts.
DASHBOARD_PASSWORD = os.environ.get("DASHBOARD_PASSWORD", "sightshare")
app.secret_key = os.environ.get("SECRET_KEY") or os.urandom(32)
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
# Reject uploads bigger than 50 MB in total
app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024

UPLOAD_FOLDER = "uploads"
ALLOWED_PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png"}
MAX_PHOTOS_PER_REPORT = 10


# -- HELPERS ----------------------------------------------------------------


def success_response(body, code=200):
    return json.dumps(body), code


def failure_response(message, code=404):
    return json.dumps({"error": message}), code


def clean(value):
    """
    Trims text answers and turns empty answers into None (stored as NULL).
    """
    if isinstance(value, str):
        value = value.strip()
    return value if value not in ("", None) else None


def read_body():
    """
    Parses the JSON request body into a dictionary of cleaned answers.
    Returns None if the body isn't a valid JSON object.
    """
    try:
        body = json.loads(request.data)
    except ValueError:
        return None
    if not isinstance(body, dict):
        return None
    return {key: clean(value) for key, value in body.items()}


def missing_fields(body, required):
    """
    Returns the names of required fields that are missing or empty.
    """
    return [field for field in required if body.get(field) is None]


def to_int(value, low, high=None):
    """
    Converts value to an int between low and high, or returns None if it can't.
    """
    try:
        number = int(value)
    except (TypeError, ValueError):
        return None
    if number < low or (high is not None and number > high):
        return None
    return number


def admin_only(route):
    """
    Lets a request through only if this browser has logged in with the
    dashboard password. Used on every route that reads feedback.
    """

    @wraps(route)
    def wrapper(*args, **kwargs):
        if not session.get("admin"):
            return failure_response("Dashboard password required", 401)
        return route(*args, **kwargs)

    return wrapper


# -- DASHBOARD LOGIN ROUTES -------------------------------------------------


@app.route("/api/auth/")
def get_auth():
    """
    Endpoint for checking whether this browser is logged in to the dashboard
    """
    return success_response({"admin": bool(session.get("admin"))})


@app.route("/api/auth/login/", methods=["POST"])
def login():
    """
    Endpoint for logging in to the dashboard with the shared password.
    Sets a signed, HttpOnly cookie that the read routes check.
    """
    body = read_body() or {}
    password = body.get("password") or ""
    if not hmac.compare_digest(str(password).encode(), DASHBOARD_PASSWORD.encode()):
        time.sleep(0.5)  # slows down anyone guessing passwords
        return failure_response("That password isn’t right", 401)
    session["admin"] = True
    session.permanent = True  # stays logged in for 31 days
    return success_response({"admin": True})


@app.route("/api/auth/logout/", methods=["POST"])
def logout():
    """
    Endpoint for locking the dashboard again in this browser
    """
    session.pop("admin", None)
    return success_response({"admin": False})


# -- MEMBER REFLECTION ROUTES -----------------------------------------------

REFLECTION_REQUIRED = [
    "school",
    "event_date",
    "activity",
    "rating",
    "duration",
    "first_activity",
    "prepared",
    "went_well",
    "again",
]


@app.route("/api/reflections/")
@admin_only
def get_reflections():
    """
    Endpoint for getting all member reflections
    """
    return success_response({"reflections": DB.get_all_reflections()})


@app.route("/api/reflections/", methods=["POST"])
def create_reflection():
    """
    Endpoint for submitting an anonymous member reflection
    """
    body = read_body()
    if body is None:
        return failure_response("Request body must be a JSON object", 400)

    missing = missing_fields(body, REFLECTION_REQUIRED)
    if missing:
        return failure_response("Missing fields: " + ", ".join(missing), 400)

    rating = to_int(body["rating"], 1, 5)
    if rating is None:
        return failure_response("Rating must be a whole number from 1 to 5", 400)

    reflection_id = DB.insert_reflection_table(
        body["school"],
        body.get("school_state"),
        body["event_date"],
        body["activity"],
        body.get("activity_other"),
        rating,
        body["duration"],
        body["first_activity"],
        body["prepared"],
        body["went_well"],
        body["again"],
        body.get("learned"),
        body.get("anything_else"),
    )
    reflection = DB.get_reflection_by_id(reflection_id)
    if reflection is None:
        return failure_response("Something went wrong while saving the reflection!", 500)
    return success_response(reflection, 201)


# -- CHAPTER REPORT ROUTES --------------------------------------------------

REPORT_REQUIRED = [
    "school",
    "event_date",
    "activity",
    "volunteers",
    "rating",
    "went_well",
    "again",
]


@app.route("/api/reports/")
@admin_only
def get_reports():
    """
    Endpoint for getting all chapter reports
    """
    reports = DB.get_all_reports()
    photos = DB.get_all_photos()
    for report in reports:
        report["photos"] = photos.get(report["id"], [])
    return success_response({"reports": reports})


@app.route("/api/reports/", methods=["POST"])
def create_report():
    """
    Endpoint for submitting a chapter leader's event report
    """
    body = read_body()
    if body is None:
        return failure_response("Request body must be a JSON object", 400)

    missing = missing_fields(body, REPORT_REQUIRED)
    if missing:
        return failure_response("Missing fields: " + ", ".join(missing), 400)

    rating = to_int(body["rating"], 1, 5)
    if rating is None:
        return failure_response("Rating must be a whole number from 1 to 5", 400)
    volunteers = to_int(body["volunteers"], 0)
    if volunteers is None:
        return failure_response("Volunteers must be a whole number 0 or more", 400)

    report_id = DB.insert_report_table(
        body["school"],
        body.get("school_state"),
        body["event_date"],
        body["activity"],
        body.get("activity_other"),
        body.get("partner"),
        volunteers,
        body.get("other_totals"),
        rating,
        body["went_well"],
        body["again"],
    )
    report = DB.get_report_by_id(report_id)
    if report is None:
        return failure_response("Something went wrong while saving the report!", 500)
    report["photos"] = []
    return success_response(report, 201)


@app.route("/api/reports/<int:report_id>/")
@admin_only
def get_report(report_id):
    """
    Endpoint for getting a chapter report and its photos
    """
    report = DB.get_report_by_id(report_id)
    if report is None:
        return failure_response("Report not found!")
    report["photos"] = DB.get_photos_of_report(report_id)
    return success_response(report)


@app.route("/api/reports/<int:report_id>/photos/", methods=["POST"])
def upload_report_photos(report_id):
    """
    Endpoint for uploading photos (JPG or PNG, up to 10) to a chapter report.
    Expects multipart form data with one or more files under "photos".
    """
    if DB.get_report_by_id(report_id) is None:
        return failure_response("Report not found!")

    files = [f for f in request.files.getlist("photos") if f.filename]
    if not files:
        return failure_response("No photos were uploaded", 400)

    existing = len(DB.get_photos_of_report(report_id))
    if existing + len(files) > MAX_PHOTOS_PER_REPORT:
        return failure_response(
            f"A report can have at most {MAX_PHOTOS_PER_REPORT} photos", 400
        )

    for f in files:
        extension = os.path.splitext(f.filename)[1].lower()
        if extension not in ALLOWED_PHOTO_EXTENSIONS:
            return failure_response("Photos must be JPG or PNG files", 400)

    os.makedirs(UPLOAD_FOLDER, exist_ok=True)
    for i, f in enumerate(files, start=existing + 1):
        file_name = f"{report_id}_{i}_{secure_filename(f.filename)}"
        file_path = os.path.join(UPLOAD_FOLDER, file_name)
        f.save(file_path)
        DB.insert_photo(report_id, file_path)

    return success_response({"photos": DB.get_photos_of_report(report_id)}, 201)


# -- AI INSIGHTS ROUTES -----------------------------------------------------


def selected_feedback(body):
    """
    The reports and reflections whose ids the dashboard sent (the ones that
    match its filters), read from the database.
    """
    report_ids = {i for i in body.get("report_ids") or [] if isinstance(i, int)}
    reflection_ids = {i for i in body.get("reflection_ids") or [] if isinstance(i, int)}
    reports = [r for r in DB.get_all_reports() if r["id"] in report_ids]
    reflections = [r for r in DB.get_all_reflections() if r["id"] in reflection_ids]
    return reports, reflections


def ai_route(work):
    """
    Runs work(reports, reflections, body) for an AI route and turns its
    errors into JSON responses.
    """
    try:
        body = json.loads(request.data)
    except ValueError:
        body = None
    if not isinstance(body, dict):
        return failure_response("Request body must be a JSON object", 400)
    reports, reflections = selected_feedback(body)
    if not reports and not reflections:
        return failure_response("There’s no feedback to look at with these filters", 400)
    try:
        return success_response(work(reports, reflections, body))
    except ai.AIError as e:
        return failure_response(e.message, e.code)


@app.route("/api/ai/key/")
@admin_only
def get_ai_key():
    """
    Endpoint for checking whether an Anthropic API key is set. Never returns
    the key itself, only its last 4 characters.
    """
    return success_response(ai.key_status())


@app.route("/api/ai/key/", methods=["POST"])
@admin_only
def set_ai_key():
    """
    Endpoint for saving the Anthropic API key to backend/.env (ignored by git).
    Send {"key": ""} to remove it.
    """
    body = read_body()
    if body is None:
        return failure_response("Request body must be a JSON object", 400)
    key = body.get("key") or ""
    if key and (not key.startswith("sk-ant-") or any(c.isspace() for c in key)):
        return failure_response("That doesn’t look like an Anthropic API key (they start with sk-ant-)", 400)
    ai.save_key(key)
    return success_response(ai.key_status())


@app.route("/api/ai/insights/", methods=["POST"])
@admin_only
def get_ai_insights():
    """
    Endpoint for AI-written improvements, lessons, suggestions and themes for
    the chosen reports and reflections.
    """
    return ai_route(lambda reports, reflections, body: ai.insights(reports, reflections))


@app.route("/api/ai/ask/", methods=["POST"])
@admin_only
def ask_ai():
    """
    Endpoint for asking the AI a question about the chosen reports and
    reflections. Expects {"question": ..., "history": [...], plus the ids}.
    """

    def work(reports, reflections, body):
        question = clean(body.get("question"))
        if not isinstance(question, str):
            raise ai.AIError("Type a question first", 400)
        history = body.get("history") if isinstance(body.get("history"), list) else []
        history = [turn for turn in history if isinstance(turn, dict)]
        return {"answer": ai.ask(reports, reflections, question[:2000], history)}

    return ai_route(work)


# -- UPLOADED PHOTOS --------------------------------------------------------


@app.route("/api/uploads/<path:file_name>")
@admin_only
def get_upload(file_name):
    """
    Endpoint for viewing a photo a chapter leader uploaded. The dashboard
    shows these next to each report. send_from_directory refuses paths that
    try to leave the uploads folder.
    """
    return send_from_directory(os.path.abspath(UPLOAD_FOLDER), file_name)


if __name__ == "__main__":
    if "DASHBOARD_PASSWORD" not in os.environ:
        print(" * Dashboard password is the default, \"sightshare\". Set DASHBOARD_PASSWORD to change it.")
    # 127.0.0.1 = only this computer can reach the server (the course uses
    # 0.0.0.0, which also exposes it to everyone on your Wi-Fi network).
    app.run(host="127.0.0.1", port=8000, debug=True)
