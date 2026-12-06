import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Download, LockKeyhole, RotateCw, Share2 } from "lucide-react";
import { Container, CtaLink } from "@/components/ui/paper";
import { Rise, Skeleton, SlidingTabs } from "@/components/dashboard/primitives";
import { Card, EventsChart, EventTypeChart, StatCards, WordCloud } from "@/components/dashboard/overview";
import { Breakdown } from "@/components/dashboard/breakdown";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { AiPanel } from "@/components/dashboard/ai-panel";
import { useAi } from "@/lib/use-ai";
import { EventDetail } from "@/components/dashboard/details";
import { Sheet } from "@/components/dashboard/sheet";
import { PasswordGate } from "@/components/dashboard/password-gate";
import {
  EVENT_TYPES,
  RANGES,
  SOURCES,
  buildEvents,
  buildResponses,
  buildStats,
  commonWords,
  eventsPerChapter,
  eventsPerType,
  filterResponses,
  loadFeedback,
  logout,
  splitResponses,
  toCsv,
} from "@/lib/dashboard";

const VIEWS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "breakdown", label: "Breakdown" },
];

/** Fetches both feedback tables; `retry` refetches. */
function useFeedback() {
  const [state, setState] = useState({ status: "loading", data: null, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadFeedback(controller.signal)
      .then((data) => setState({ status: "ready", data, error: "" }))
      .catch((err) => {
        if (err.name === "AbortError") return;
        setState({ status: err.status === 401 ? "locked" : "error", data: null, error: err.message });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setState({ status: "loading", data: null, error: "" });
    setAttempt((n) => n + 1);
  };
  const lock = async () => {
    await logout().catch(() => {});
    window.dispatchEvent(new Event("sightshare:auth"));
    setState({ status: "locked", data: null, error: "" });
  };
  return { ...state, retry, lock };
}

const headerButton =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] px-4 text-[14px] transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98] sm:min-h-[46px]";

export default function Dashboard() {
  const feedback = useFeedback();
  const [params, setParams] = useSearchParams();

  const pick = (name, valid) => (valid.includes(params.get(name)) ? params.get(name) : "all");
  const view = params.get("view") === "breakdown" ? "breakdown" : "dashboard";
  const eventKey = params.get("event");

  useEffect(() => {
    document.title = "Dashboard · Sightshare";
    return () => {
      document.title = "Sightshare";
    };
  }, []);

  const update = useCallback(
    (changes, { replace = true } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === undefined || value === "all" || value === "dashboard") next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace, preventScrollReset: true },
      );
    },
    [setParams],
  );

  const responses = useMemo(() => (feedback.data ? buildResponses(feedback.data) : []), [feedback.data]);
  const allChapters = useMemo(() => [...new Set(responses.map((r) => r.school))].sort(), [responses]);

  const filters = {
    chapter: pick("chapter", allChapters),
    range: pick("range", RANGES.map((r) => r.id)),
    type: pick("type", EVENT_TYPES),
    source: pick("source", SOURCES.map((s) => s.id)),
  };
  const filterKey = Object.values(filters).join("|");

  const derived = useMemo(() => {
    if (!feedback.data) return null;
    const shown = filterResponses(responses, filters);
    const events = buildEvents(splitResponses(shown));
    // The chapter chart keeps every chapter so you can click between them
    const allChapterEvents = buildEvents(splitResponses(filterResponses(responses, filters, { ignoreChapter: true })));
    return {
      shown,
      events,
      stats: buildStats(shown, events),
      chapters: eventsPerChapter(allChapterEvents),
      types: eventsPerType(buildEvents(splitResponses(filterResponses(responses, { ...filters, type: "all" })))),
    };
    // filterKey stands in for the filters object, which is rebuilt every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedback.data, responses, filterKey]);

  const ai = useAi(derived?.shown ?? []);
  const themes = ai.insights.status === "ready" ? ai.insights.data.themes : null;
  const words = themes
    ? themes.map((t) => ({ text: t.text, weight: t.weight }))
    : commonWords(derived?.shown ?? []).map((w) => ({
        text: w.text,
        weight: w.count,
        title: `Mentioned ${w.count} ${w.count === 1 ? "time" : "times"}`,
      }));

  // The detail sheet: look the event up in all data so a shared link keeps working
  const allEvents = useMemo(() => (feedback.data ? buildEvents(feedback.data) : []), [feedback.data]);
  const selectedEvent = eventKey ? allEvents.find((e) => e.key === eventKey) : null;
  const [lastEvent, setLastEvent] = useState(selectedEvent);
  if (selectedEvent && selectedEvent !== lastEvent) setLastEvent(selectedEvent);
  const sheetEvent = selectedEvent ?? lastEvent;

  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link to share the report:", window.location.href);
    }
  };

  const downloadCsv = () => {
    const blob = new Blob([toCsv(derived.shown)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), {
      href: url,
      download: `sightshare-feedback-${new Date().toISOString().slice(0, 10)}.csv`,
    });
    link.click();
    URL.revokeObjectURL(url);
  };

  const ready = derived && responses.length > 0;

  return (
    <section className="pt-8 pb-6 md:pt-12">
      <Container className="max-w-[1320px]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <Rise>
            <h1 className="heading text-ink">Dashboard</h1>
          </Rise>
          {ready && (
            <Rise delay={40} className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <SlidingTabs
                label="Dashboard view"
                variant="pill"
                value={view}
                onChange={(id) => update({ view: id })}
                options={VIEWS}
              />
              <button
                type="button"
                onClick={downloadCsv}
                className={`${headerButton} border border-ash bg-white text-ink hover:bg-halo`}
              >
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                Download CSV
              </button>
              <button type="button" onClick={share} className={`${headerButton} bg-brand text-ivory hover:bg-brand-deep`}>
                {copied ? (
                  <Check size={16} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span aria-live="polite">{copied ? "Link copied" : "Share Report"}</span>
              </button>
              <button
                type="button"
                onClick={feedback.lock}
                aria-label="Lock dashboard"
                title="Lock dashboard"
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-ash bg-white text-slate transition-[background-color,color,transform] duration-150 hover:bg-halo hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.96] sm:size-[46px]"
              >
                <LockKeyhole size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </Rise>
          )}
        </div>

        <div className="mt-7" aria-live="polite" aria-busy={feedback.status === "loading"}>
          {feedback.status === "loading" && <LoadingState />}
          {feedback.status === "locked" && (
            <PasswordGate
              onUnlock={() => {
                window.dispatchEvent(new Event("sightshare:auth"));
                feedback.retry();
              }}
            />
          )}
          {feedback.status === "error" && <ErrorState message={feedback.error} onRetry={feedback.retry} />}
          {derived && responses.length === 0 && <EmptyState />}
          {ready && (
            <>
              <Rise delay={80}>
                <FilterBar filters={filters} chapters={allChapters} onChange={(changes) => update(changes)} />
              </Rise>

              {view === "dashboard" ? (
                <div className="dash-swap mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5">
                    <Card title="Number of Events">
                      <EventsChart
                        chapters={derived.chapters}
                        selected={filters.chapter}
                        onSelect={(chapter) => update({ chapter })}
                      />
                    </Card>
                    <StatCards stats={derived.stats} />
                    <div className="grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,9fr)]">
                      <Card title="Event Type">
                        <EventTypeChart
                          types={derived.types}
                          selected={filters.type}
                          onSelect={(type) => update({ type })}
                        />
                      </Card>
                      <Card title="What People Think">
                        <WordCloud
                          words={words}
                          source={
                            themes
                              ? "Themes picked out by AI Insights."
                              : "The most common words in written comments. Generate AI Insights for themes."
                          }
                        />
                      </Card>
                    </div>
                  </div>
                  <AiPanel ai={ai} responses={derived.shown} className="lg:min-h-full" />
                </div>
              ) : (
                <div className="dash-swap mt-5">
                  <Breakdown responses={derived.shown} onOpenEvent={(key) => update({ event: key }, { replace: false })} />
                </div>
              )}
            </>
          )}
        </div>
      </Container>

      <Sheet
        open={Boolean(selectedEvent)}
        onClose={() => update({ event: null })}
        eyebrow={sheetEvent?.school}
        title={sheetEvent?.activity}
        contentKey={sheetEvent?.key}
      >
        {sheetEvent && <EventDetail event={sheetEvent} />}
      </Sheet>
    </section>
  );
}

