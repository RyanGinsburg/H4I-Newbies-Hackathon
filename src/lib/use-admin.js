import { useEffect, useState } from "react";

/**
 * Whether this browser is logged in to the dashboard. Asks the backend once,
 * and again whenever the dashboard logs in or locks (it fires
 * "sightshare:auth"). Treated as logged out if the backend can't be reached.
 */
export function useAdmin() {
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    const check = () =>
      fetch("/api/auth/", { credentials: "same-origin" })
        .then((r) => (r.ok ? r.json() : { admin: false }))
        .then((body) => active && setAdmin(Boolean(body.admin)))
        .catch(() => active && setAdmin(false));
    check();
    window.addEventListener("sightshare:auth", check);
    return () => {
      active = false;
      window.removeEventListener("sightshare:auth", check);
    };
  }, []);

  return admin;
}
