import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  buildActivityMix,
  formatDay,
  formatMonth,
  formatPercent,
  formatRating,
  isLowRating,
} from "@/lib/dashboard";
import { CountUp, RatingMeter, Rise, Tag } from "./primitives";

/* ------------------------------------------------------------------ */
/* Stat strip                                                          */
/* ------------------------------------------------------------------ */

export function StatStrip({ totals }) {
  const stats = [
    {
      label: "Member satisfaction",
      value: totals.rating,
      format: (v) => v.toFixed(1),
      suffix: "/ 5",
      note: `from ${totals.reflectionCount} ${totals.reflectionCount === 1 ? "reflection" : "reflections"}`,
      meter: true,
    },
    {
      label: "Events",
      value: totals.eventCount,
      note: `${totals.reportedCount} reported by leaders`,
    },
    {
      label: "Volunteers",
      value: totals.volunteers,
      note: `across ${totals.chapterCount} ${totals.chapterCount === 1 ? "chapter" : "chapters"}`,
    },
    {
      label: "Would volunteer again",
      value: totals.returnRate === null ? null : totals.returnRate * 100,
      format: (v) => `${Math.round(v)}%`,
      note: totals.firstTimers ? `${totals.firstTimers} first-timers this period` : "of members who reflected",
    },
  ];

  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-[10px] border border-rule bg-ivory lg:grid-cols-4">
      {stats.map((stat, i) => (
        <Rise
          key={stat.label}
          delay={60 + i * 50}
          className={cn(
            "border-rule px-5 py-5 sm:px-6 sm:py-6",
            i % 2 === 1 && "border-l",
            i >= 2 && "border-t lg:border-t-0",
            i >= 1 && "lg:border-l",
            i === 0 && "bg-halo/60",
          )}
        >
          <dt className="text-[13px] text-smoke">{stat.label}</dt>
          <dd className="mt-2.5">
            <span className="flex items-baseline gap-1.5">
              <span className={cn("font-serif leading-none text-ink", i === 0 ? "text-[44px] sm:text-[52px]" : "text-[34px] sm:text-[40px]")}>
                <CountUp value={stat.value} format={stat.format} />
              </span>
              {stat.suffix && stat.value !== null && <span className="text-sm text-smoke">{stat.suffix}</span>}
            </span>
            {stat.meter && <RatingMeter value={stat.value} className="mt-3" />}
            <span className="mt-2.5 block text-[13px] text-slate">{stat.note}</span>
          </dd>
        </Rise>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* Needs attention                                                     */
/* ------------------------------------------------------------------ */

export function AttentionList({ chapters, onOpenChapter }) {
  const [expanded, setExpanded] = useState(false);
  const flagged = chapters
    .filter((c) => c.flags.length)
    .sort((a, b) => b.flags.length - a.flags.length || (a.rating ?? 5) - (b.rating ?? 5));

  if (!flagged.length) {
    return (
      <p className="flex items-center gap-2.5 rounded-[10px] border border-rule bg-halo/60 px-5 py-4 text-sm text-slate">
        <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
        Every chapter has reported its events and members are rating them well.
      </p>
    );
  }

  const LIMIT = 3;
  const shown = expanded ? flagged : flagged.slice(0, LIMIT);

  return (
    <section aria-labelledby="attention-title" className="rounded-[10px] border border-rule bg-halo/60">
      <div className="flex items-baseline justify-between gap-4 px-5 pt-4 pb-1 sm:px-6">
        <h2 id="attention-title" className="font-serif text-lg text-ink">
          Worth a follow-up
        </h2>
        <span className="text-[13px] text-smoke">
          {flagged.length} {flagged.length === 1 ? "chapter" : "chapters"}
        </span>
      </div>
      <ul className="px-2 pb-2 sm:px-3">
        {shown.map((chapter, i) => (
          <Rise as="li" key={chapter.name} delay={i * 30}>
            <button
              type="button"
              onClick={() => onOpenChapter(chapter.name)}
              className="group flex w-full cursor-pointer items-center gap-3 rounded-[8px] px-3 py-3 text-left transition-colors hover:bg-ivory focus-visible:outline-2 focus-visible:outline-brand active:scale-[0.995]"
            >
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-destructive" />
              <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
                <span className="block truncate text-[15px] text-ink sm:w-[260px] sm:shrink-0">{chapter.name}</span>
                <span className="mt-0.5 block text-[13px] text-slate sm:mt-0">{chapter.flags.join(" · ")}</span>
              </span>
              <ChevronRight
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-smoke transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
              />
            </button>
          </Rise>
        ))}
      </ul>
      {flagged.length > LIMIT && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="w-full cursor-pointer border-t border-rule px-5 py-3 text-left text-[13px] text-brand-deep transition-colors hover:bg-ivory/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:px-6"
        >
          {expanded ? "Show fewer" : `Show ${flagged.length - LIMIT} more`}
        </button>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Chapters                                                            */
/* ------------------------------------------------------------------ */

const chapterSorts = {
  name: { label: "Chapter", get: (c) => c.name, dir: 1 },
  eventCount: { label: "Events", get: (c) => c.eventCount, dir: -1 },
  volunteers: { label: "Volunteers", get: (c) => c.volunteers, dir: -1 },
  rating: { label: "Rating", get: (c) => c.rating ?? -1, dir: -1 },
  returnRate: { label: "Would return", get: (c) => c.returnRate ?? -1, dir: -1 },
  lastDate: { label: "Last event", get: (c) => c.lastDate, dir: -1 },
};

export function ChaptersView({ chapters, onOpenChapter }) {
  const [sort, setSort] = useState({ key: "lastDate", dir: -1 });

  const sorted = useMemo(() => {
    const { get } = chapterSorts[sort.key];
    return [...chapters].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      const order = typeof x === "string" ? x.localeCompare(y) : x - y;
      return order * sort.dir || a.name.localeCompare(b.name);
    });
  }, [chapters, sort]);

  const toggle = (key) =>
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: chapterSorts[key].dir }));

  const header = (key, className) => {
    const active = sort.key === key;
    const Arrow = sort.dir === 1 ? ArrowUp : ArrowDown;
    return (
      <th
        scope="col"
        aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
        className={cn("px-4 py-0 font-normal first:pl-5", className)}
      >
        <button
          type="button"
          onClick={() => toggle(key)}
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-1 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-brand",
            active ? "text-ink" : "text-smoke hover:text-ink",
          )}
        >
          {chapterSorts[key].label}
          <Arrow
            size={12}
            strokeWidth={2}
            aria-hidden="true"
            className={cn("transition-opacity", active ? "opacity-100" : "opacity-0")}
          />
        </button>
      </th>
    );
  };

  return (
    <>
      {/* Desktop: sortable table */}
      <div className="hidden overflow-hidden rounded-[10px] border border-rule md:block">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-rule bg-halo/60">
            <tr>
              {header("name")}
              {header("eventCount", "text-right")}
              {header("volunteers", "text-right")}
              {header("rating")}
              {header("returnRate", "text-right")}
              {header("lastDate", "text-right pr-5")}
              <th aria-hidden="true" className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {sorted.map((c) => (
              <tr
                key={c.name}
                onClick={() => onOpenChapter(c.name)}
                className="group cursor-pointer transition-colors hover:bg-halo/70"
              >
                <td className="py-3.5 pr-4 pl-5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenChapter(c.name);
                    }}
                    className="cursor-pointer text-left text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    {c.name}
                  </button>
                  {c.flags.length > 0 && (
                    <span className="mt-1 flex items-center gap-1.5 text-xs text-destructive">
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-destructive" />
                      {c.flags[0]}
                      {c.flags.length > 1 && ` +${c.flags.length - 1}`}
                    </span>
                  )}
                </td>
                <td className="px-4 text-right text-[15px] text-ink tabular-nums">{c.eventCount}</td>
                <td className="px-4 text-right text-[15px] text-ink tabular-nums">{c.volunteers || "–"}</td>
                <td className="px-4">
                  <span className="flex items-center gap-2.5">
                    <span className={cn("w-7 text-[15px] tabular-nums", isLowRating(c.rating) ? "text-destructive" : "text-ink")}>
                      {formatRating(c.rating)}
                    </span>
                    <RatingMeter value={c.rating} size="sm" />
                  </span>
                </td>
                <td className="px-4 text-right text-[15px] text-ink tabular-nums">{formatPercent(c.returnRate)}</td>
                <td className="px-4 pr-5 text-right text-sm text-smoke tabular-nums">{formatDay(c.lastDate)}</td>
                <td className="pr-4">
                  <ChevronRight
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="text-ash transition-[transform,color] duration-150 group-hover:translate-x-0.5 motion-reduce:transition-colors motion-reduce:group-hover:translate-x-0 group-hover:text-ink"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone: cards */}
      <ul className="grid gap-2.5 md:hidden">
        {sorted.map((c) => (
          <li key={c.name}>
            <button
              type="button"
              onClick={() => onOpenChapter(c.name)}
              className="block w-full cursor-pointer rounded-[10px] border border-rule bg-ivory p-4 text-left transition-[background-color,transform] duration-150 hover:bg-halo/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98]"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-[15px] leading-snug text-ink">{c.name}</span>
                <span className={cn("font-serif text-[22px] leading-none tabular-nums", isLowRating(c.rating) ? "text-destructive" : "text-ink")}>
                  {formatRating(c.rating)}
                </span>
              </span>
              <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-slate">
                <RatingMeter value={c.rating} size="sm" />
                <span>
                  {c.eventCount} {c.eventCount === 1 ? "event" : "events"}
                </span>
                {c.volunteers > 0 && <span>{c.volunteers} volunteers</span>}
                <span className="text-smoke">Last {formatDay(c.lastDate)}</span>
              </span>
              {c.flags.length > 0 && (
                <span className="mt-3 flex flex-wrap gap-1.5">
                  {c.flags.map((f) => (
                    <Tag key={f} tone="attention">
                      {f}
                    </Tag>
                  ))}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export function EventsView({ events, onOpenEvent }) {
  const [onlyUnreported, setOnlyUnreported] = useState(false);
  const mix = useMemo(() => buildActivityMix(events), [events]);
  const unreported = events.filter((e) => !e.reported).length;
  const list = onlyUnreported ? events.filter((e) => !e.reported) : events;

  const months = [];
  for (const event of list) {
    const month = event.date.slice(0, 7);
    if (months.at(-1)?.month !== month) months.push({ month, events: [] });
    months.at(-1).events.push(event);
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
      <div>
        {unreported > 0 && (
          <label className="mb-6 inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-slate select-none">
            <input
              type="checkbox"
              checked={onlyUnreported}
              onChange={(e) => setOnlyUnreported(e.target.checked)}
              className="size-4 cursor-pointer accent-brand"
            />
            Only events without a leader report
            <span className="text-smoke tabular-nums">({unreported})</span>
          </label>
        )}

        {months.map(({ month, events: monthEvents }) => (
          <section key={month} className="mb-8 last:mb-0">
            <h3 className="mb-3 text-[13px] text-smoke">{formatMonth(`${month}-01`)}</h3>
            <ul className="divide-y divide-rule overflow-hidden rounded-[10px] border border-rule">
              {monthEvents.map((event) => (
                <li key={event.key}>
                  <button
                    type="button"
                    onClick={() => onOpenEvent(event.key)}
                    className="group flex w-full cursor-pointer items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-halo/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand active:bg-halo sm:px-5"
                  >
                    <span className="w-[52px] shrink-0 font-serif text-[17px] leading-tight whitespace-nowrap text-ink tabular-nums">
                      {formatDay(event.date)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-ink">{event.activity}</span>
                      <span className="mt-0.5 block truncate text-[13px] text-smoke">{event.school}</span>
                    </span>
                    <span className="hidden w-[92px] shrink-0 flex-col items-end gap-1 sm:flex">
                      <RatingMeter value={event.rating} size="sm" />
                      <span className="text-xs text-smoke">
                        {event.reflections.length === 0
                          ? "Leader’s rating"
                          : `${event.reflections.length} ${event.reflections.length === 1 ? "reflection" : "reflections"}`}
                      </span>
                    </span>
                    {!event.reported && (
                      <Tag tone="attention" className="hidden shrink-0 xl:inline-flex">
                        No report
                      </Tag>
                    )}
                    {!event.reported && (
                      <span aria-label="No leader report" className="size-1.5 shrink-0 rounded-full bg-destructive xl:hidden" />
                    )}
                    <ChevronRight
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="shrink-0 text-ash transition-[transform,color] duration-150 group-hover:translate-x-0.5 motion-reduce:transition-colors motion-reduce:group-hover:translate-x-0 group-hover:text-ink"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <aside aria-labelledby="mix-title" className="lg:sticky lg:top-[92px] lg:self-start">
        <h3 id="mix-title" className="font-serif text-lg text-ink">
          Activity mix
        </h3>
        <p className="mt-1 text-[13px] text-smoke">Events by type, with the average member rating</p>
        <ul className="mt-4 grid gap-3.5">
          {mix.map((row) => (
            <li key={row.activity}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="truncate text-ink">{row.activity}</span>
                <span className="shrink-0 text-smoke tabular-nums">
                  {row.count} · <span className={isLowRating(row.rating) ? "text-destructive" : "text-slate"}>{formatRating(row.rating)}</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-rule" aria-hidden="true">
                <span
                  className="dash-grow block h-full origin-left rounded-full bg-brand"
                  style={{ width: `${(row.count / mix[0].count) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Voices                                                              */
/* ------------------------------------------------------------------ */

const voiceFilters = [
  { id: "all", label: "All" },
  { id: "low", label: "Rated 3 or lower" },
  { id: "stuck", label: "What stuck" },
];

export function VoicesView({ voices, onOpenEvent }) {
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(8);

  const list = voices.filter((v) =>
    filter === "low" ? v.rating <= 3 : filter === "stuck" ? v.kind === "What stuck" : true,
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter comments">
        {voiceFilters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              setLimit(8);
            }}
            className={cn(
              "min-h-11 cursor-pointer rounded-full border px-3.5 sm:min-h-9 text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.97]",
              filter === f.id ? "border-brand bg-[#f3f7fc] text-brand-deep" : "border-ash text-slate hover:border-brand hover:text-ink",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-smoke">No comments match this filter yet.</p>
      ) : (
        <ul className="columns-1 gap-4 md:columns-2">
          {list.slice(0, limit).map((voice) => (
            <li key={voice.id} className="mb-4 break-inside-avoid">
              <figure className="rounded-[10px] border border-rule bg-ivory p-5">
                <blockquote className="font-serif text-[17px] leading-snug text-ink">“{voice.text}”</blockquote>
                <figcaption className="mt-4 flex items-center justify-between gap-3 border-t border-rule pt-3 text-[13px]">
                  <button
                    type="button"
                    onClick={() => onOpenEvent(voice.event.key)}
                    className="min-w-0 cursor-pointer truncate text-left text-slate underline-offset-4 hover:text-ink hover:underline hover:decoration-brand focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    {voice.event.school} · {formatDay(voice.event.date)}
                  </button>
                  <span className="flex shrink-0 items-center gap-2 text-smoke">
                    <span className="hidden sm:inline">{voice.kind}</span>
                    <span className={cn("tabular-nums", voice.rating <= 3 ? "text-destructive" : "text-ink")}>
                      {voice.rating}/5
                    </span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      )}

      {list.length > limit && (
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + 8)}
            className="min-h-11 cursor-pointer rounded-[10px] border border-ash px-5 text-sm text-ink transition-colors hover:bg-halo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98]"
          >
            Show more ({list.length - limit} left)
          </button>
        </div>
      )}
    </div>
  );
}
