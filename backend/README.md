# Feedback backend

A small Flask + SQLite server that saves what people submit on the site's
`/feedback` page.

- `backend/src/app.py`: the routes (what the website sends requests to)
- `backend/src/db.py`: the SQL (creates the tables, saves and reads rows)
- `backend/tests/seed.py`: fills the database with sample data

Run every command below **from the project root**. You need two terminals.

## First time

**Terminal 1: start the backend.** Leave it running.

```
python3 -m venv venv
. venv/bin/activate
pip3 install -r backend/src/requirements.txt
python3 backend/src/app.py
```

This creates an empty `feedback.db` in the project root.

**Terminal 2: add sample data, then start the website.**

```
. venv/bin/activate
python3 backend/tests/seed.py
npm install
npm run dev
```

Open http://localhost:5173/feedback.

## Every time after that

**Terminal 1:**

```
. venv/bin/activate
python3 backend/src/app.py
```

**Terminal 2:**

```
npm run dev
```

The sample data is still saved, so you don't need to run `seed.py` again.

## Start over

Stop the backend with **Ctrl+C**, then run:

```
rm -f feedback.db
rm -rf uploads
```

Then follow "Every time after that". After the backend starts, run
`python3 backend/tests/seed.py` in Terminal 2 to add the sample data again.

## The tables

The database has three tables.

**`member_reflection`**: one row per anonymous member survey.
Holds the school, event date, event type, rating (1–5), how long it lasted,
whether it was their first activity, how prepared they felt, what went well,
whether they'd volunteer again, and two optional comments.

**`chapter_report`**: one row per event, submitted by a chapter leader.
Holds the school, event date, event type, partner organization, number of
volunteers, other totals (like money raised), rating (1–5), what went well, and
whether the chapter would run it again.

**`report_photo`**: one row per photo a chapter leader uploads.
Each row has a `REPORT_ID` saying which report it belongs to. One report can
have many photos. The image files are saved in the `uploads/` folder.

Every table has an `ID` column that numbers its rows 1, 2, 3, and so on.
Member reflections don't link to reports directly. To connect them, match on
school, event date and event type.

## Routes

| Method | Route | What it does |
|---|---|---|
| GET | `/api/reflections/` | list all member reflections |
| POST | `/api/reflections/` | save a member reflection (JSON) |
| GET | `/api/reports/` | list all chapter reports |
| POST | `/api/reports/` | save a chapter report (JSON) |
| GET | `/api/reports/<id>/` | one report and its photos |
| POST | `/api/reports/<id>/photos/` | upload photos to a report (JPG/PNG, up to 10) |

While the backend is running, you can open the GET routes in your browser, for
example http://127.0.0.1:8000/api/reports/.

## Looking at the data

Open `feedback.db` (in the project root) with
[DB Browser for SQLite](https://sqlitebrowser.org/) or a SQLite extension in VS
Code. You can also query it from the terminal:

```
sqlite3 feedback.db "SELECT SCHOOL, ACTIVITY, RATING FROM member_reflection;"
```

This database is only on your computer, and anyone who can reach the server can
read every response. Don't put this online as-is.