function LoadingState() {
  return (
    <div>
      <span className="sr-only">Loading the dashboard…</span>
      <Skeleton className="h-[64px] w-full rounded-[10px]" />
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="grid gap-5">
          <Skeleton className="h-[260px] w-full rounded-[10px]" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[104px] rounded-[10px]" />
            ))}
          </div>
          <Skeleton className="h-[320px] w-full rounded-[10px]" />
        </div>
        <Skeleton className="h-[600px] w-full rounded-[10px]" />
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-[10px] border border-rule bg-halo/60 px-6 py-10 text-center sm:px-10">
      <h2 className="title text-ink">The dashboard couldn’t load</h2>
      <p className="mx-auto mt-2 max-w-[48ch] text-[15px] text-slate">
        We {message}. If you’re running the site locally, start it with <code className="text-ink">npm run dev</code>,
        which starts the feedback backend too, and try again.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] bg-brand px-5 text-sm text-ivory transition-[background-color,transform] duration-150 hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98]"
      >
        <RotateCw size={15} strokeWidth={1.75} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="lined-paper rounded-[10px] border border-rule px-6 py-14 text-center sm:px-10">
      <h2 className="title text-ink">No feedback yet</h2>
      <p className="mx-auto mt-2 max-w-[46ch] text-[15px] text-slate">
        Once chapter leaders report events and members send reflections, ratings and comments will show up here.
      </p>
      <div className="mt-6 flex justify-center">
        <CtaLink to="/feedback">Open the feedback form</CtaLink>
      </div>
    </div>
  );
}
