# Sightshare

This is a full-stack personalized website for the nonprofit Sightshare, a student-led 501c3 organization supporting visually impaired community

## Visit us at sightshare.org 

## Running it locally

You need [Node.js](https://nodejs.org) and [Python 3](https://www.python.org/downloads/)
(Macs often have Python already; check with `python3 --version`). Then, from the
project folder:

```
npm install
npm run dev
```

Open http://localhost:5173. That one command starts the website **and** the
feedback backend together, so the feedback form and the chapter dashboard work.
Press Ctrl+C once to stop both.

- **Chapter dashboard:** http://localhost:5173/dashboard (or "Log in" in the
  navbar). The local password is `sightshare`; see
  [backend/README.md](backend/README.md#the-dashboard-password) to change it.
- **The first run takes a minute:** it makes a Python environment in `venv/`,
  installs the backend's packages, and fills a new `feedback.db` with sample
  data. After that it starts in a few seconds. It reinstalls packages only when
  `backend/src/requirements.txt` changes.
- **No Python?** The website still starts; only `/feedback` submissions and
  `/dashboard` won't work until you install it.
- **Website only:** `npm run dev:web` starts just the frontend, like before.
- More about the backend (its tables, routes, AI Insights, running it by hand):
  [backend/README.md](backend/README.md).
