import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LockKeyhole, RotateCw } from "lucide-react";
import { Container, CtaLink, Eyebrow } from "@/components/ui/paper";
import { Rise, Skeleton, SlidingTabs } from "@/components/dashboard/primitives";
import { AttentionList, ChaptersView, EventsView, StatStrip, VoicesView } from "@/components/dashboard/views";
import { ChapterDetail, EventDetail } from "@/components/dashboard/details";
import { Sheet } from "@/components/dashboard/sheet";
import { PasswordGate } from "@/components/dashboard/password-gate";
import {
  RANGES,
  buildChapters,
  buildEvents,
  buildTotals,
  buildVoices,
  formatDay,
  loadFeedback,
  logout,
} from "@/lib/dashboard";

const TABS = ["chapters", "events", "voices"];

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

export default function Dashboard() {
  const feedback = useFeedback();
  const [params, setParams] = useSearchParams();

  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "chapters";
  const range = RANGES.some((r) => r.id === params.get("range")) ? params.get("range") : "all";
  const chapterName = params.get("chapter");
  const eventKey = params.get("event");

  useEffect(() => {
    document.title = "Chapter dashboard · Sightshare";
    return () => {
      document.title = "Sightshare";
    };
  }, []);

  const update = useCallback(
    (changes, { replace = false } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === undefined) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace, preventScrollReset: true },
      );
    },
    [setParams],
  );

  const derived = useMemo(() => {
    if (!feedback.data) return null;
    const events = buildEvents(feedback.data, range);
    const chapters = buildChapters(events);
    return {
      events,
      chapters,
      totals: buildTotals(events, chapters),
      voices: buildVoices(events),
      flagged: chapters.filter((c) => c.flags.length).length,
      lastDate: events[0]?.date,
    };
  }, [feedback.data, range]);

  // Look selections up in all-time data so a link keeps working whatever range is picked
  const allEvents = useMemo(() => (feedback.data ? buildEvents(feedback.data) : []), [feedback.data]);
  const selectedEvent = eventKey ? allEvents.find((e) => e.key === eventKey) : null;
  const selectedChapter = useMemo(
    () => (chapterName ? buildChapters(allEvents.filter((e) => e.school === chapterName))[0] : null),
    [allEvents, chapterName],
  );

  const openChapter = (name) => update({ chapter: name, event: null });
  const openEvent = (key) => update({ event: key, chapter: null });
  const openEventFromChapter = (key) => update({ event: key });
  const closeSheet = () => update({ chapter: null, event: null });

  // Remember the last sheet so it can animate out after the URL clears
  const current = selectedEvent
    ? { key: `e:${selectedEvent.key}`, event: selectedEvent, fromChapter: Boolean(selectedChapter) }
    : selectedChapter
      ? { key: `c:${selectedChapter.name}`, chapter: selectedChapter }
      : null;
  const [lastSheet, setLastSheet] = useState(current);
  if (current && (current.key !== lastSheet?.key || current.event !== lastSheet?.event || current.chapter !== lastSheet?.chapter)) {
    setLastSheet(current);
  }
  const shown = current ?? lastSheet;
  const sheet = shown?.event
    ? {
        key: shown.key,
        eyebrow: shown.event.school,
        title: shown.event.activity,
        back: shown.fromChapter,
        body: <EventDetail event={shown.event} />,
      }
    : shown?.chapter
      ? {
          key: shown.key,
          eyebrow: shown.chapter.state ? `Chapter · ${shown.chapter.state}` : "Chapter",
          title: shown.chapter.name,
          back: false,
          body: <ChapterDetail chapter={shown.chapter} onOpenEvent={openEventFromChapter} />,
        }
      : null;

  return (
    <section className="pt-9 pb-4 md:pt-14">
      <Container>
        {/* Header: what this is, the one-line answer, and the date range */}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Rise>
            <Eyebrow className="mb-2.5">Chapter health</Eyebrow>
            <h1 className="heading text-ink">How our chapters are doing</h1>
            <Summary derived={derived} status={feedback.status} />
          </Rise>
          {feedback.status !== "locked" && (
            <Rise delay={40} className="flex shrink-0 items-center gap-2">
              <SlidingTabs
                label="Date range"
                variant="pill"
                value={range}
                onChange={(id) => update({ range: id === "all" ? null : id }, { replace: true })}
                options={RANGES.map((r) => ({ id: r.id, label: r.label }))}
              />
              {feedback.data && (
                <button
                  type="button"
                  onClick={feedback.lock}
                  aria-label="Lock dashboard"
                  title="Lock dashboard"
                  className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-ash text-slate transition-[background-color,color,transform] duration-150 hover:bg-halo hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.96] sm:size-[44px]"
                >
                  <LockKeyhole size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </Rise>
          )}
        </div>

        <div className="mt-8 md:mt-10" aria-live="polite" aria-busy={feedback.status === "loading"}>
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
          {derived && feedback.data.reports.length + feedback.data.reflections.length === 0 && <EmptyState />}
          {derived && feedback.data.reports.length + feedback.data.reflections.length > 0 && (
            <>
              <StatStrip totals={derived.totals} />

              <Rise delay={260} className="mt-6">
                <AttentionList chapters={derived.chapters} onOpenChapter={openChapter} />
              </Rise>

              <Rise delay={320} className="mt-12 md:mt-14">
                <SlidingTabs
                  label="Dashboard sections"
                  value={tab}
                  onChange={(id) => update({ tab: id === "chapters" ? null : id }, { replace: true })}
                  className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0"
                  options={[
                    { id: "chapters", label: "Chapters", count: derived.chapters.length },
                    { id: "events", label: "Events", count: derived.events.length },
                    { id: "voices", label: "Comments", count: derived.voices.length },
                  ].map((o) => ({ ...o, tabId: `tab-${o.id}`, panelId: `panel-${o.id}` }))}
                />
                <div
                  key={`${tab}-${range}`}
                  role="tabpanel"
                  id={`panel-${tab}`}
                  aria-labelledby={`tab-${tab}`}
                  className="dash-swap mt-6"
                >
                  {derived.events.length === 0 ? (
                    <p className="rounded-[10px] border border-dashed border-ash px-5 py-8 text-center text-sm text-slate">
                      Nothing was submitted in the last {RANGES.find((r) => r.id === range).days} days.{" "}
                      <button
                        type="button"
                        onClick={() => update({ range: null }, { replace: true })}
                        className="cursor-pointer text-brand-deep underline underline-offset-4"
                      >
                        Show all time
                      </button>
                    </p>
                  ) : tab === "chapters" ? (
                    <ChaptersView chapters={derived.chapters} onOpenChapter={openChapter} />
                  ) : tab === "events" ? (
                    <EventsView events={derived.events} onOpenEvent={openEvent} />
                  ) : (
                    <VoicesView voices={derived.voices} onOpenEvent={openEvent} />
                  )}
                </div>
              </Rise>
            </>
          )}
        </div>
      </Container>

      <Sheet
        open={Boolean(current)}
        onClose={closeSheet}
        onBack={sheet?.back ? () => update({ event: null }) : undefined}
        eyebrow={sheet?.eyebrow}
        title={sheet?.title}
        contentKey={sheet?.key}
      >
        {sheet?.body}
      </Sheet>
    </section>
  );
}

