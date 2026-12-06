import { useEffect, useState } from "react";
import { getAiKey, getInsights } from "@/lib/dashboard";

/**
 * AI state for the dashboard. Insights are made on request (each one is a
 * paid API call) and kept per set of filtered responses, so switching back
 * to earlier filters shows them again without another call.
 */
export function useAi(responses) {
  const signature = responses.map((r) => r.id).join(",");
  const [key, setKey] = useState({ status: "loading" });
  const [cache, setCache] = useState({}); // signature -> { status, data, error }

  useEffect(() => {
    getAiKey()
      .then((k) => setKey({ status: "ready", ...k }))
      .catch(() => setKey({ status: "ready", configured: false }));
  }, []);

  const generate = async () => {
    const sig = signature;
    setCache((c) => ({ ...c, [sig]: { status: "loading" } }));
    try {
      const data = await getInsights(responses);
      setCache((c) => ({ ...c, [sig]: { status: "ready", data } }));
    } catch (err) {
      setCache((c) => ({ ...c, [sig]: { status: "error", error: err.message } }));
    }
  };

  return {
    key,
    setKey: (k) => setKey({ status: "ready", ...k }),
    insights: cache[signature] ?? { status: "idle" },
    hasOlder: Object.keys(cache).some((sig) => sig !== signature),
    generate,
  };
}
