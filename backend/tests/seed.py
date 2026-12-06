"""
Fills the feedback database with realistic sample data by sending requests to
the running backend, the same way the website does.

Usage (with app.py already running in another terminal):

    cd backend/src
    . venv/bin/activate
    python3 ../tests/seed.py            # refuses if the database already has data
    python3 ../tests/seed.py --force    # add the sample data anyway

The data is always the same, so everyone on the team gets an identical
database. Several member reflections match a chapter report (same school, date
and activity), so JOIN queries between the tables return results.
"""

import os
import sys
from pathlib import Path

import requests

BASE_URL = "http://127.0.0.1:8000"
# Reading the database needs the dashboard password (see app.py)
DASHBOARD_PASSWORD = os.environ.get("DASHBOARD_PASSWORD", "sightshare")

# One session for every request, so the login cookie is sent along
http = requests.Session()

# Real Sightshare photos from the website, used as sample report uploads
ASSETS = Path(__file__).resolve().parents[2] / "src" / "assets"


# -- SAMPLE DATA --------------------------------------------------------------

def report(school, event_date, activity, volunteers, rating, went_well, again,
           partner=None, other_totals=None, activity_other=None,
           school_state=None, photos=()):
    """
    Builds one chapter report. `photos` are file names from src/assets.
    """
    return {
        "body": {
            "school": school,
            "school_state": school_state,
            "event_date": event_date,
            "activity": activity,
            "activity_other": activity_other,
            "partner": partner,
            "volunteers": volunteers,
            "other_totals": other_totals,
            "rating": rating,
            "went_well": went_well,
            "again": again,
        },
        "photos": list(photos),
    }


def reflection(school, event_date, activity, rating, duration, first_activity,
               prepared, went_well, again, learned=None, anything_else=None,
               activity_other=None, school_state=None):
    """
    Builds one anonymous member reflection.
    """
    return {
        "school": school,
        "school_state": school_state,
        "event_date": event_date,
        "activity": activity,
        "activity_other": activity_other,
        "rating": rating,
        "duration": duration,
        "first_activity": first_activity,
        "prepared": prepared,
        "went_well": went_well,
        "again": again,
        "learned": learned,
        "anything_else": anything_else,
    }


REPORTS = [
    report("Stuyvesant High School", "2026-10-04", "Glasses collection drive", 14, 5,
           "Collection boxes in every homeroom worked really well. Next time we should start "
           "advertising a week earlier.", "Yes",
           partner="Lions Club of NYC", other_totals="212 pairs of glasses collected",
           photos=["glassesdrive.PNG", "StuyHS.JPG"]),
    report("Herricks High School", "2026-10-11", "Voice-letter drive", 9, 4,
           "Members loved recording letters. The recording room was noisy, so we need a "
           "quieter space.", "Yes",
           other_totals="38 voice letters recorded",
           photos=["voiceletters.JPG", "herricks.JPG"]),
    report("Townsend Harris High School", "2026-10-18", "Fundraiser", 11, 4,
           "Bracelet sale at lunch did great. We ran out of small sizes by Wednesday.", "Yes",
           other_totals="$340 raised, 45 bracelets sold",
           photos=["fundraising.PNG", "funds.png"]),
    report("Brooklyn Technical High School", "2026-10-25", "Story interview", 5, 5,
           "Our guest shared how she navigates the subway with low vision. Everyone was engaged "
           "and asked great questions.", "Yes",
           partner="Lighthouse Guild", photos=["interviewing.JPG"]),
    report("Crescenta Valley High School", "2026-11-01", "Eye health campaign or class", 7, 3,
           "The presentation went fine but turnout was low because of a club fair the same day.",
           "Maybe", other_totals="2 new members joined"),
    report("Syosset High School", "2026-11-08", "Other", 8, 4,
           "Members practiced reading and writing basic Braille. Need more slates and styluses "
           "next time.", "Yes",
           activity_other="Braille workshop", partner="Helen Keller Services",
           photos=["volunteering.PNG"]),
    report("Lincoln Park High School", "2026-11-15", "Eye camp or screening", 6, 4,
           "Helped check in over 60 people at the free screening. The line got long around noon.",
           "Maybe", school_state="IL", partner="Chicago Lighthouse"),
]

