# Feedback backend

A small Flask + SQLite server that saves what people submit on the site's
`/feedback` page.

- `backend/src/app.py`: the routes (what the website sends requests to)
- `backend/src/db.py`: the SQL (creates the tables, saves and reads rows)
- `backend/tests/seed.py`: fills the database with sample data

## Running it

From the project root, `npm run dev` starts the backend and the website
together, and the first time it also makes `venv/`, installs
`requirements.txt` and adds the sample data. That's all most people need:
open http://localhost:5173/feedback to submit feedback, or
http://localhost:5173/dashboard to see it (password: `sightshare`, see below).

The rest of this section is for running the backend **by hand**, for example
to restart only the backend. `npm run dev` notices a backend that is already
running on port 8000 and won't start a second one.

Run every command below **from the project root**, in two terminals.

**Terminal 1: start the backend.** Leave it running.

```
python3 -m venv venv
. venv/bin/activate
pip3 install -r backend/src/requirements.txt
python3 backend/src/app.py
```

This creates an empty `feedback.db` in the project root.

**Terminal 2: add sample data (once), then start just the website.**

```
. venv/bin/activate
python3 backend/tests/seed.py
npm install
npm run dev:web
```

On Windows, activate with `venv\Scripts\activate` instead of `. venv/bin/activate`.

## The dashboard password

`/dashboard` and every route that **reads** feedback are behind one shared
password. Submitting feedback stays open to everyone.

- The default password is `sightshare`, for local development only.
- To set your own, start the backend with it, and give `seed.py` the same one:

  ```
  DASHBOARD_PASSWORD='something-long' python3 backend/src/app.py
  DASHBOARD_PASSWORD='something-long' python3 backend/tests/seed.py
  ```

- Logging in sets a signed cookie that lasts 31 days. Set `SECRET_KEY` too if
  you want logins to survive a server restart (otherwise a new key is made
  each time the server starts).
- The lock button on the dashboard logs that browser out.

## AI Insights (optional)

The dashboard's **AI Insights** panel uses Claude to summarize the filtered
responses and answer questions about them. It needs an Anthropic API key,
which only ever lives on the server, in `backend/.env`. **Git ignores that
file, so the key is never committed.** Add the key either way:

- **On the dashboard:** open AI Insights, click the small key icon, paste the
  key and save. The backend writes it to `backend/.env`.
- **By hand:** `cp backend/.env.example backend/.env`, then put your key in it.

Get a key at https://platform.claude.com (Settings → API keys). Each "Generate
insights" or "Ask AI" click is one paid API call; nothing is sent until you
click.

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
| GET | `/api/auth/` | whether this browser is logged in to the dashboard |
| POST | `/api/auth/login/` | log in with the dashboard password (JSON `{"password": ...}`) |
| POST | `/api/auth/logout/` | log this browser out |
| GET | `/api/reflections/` | list all member reflections 🔒 |
| POST | `/api/reflections/` | save a member reflection (JSON) |
| GET | `/api/reports/` | list all chapter reports, each with its photos 🔒 |
| POST | `/api/reports/` | save a chapter report (JSON) |
| GET | `/api/reports/<id>/` | one report and its photos 🔒 |
| POST | `/api/reports/<id>/photos/` | upload photos to a report (JPG/PNG, up to 10) |
| GET | `/api/uploads/<file>` | view an uploaded photo (used by `/dashboard`) 🔒 |
| GET | `/api/ai/key/` | whether an Anthropic API key is saved (never returns the key) 🔒 |
| POST | `/api/ai/key/` | save the key to `backend/.env` (JSON `{"key": ...}`, `""` removes it) 🔒 |
| POST | `/api/ai/insights/` | AI summary of the given responses (JSON `{"report_ids": [...], "reflection_ids": [...]}`) 🔒 |
| POST | `/api/ai/ask/` | ask the AI about the given responses (adds `question` and `history`) 🔒 |

🔒 needs the dashboard password (log in first).

While the backend is running, you can open the GET routes in your browser
after logging in on http://localhost:5173/dashboard, for example
http://localhost:5173/api/reports/.
