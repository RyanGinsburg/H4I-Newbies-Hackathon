/**
 * Sends a completed feedback form to the Flask backend (backend/src/app.py).
 *
 * - Members  → POST /api/reflections/
 * - Leaders  → POST /api/reports/, then POST /api/reports/<id>/photos/ if
 *              they attached photos
 *
 * `data` is the form's answers keyed by input name (from FormData).
 * Throws an Error with the server's message if anything fails.
 */
export async function submitFeedback(data, photos = []) {
  const { role, school_name, ...answers } = data;
  // "My school isn't listed" sends a typed school name instead of the dropdown
  const body = { ...answers, school: answers.school ?? school_name };

  const leader = role === "leader";
  const saved = await postJson(leader ? "/api/reports/" : "/api/reflections/", body);

  if (leader && photos.length) {
    const form = new FormData();
    photos.forEach((photo) => form.append("photos", photo));
    await send(`/api/reports/${saved.id}/photos/`, { method: "POST", body: form });
  }
  return saved;
}

function postJson(url, body) {
  return send(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const UNREACHABLE = "couldn’t reach the server";

async function send(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error(UNREACHABLE);
  }
  // Flask always answers with JSON; anything else (e.g. the dev proxy's empty
  // 500 when Flask isn't running) means the backend wasn't reached.
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    throw new Error(result?.error || UNREACHABLE);
  }
  return result;
}
