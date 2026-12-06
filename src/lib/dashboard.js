/**
 * Data for the chapter dashboard (/dashboard).
 *
 * Reads the two feedback tables from the Flask backend and joins them into
 * events: a chapter report and the member reflections that match it on school,
 * event date and event type (the same join backend/README.md describes).
 * Reflections that no leader has reported yet still become events, flagged
 * `reported: false`, so admins can see what's missing.
 */

const UNREACHABLE = "couldn’t reach the server";

async function request(url, { signal, body } = {}) {
  let response;
  try {
    response = await fetch(url, {
      signal,
      credentials: "same-origin",
      ...(body !== undefined && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new Error(UNREACHABLE);
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    const error = new Error(result?.error || UNREACHABLE);
    error.status = response.status; // 401 = the dashboard password is needed
    throw error;
  }
  return result;
}

const getJson = (url, signal) => request(url, { signal });

/* The dashboard is behind one shared password, checked by the backend. */
export const login = (password) => request("/api/auth/login/", { body: { password } });
export const logout = () => request("/api/auth/logout/", { body: {} });

export async function loadFeedback(signal) {
  const [{ reports }, { reflections }] = await Promise.all([
    getJson("/api/reports/", signal),
    getJson("/api/reflections/", signal),
  ]);
  return { reports, reflections };
}

/** "Other" activities are stored with the typed name in activity_other. */
export const activityLabel = (row) =>
  row.activity === "Other" && row.activity_other ? row.activity_other : row.activity;

const eventKey = (row) => [row.event_date, row.school, activityLabel(row)].join("~");

/** Photos are saved as "uploads/<file>" and served by /api/uploads/<file>. */
export const photoUrl = (photo) =>
  `/api/uploads/${encodeURIComponent(photo.file_path.split(/[\\/]/).pop())}`;

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/** Parses "YYYY-MM-DD" as a local date (new Date() would treat it as UTC). */
export function parseDay(value) {
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

const dayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const longFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

export const formatDay = (value) => dayFormat.format(parseDay(value));
export const formatLongDay = (value) => longFormat.format(parseDay(value));
export const formatMonth = (value) => monthFormat.format(parseDay(value));

export const RANGES = [
  { id: "all", label: "All time", days: null },
  { id: "90", label: "90 days", days: 90 },
  { id: "30", label: "30 days", days: 30 },
];

function inRange(dateValue, rangeId) {
  const range = RANGES.find((r) => r.id === rangeId);
  if (!range?.days) return true;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - range.days);
  return parseDay(dateValue) >= start;
}

/* ------------------------------------------------------------------ */
/* Aggregation                                                         */
/* ------------------------------------------------------------------ */

const average = (values) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

const share = (rows, test) =>
  rows.length ? rows.filter(test).length / rows.length : null;

const PREPARED_OK = new Set(["Agree", "Strongly agree"]);
const LOW_RATING = 3.5;

/** Joins reports and reflections into one list of events, newest first. */
export function buildEvents({ reports, reflections }, rangeId = "all") {
  const events = new Map();

  for (const report of reports) {
    if (!inRange(report.event_date, rangeId)) continue;
    events.set(eventKey(report), {
      key: eventKey(report),
      school: report.school,
      state: report.school_state,
      date: report.event_date,
      activity: activityLabel(report),
      report,
      reflections: [],
    });
  }

  for (const reflection of reflections) {
    if (!inRange(reflection.event_date, rangeId)) continue;
    const key = eventKey(reflection);
    if (!events.has(key)) {
      events.set(key, {
        key,
        school: reflection.school,
        state: reflection.school_state,
        date: reflection.event_date,
        activity: activityLabel(reflection),
        report: null,
        reflections: [],
      });
    }
    events.get(key).reflections.push(reflection);
  }

  return [...events.values()]
    .map((event) => {
      const memberRating = average(event.reflections.map((r) => r.rating));
      return {
        ...event,
        reported: Boolean(event.report),
        memberRating,
        // Members' view wins when we have it; otherwise the leader's rating
        rating: memberRating ?? event.report?.rating ?? null,
        volunteers: event.report?.volunteers ?? null,
        returnRate: share(event.reflections, (r) => r.again === "Yes"),
        preparedRate: share(event.reflections, (r) => PREPARED_OK.has(r.prepared)),
        firstTimers: event.reflections.filter((r) => r.first_activity === "Yes").length,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.school.localeCompare(b.school));
}

/** Rolls events up into one row per chapter. */
export function buildChapters(events) {
  const chapters = new Map();
  for (const event of events) {
    if (!chapters.has(event.school)) {
      chapters.set(event.school, { name: event.school, state: event.state, events: [] });
    }
    chapters.get(event.school).events.push(event);
  }

  return [...chapters.values()].map((chapter) => {
    const reflections = chapter.events.flatMap((e) => e.reflections);
    const reported = chapter.events.filter((e) => e.reported);
    const rating = average(
      reflections.length
        ? reflections.map((r) => r.rating)
        : reported.map((e) => e.report.rating),
    );
    const chapterWithStats = {
      ...chapter,
      eventCount: chapter.events.length,
      reportedCount: reported.length,
      unreportedCount: chapter.events.length - reported.length,
      volunteers: reported.reduce((sum, e) => sum + e.report.volunteers, 0),
      reflectionCount: reflections.length,
      rating,
      returnRate: share(reflections, (r) => r.again === "Yes"),
      preparedRate: share(reflections, (r) => PREPARED_OK.has(r.prepared)),
      lastDate: chapter.events[0].date, // events arrive newest first
    };
    chapterWithStats.flags = chapterFlags(chapterWithStats);
    return chapterWithStats;
  });
}

/** Short, plain reasons a chapter might need an admin's attention. */
function chapterFlags(chapter) {
  const flags = [];
  if (chapter.unreportedCount) {
    flags.push(
      chapter.unreportedCount === 1
        ? "1 event without a leader report"
        : `${chapter.unreportedCount} events without a leader report`,
    );
  }
  if (chapter.rating !== null && chapter.rating < LOW_RATING) {
    flags.push(`Rated ${chapter.rating.toFixed(1)} of 5`);
  }
  if (chapter.reflectionCount >= 2 && chapter.preparedRate !== null && chapter.preparedRate < 0.5) {
    flags.push("Members didn’t feel prepared");
  }
  return flags;
}

/** Organization-wide numbers for the stat strip. */
export function buildTotals(events, chapters) {
  const reflections = events.flatMap((e) => e.reflections);
  const reported = events.filter((e) => e.reported);
  return {
    rating: average(reflections.map((r) => r.rating)),
    reflectionCount: reflections.length,
    eventCount: events.length,
    reportedCount: reported.length,
    volunteers: reported.reduce((sum, e) => sum + e.report.volunteers, 0),
    chapterCount: chapters.length,
    returnRate: share(reflections, (r) => r.again === "Yes"),
    firstTimers: reflections.filter((r) => r.first_activity === "Yes").length,
  };
}

/** Event count and member rating per activity type, most common first. */
export function buildActivityMix(events) {
  const mix = new Map();
  for (const event of events) {
    if (!mix.has(event.activity)) mix.set(event.activity, { activity: event.activity, events: [] });
    mix.get(event.activity).events.push(event);
  }
  return [...mix.values()]
    .map((row) => ({
      activity: row.activity,
      count: row.events.length,
      rating: average(row.events.map((e) => e.rating).filter((r) => r !== null)),
    }))
    .sort((a, b) => b.count - a.count || a.activity.localeCompare(b.activity));
}

/** Every written member comment, with the event it came from. */
export function buildVoices(events) {
  return events.flatMap((event) =>
    event.reflections.flatMap((r) =>
      [
        { id: `${r.id}-w`, kind: "Feedback", text: r.went_well },
        r.learned && { id: `${r.id}-l`, kind: "What stuck", text: r.learned },
        r.anything_else && { id: `${r.id}-a`, kind: "Anything else", text: r.anything_else },
      ]
        .filter(Boolean)
        .map((voice) => ({ ...voice, rating: r.rating, event })),
    ),
  );
}

export const formatRating = (value) => (value === null ? "–" : value.toFixed(1));
export const formatPercent = (value) => (value === null ? "–" : `${Math.round(value * 100)}%`);
export const isLowRating = (value) => value !== null && value < LOW_RATING;
