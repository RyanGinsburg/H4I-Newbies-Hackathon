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
  { id: "365", label: "Last 12 months", days: 365 },
  { id: "90", label: "Last 90 days", days: 90 },
  { id: "30", label: "Last 30 days", days: 30 },
];

export function inRange(dateValue, rangeId) {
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

export const formatRating = (value) => (value === null ? "–" : value.toFixed(1));
export const formatPercent = (value) => (value === null ? "–" : `${Math.round(value * 100)}%`);
export const isLowRating = (value) => value !== null && value < LOW_RATING;

/* ------------------------------------------------------------------ */
/* Dashboard filters, responses and charts                             */
/* ------------------------------------------------------------------ */

/** The event types on the feedback form, in the form's order. */
export const EVENT_TYPES = [
  "Voice-letter drive",
  "Glasses collection drive",
  "Eye health campaign or class",
  "Story interview",
  "Fundraiser",
  "Eye camp or screening",
  "Direct volunteering",
  "Other",
];

export const SOURCES = [
  { id: "all", label: "All" },
  { id: "leader", label: "Leader" },
  { id: "volunteer", label: "Volunteer" },
];

/**
 * Every report and reflection as one list of "responses", numbered R-001,
 * R-002, … in the order they were submitted, newest first.
 */
export function buildResponses({ reports, reflections }) {
  const all = [
    ...reports.map((row) => ({ kind: "report", row })),
    ...reflections.map((row) => ({ kind: "reflection", row })),
  ].sort(
    (a, b) =>
      String(a.row.submitted_at).localeCompare(String(b.row.submitted_at)) ||
      a.kind.localeCompare(b.kind) ||
      a.row.id - b.row.id,
  );
  return all
    .map(({ kind, row }, i) => ({
      id: `R-${String(i + 1).padStart(3, "0")}`,
      order: i,
      kind,
      row,
      date: row.event_date,
      school: row.school,
      type: row.activity,
      activity: activityLabel(row),
      rating: row.rating,
      eventKey: eventKey(row),
    }))
    .reverse();
}

/** Applies the filter bar to the responses. */
export function filterResponses(responses, filters, { ignoreChapter = false } = {}) {
  return responses.filter(
    (r) =>
      inRange(r.date, filters.range) &&
      (filters.type === "all" || r.type === filters.type) &&
      (filters.source === "all" || r.kind === (filters.source === "leader" ? "report" : "reflection")) &&
      (ignoreChapter || filters.chapter === "all" || r.school === filters.chapter),
  );
}

/** Splits responses back into the two tables buildEvents expects. */
export const splitResponses = (responses) => ({
  reports: responses.filter((r) => r.kind === "report").map((r) => r.row),
  reflections: responses.filter((r) => r.kind === "reflection").map((r) => r.row),
});

/** Number of events per chapter, alphabetical. */
export function eventsPerChapter(events) {
  const counts = new Map();
  for (const event of events) counts.set(event.school, (counts.get(event.school) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Number of events of each type on the form ("Other" groups typed-in types). */
export function eventsPerType(events) {
  return EVENT_TYPES.map((type) => ({
    type,
    count: events.filter((e) => (e.report ?? e.reflections[0]).activity === type).length,
  }));
}

/** Dollar amounts written in a report's totals, e.g. "$340 raised" → 340. */
export function moneyIn(text) {
  if (!text) return 0;
  return [...String(text).matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)/g)].reduce(
    (sum, m) => sum + Number(m[1].replace(/,/g, "")),
    0,
  );
}

const PREPARED_SCORE = {
  "Strongly disagree": 1,
  Disagree: 2,
  Neutral: 3,
  Agree: 4,
  "Strongly agree": 5,
};

/** Numbers for the four stat cards. */
export function buildStats(responses, events) {
  const { reports, reflections } = splitResponses(responses);
  return {
    eventCount: events.length,
    money: reports.reduce((sum, r) => sum + moneyIn(r.other_totals), 0),
    reportCount: reports.length,
    rating: average(responses.map((r) => r.rating)),
    ratingCount: responses.length,
    prepared: average(reflections.map((r) => PREPARED_SCORE[r.prepared]).filter(Boolean)),
    preparedCount: reflections.length,
  };
}

/**
 * Leader totals are one free-text answer, like "$340 raised, 45 bracelets
 * sold". The first part is the event's own total; the rest are other counts.
 */
export function splitTotals(text) {
  if (!text) return { main: null, other: null };
  const [main, ...rest] = String(text).split(",");
  return { main: main.trim(), other: rest.join(",").trim() || null };
}

const STOP_WORDS = new Set(
  `a about after again all also am an and any are as at be because been before being but by can could
  did do does doing during each even ever every for from get got had has have having he her here him his how
  i if in into is it its just know let like lot made make many maybe me more most much my need next no
  not now of off on once one only or other our out over people really so some still such than that the their
  them then there these they thing things this those through time to too up us very was way we well went were
  what when where which while who will with would you your next i'd i'm it's we'd that's didn't wasn't
  event events first`.split(/\s+/),
);

/** The most common words in members' and leaders' comments, for the word cloud. */
export function commonWords(responses, limit = 14) {
  const counts = new Map();
  for (const { row } of responses) {
    const text = [row.went_well, row.learned, row.anything_else].filter(Boolean).join(" ");
    for (const raw of text.toLowerCase().match(/[a-z][a-z'’-]+/g) ?? []) {
      const word = raw.replace(/’/g, "'").replace(/^'+|'+$/g, "");
      if (word.length < 4 || STOP_WORDS.has(word)) continue;
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([text, count]) => ({ text: text[0].toUpperCase() + text.slice(1), count }));
}

/* ------------------------------------------------------------------ */
/* CSV export                                                          */
/* ------------------------------------------------------------------ */

const CSV_COLUMNS = [
  ["ID", (r) => r.id],
  ["Response source", (r) => (r.kind === "report" ? "Chapter leader report" : "Individual reflection")],
  ["Event date", (r) => r.date],
  ["Chapter", (r) => r.school],
  ["State", (r) => r.row.school_state],
  ["Event type", (r) => r.activity],
  ["Rating", (r) => r.rating],
  ["What went well / what could improve", (r) => r.row.went_well],
  ["Would do it again", (r) => r.row.again],
  ["Duration", (r) => r.row.duration],
  ["First activity", (r) => r.row.first_activity],
  ["Felt prepared", (r) => r.row.prepared],
  ["What they learned", (r) => r.row.learned],
  ["Anything else", (r) => r.row.anything_else],
  ["Partner organization", (r) => r.row.partner],
  ["Volunteers", (r) => r.row.volunteers],
  ["Totals", (r) => r.row.other_totals],
  ["Submitted", (r) => r.row.submitted_at],
];

const csvCell = (value) => {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Stop spreadsheet apps from running a comment that starts like a formula
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCsv(responses) {
  return [
    CSV_COLUMNS.map(([name]) => csvCell(name)).join(","),
    ...responses.map((r) => CSV_COLUMNS.map(([, get]) => csvCell(get(r))).join(",")),
  ].join("\r\n");
}

/* ------------------------------------------------------------------ */
/* AI Insights (backend/src/ai.py)                                     */
/* ------------------------------------------------------------------ */

const ids = (responses) => {
  const { reports, reflections } = splitResponses(responses);
  return { report_ids: reports.map((r) => r.id), reflection_ids: reflections.map((r) => r.id) };
};

export const getAiKey = () => request("/api/ai/key/");
export const saveAiKey = (key) => request("/api/ai/key/", { body: { key } });
export const getInsights = (responses) => request("/api/ai/insights/", { body: ids(responses) });
export const askAi = (responses, question, history) =>
  request("/api/ai/ask/", { body: { ...ids(responses), question, history } });