function Summary({ derived, status }) {
  if (!derived) {
    return (
      <p className="mt-3 max-w-[58ch] text-base text-slate">
        Ratings, reports and reflections from every Sightshare chapter.
      </p>
    );
  }
  const { totals, flagged, lastDate } = derived;
  if (!totals.eventCount) {
    return <p className="mt-3 max-w-[58ch] text-base text-slate">No events in this period yet.</p>;
  }
  return (
    <p className="mt-3 max-w-[60ch] text-base text-slate">
      {totals.rating !== null && (
        <>
          Members rate events <span className="text-ink">{totals.rating.toFixed(1)} out of 5</span>.{" "}
        </>
      )}
      {flagged ? (
        <>
          <span className="text-ink">
            {flagged} {flagged === 1 ? "chapter is" : "chapters are"}
          </span>{" "}
          worth a follow-up.
        </>
      ) : (
        "No chapter needs a follow-up."
      )}{" "}
      {lastDate && <span className="text-smoke">Latest event {formatDay(lastDate)}.</span>}
      {status === "refreshing" && <span className="sr-only"> Refreshing.</span>}
    </p>
  );
}

function LoadingState() {
  return (
    <div>
      <span className="sr-only">Loading chapter data…</span>
      <div className="grid grid-cols-2 overflow-hidden rounded-[10px] border border-rule lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="border-rule px-6 py-6 [&:nth-child(n+2)]:lg:border-l [&:nth-child(2n)]:border-l [&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-4 h-10 w-20" />
            <Skeleton className="mt-4 h-3 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-6 h-[136px] w-full rounded-[10px]" />
      <Skeleton className="mt-14 h-11 w-72" />
      <div className="mt-6 grid gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-[10px]" />
        ))}
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-[10px] border border-rule bg-halo/60 px-6 py-10 text-center sm:px-10">
      <h2 className="title text-ink">The dashboard couldn’t load</h2>
      <p className="mx-auto mt-2 max-w-[48ch] text-[15px] text-slate">
        We {message}. If you’re running the site locally, start the feedback backend (see
        backend/README.md) and try again.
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
        Once chapter leaders report events and members send reflections, ratings and comments will
        show up here.
      </p>
      <div className="mt-6 flex justify-center">
        <CtaLink to="/feedback">Open the feedback form</CtaLink>
      </div>
    </div>
  );
}
