/**
 * Sends a completed feedback form.
 *
 * Frontend only for now: this just logs the answers. Replace the body with
 * the real database / API call when the backend exists. The page awaits it
 * and shows the thank-you message once it resolves.
 */
export async function submitFeedback(data) {
  console.info("Feedback (not yet saved):", data);
}