REFLECTIONS = [
    # Stuyvesant glasses drive (matches report 1)
    reflection("Stuyvesant High School", "2026-10-04", "Glasses collection drive", 5,
               "1–2 hours", "Yes", "Agree",
               "Sorting the glasses by prescription was fun. Clearer instructions at the start "
               "would help.", "Yes",
               learned="One pair of glasses can change how someone does in school."),
    reflection("Stuyvesant High School", "2026-10-04", "Glasses collection drive", 4,
               "1–2 hours", "No", "Strongly agree",
               "Well organized. We could use more boxes for the drop-off points.", "Yes"),
    reflection("Stuyvesant High School", "2026-10-04", "Glasses collection drive", 5,
               "30 minutes–1 hour", "Yes", "Neutral",
               "Great energy! I wasn't sure what to do at first.", "Maybe",
               anything_else="A short training video beforehand would be nice."),
    # Herricks voice-letter drive (matches report 2)
    reflection("Herricks High School", "2026-10-11", "Voice-letter drive", 4,
               "30 minutes–1 hour", "Yes", "Agree",
               "Recording letters felt meaningful. The room was a bit loud.", "Yes",
               learned="Voice letters let people hear warmth that text can't carry."),
    reflection("Herricks High School", "2026-10-11", "Voice-letter drive", 3,
               "Less than 30 minutes", "No", "Disagree",
               "It was okay, but I didn't know what to say in my letter.", "Maybe",
               anything_else="Example scripts would help first-timers."),
    reflection("Herricks High School", "2026-10-11", "Voice-letter drive", 5,
               "1–2 hours", "No", "Strongly agree",
               "Loved it. I recorded five letters!", "Yes"),
    # Townsend Harris fundraiser (matches report 3)
    reflection("Townsend Harris High School", "2026-10-18", "Fundraiser", 4,
               "2–3 hours", "No", "Agree",
               "Selling bracelets with friends was fun. We needed more change for cash.", "Yes"),
    reflection("Townsend Harris High School", "2026-10-18", "Fundraiser", 4,
               "1–2 hours", "Yes", "Neutral",
               "Good event. Explaining where the money goes made people more likely to buy.",
               "Yes", learned="People give more when they know the story behind it."),
    # Brooklyn Tech story interview (matches report 4)
    reflection("Brooklyn Technical High School", "2026-10-25", "Story interview", 5,
               "1–2 hours", "Yes", "Agree",
               "Hearing her story was eye-opening. I'd love more time for questions.", "Yes",
               learned="Small design choices, like contrast on signs, matter a lot."),
    reflection("Brooklyn Technical High School", "2026-10-25", "Story interview", 5,
               "1–2 hours", "No", "Strongly agree",
               "Best Sightshare event I've been to.", "Yes"),
    # Crescenta Valley class (matches report 5)
    reflection("Crescenta Valley High School", "2026-11-01", "Eye health campaign or class", 3,
               "30 minutes–1 hour", "Yes", "Neutral",
               "The slides were informative but long.", "Maybe",
               anything_else="More interactive activities please."),
    reflection("Crescenta Valley High School", "2026-11-01", "Eye health campaign or class", 4,
               "30 minutes–1 hour", "No", "Agree",
               "Good info about eye strain from screens.", "Yes"),
    # Syosset Braille workshop (matches report 6)
    reflection("Syosset High School", "2026-11-08", "Other", 4,
               "1–2 hours", "Yes", "Disagree",
               "Braille is harder than it looks! More practice sheets would help.", "Yes",
               activity_other="Braille workshop",
               learned="How much patience it takes to learn Braille as an adult."),
    # Events with no chapter report yet
    reflection("Columbia University", "2026-11-12", "Direct volunteering", 5,
               "2–3 hours", "No", "Strongly agree",
               "Helped a student set up a screen reader. Very rewarding.", "Yes",
               learned="VoiceOver has a lot of features I never knew about."),
    reflection("Emory University", "2026-11-14", "Eye camp or screening", 4,
               "3–4 hours", "Yes", "Agree",
               "Long day but worth it. Lunch break was too short.", "Maybe"),
    reflection("Stuyvesant High School", "2026-11-20", "Voice-letter drive", 4,
               "30 minutes–1 hour", "No", "Agree",
               "Quick and easy to join during lunch.", "Yes"),
]


# -- SENDING REQUESTS ---------------------------------------------------------

def post_json(path, body):
    """
    Sends a JSON POST request and returns the response body. Stops the script
    if the server returns an error.
    """
    response = http.post(BASE_URL + path, json=body)
    if response.status_code != 201:
        sys.exit(f"POST {path} failed ({response.status_code}): {response.text}")
    return response.json()


def upload_photos(report_id, file_names):
    """
    Uploads photos from src/assets to a chapter report.
    """
    files = []
    for name in file_names:
        path = ASSETS / name
        mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
        files.append(("photos", (name, path.read_bytes(), mime)))
    response = http.post(f"{BASE_URL}/api/reports/{report_id}/photos/", files=files)
    if response.status_code != 201:
        sys.exit(f"Photo upload failed ({response.status_code}): {response.text}")
    return response.json()["photos"]


def database_has_data():
    """
    Returns True if there are already reports or reflections in the database.
    """
    login = http.post(BASE_URL + "/api/auth/login/", json={"password": DASHBOARD_PASSWORD})
    if login.status_code != 200:
        sys.exit("The dashboard password was rejected. Set DASHBOARD_PASSWORD to the same value as the backend.")
    reports = http.get(BASE_URL + "/api/reports/").json()["reports"]
    reflections = http.get(BASE_URL + "/api/reflections/").json()["reflections"]
    return bool(reports or reflections)


def main():
    force = "--force" in sys.argv

    try:
        has_data = database_has_data()
    except requests.ConnectionError:
        sys.exit(
            f"Couldn't reach the backend at {BASE_URL}.\n"
            "Start it first: cd backend/src && . venv/bin/activate && python3 app.py"
        )

    if has_data and not force:
        sys.exit(
            "The database already has data, so nothing was added.\n"
            "Run with --force to add the sample data anyway, or delete "
            "backend/src/feedback.db and restart app.py to start fresh."
        )

    photo_count = 0
    for item in REPORTS:
        saved = post_json("/api/reports/", item["body"])
        if item["photos"]:
            photo_count += len(upload_photos(saved["id"], item["photos"]))
        print(f"  report #{saved['id']}: {saved['school']} · {saved['activity']}")

    for body in REFLECTIONS:
        post_json("/api/reflections/", body)

    print(
        f"\nAdded {len(REPORTS)} chapter reports, {photo_count} photos "
        f"and {len(REFLECTIONS)} member reflections."
    )


if __name__ == "__main__":
    main()
