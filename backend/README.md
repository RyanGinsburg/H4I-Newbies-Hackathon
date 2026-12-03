# Sightshare feedback backend

A small Flask + SQLite API that saves responses from the site's `/feedback` page.
It follows the layout from the Cornell AppDev backend course: `app.py` has the
routes, and `db.py` has a `DatabaseDriver` class that runs the SQL.

**Local only.** The `GET` routes return every response, and the database is a
file on your computer. Don't deploy this as-is.

## Files

```
backend/
├── src/
│   ├── app.py            routes (Flask)
│   ├── db.py             DatabaseDriver: creates tables, inserts, queries (sqlite3)
│   ├── requirements.txt
│   ├── feedback.db       created on first run (git-ignored)
│   └── uploads/          chapter-report photos (git-ignored)
└── tests/
    └── seed.py           fills the database with sample data through the API
```

## Tables

| Table | One row per | Notes |
|---|---|---|
| `member_reflection` | anonymous member survey | |
| `chapter_report` | event reported by a chapter leader | |
| `report_photo` | uploaded photo | `REPORT_ID` is a foreign key to `chapter_report(ID)` (one report → many photos) |

## Run it

First time only:

```
cd backend/src
python3 -m venv venv
. venv/bin/activate
pip3 install -r requirements.txt
```

Every time, with two terminals:

```
# Terminal 1: the API on http://127.0.0.1:8000
cd backend/src
. venv/bin/activate
python3 app.py

# Terminal 2: the site on http://localhost:5173 (from the project root)
npm run dev
```

The site forwards `/api/...` requests to Flask (see `server.proxy` in
`vite.config.js`). Open http://localhost:5173/feedback and submit the form.

## Sample data

To start with a filled database instead of an empty one, run the seed script
while `app.py` is running:

```
# Terminal 3, or terminal 2 before npm run dev
cd backend/src
. venv/bin/activate
python3 ../tests/seed.py
```

It sends real requests to the API, the same way the website does. It adds
7 chapter reports (8 photos taken from `src/assets`) and 16 member reflections.
The data is identical for everyone. Most reflections match a report by school,
date and activity, so join queries return results.

If the database already has data, the script stops instead of adding duplicates.
Use `--force` to add the sample data anyway. To reset to just the sample data,
stop `app.py`, delete `feedback.db` and `uploads/`, start `app.py` again, and
re-run the script.

## Routes

| Method | Route | Body | Returns |
|---|---|---|---|
| GET | `/api/reflections/` | | `{"reflections": [...]}` |
| POST | `/api/reflections/` | JSON | the new reflection, `201` |
| GET | `/api/reports/` | | `{"reports": [...]}` |
| POST | `/api/reports/` | JSON | the new report, `201` |
| GET | `/api/reports/<id>/` | | the report and its `photos` |
| POST | `/api/reports/<id>/photos/` | multipart, files under `photos` (JPG/PNG, max 10 per report) | `{"photos": [...]}`, `201` |

Errors come back as `{"error": "..."}`: `400` for missing or invalid fields, `404` if
not found.

**Required fields.** Members: `school`, `event_date`, `activity`, `rating` (1–5),
`duration`, `first_activity`, `prepared`, `went_well`, `again`. Leaders: `school`,
`event_date`, `activity`, `volunteers` (≥ 0), `rating`, `went_well`, `again`.

Try it with curl (or Postman) while `app.py` is running. JSON requests need the
`Content-Type` header:

```
curl -X POST http://127.0.0.1:8000/api/reports/ \
  -H "Content-Type: application/json" \
  -d '{"school":"Stuyvesant High School","event_date":"2026-11-20","activity":"Fundraiser","volunteers":12,"rating":5,"went_well":"Great turnout","again":"Yes"}'

curl -F "photos=@photo.jpg" http://127.0.0.1:8000/api/reports/1/photos/

curl http://127.0.0.1:8000/api/reports/1/
```

## Look at the data

Open `backend/src/feedback.db` in [DB Browser for SQLite](https://sqlitebrowser.org/)
or a SQLite VS Code extension. You can also use the terminal:

```
cd backend/src
sqlite3 feedback.db "SELECT SCHOOL, ACTIVITY, RATING FROM member_reflection;"

# Average member rating for each leader-reported event
sqlite3 feedback.db "
  SELECT r.SCHOOL, r.EVENT_DATE, r.ACTIVITY,
         COUNT(m.ID) AS reflections, AVG(m.RATING) AS avg_rating
  FROM chapter_report r
  LEFT JOIN member_reflection m
    ON m.SCHOOL = r.SCHOOL AND m.EVENT_DATE = r.EVENT_DATE AND m.ACTIVITY = r.ACTIVITY
  GROUP BY r.ID;"
```

To start over, stop `app.py`, delete `feedback.db` and `uploads/`, and run it again.
