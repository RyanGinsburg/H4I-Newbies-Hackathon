import { useState } from "react";
import { ChevronDown, ChevronRight, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatDay,
  formatLongDay,
  formatPercent,
  formatRating,
  isLowRating,
  photoUrl,
} from "@/lib/dashboard";
import { RatingMeter, Tag } from "./primitives";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function Facts({ items }) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-[10px] border border-rule sm:grid-cols-4">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={cn(
            "border-rule px-4 py-3.5",
            i % 2 === 1 && "border-l",
            i >= 2 && "border-t sm:border-t-0",
            i >= 1 && "sm:border-l",
          )}
        >
          <dt className="text-xs text-smoke">{item.label}</dt>
          <dd
            className={cn(
              "mt-1 font-serif text-[22px] leading-none tabular-nums",
              item.low ? "text-destructive" : "text-ink",
            )}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Block({ title, aside, children, className }) {
  return (
    <section className={cn("mt-9", className)}>
      <div className="mb-3.5 flex items-baseline justify-between gap-4">
        <h3 className="font-serif text-lg text-ink">{title}</h3>
        {aside && <span className="text-[13px] text-smoke">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Quote({ children }) {
  return (
    <p className="border-l-[1.5px] border-brand-light pl-4 text-[15px] leading-relaxed text-slate">
      {children}
    </p>
  );
}

/** Horizontal stacked bar for a set of answer counts. */
function Distribution({ label, rows }) {
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  if (!total) return null;
  return (
    <div>
      <div className="mb-2 text-[13px] text-slate">{label}</div>
      <div className="flex h-2 overflow-hidden rounded-full bg-rule" aria-hidden="true">
        {rows
          .filter((r) => r.count)
          .map((r) => (
            <span
              key={r.label}
              className="dash-grow h-full origin-left border-r border-ivory last:border-r-0"
              style={{ width: `${(r.count / total) * 100}%`, background: r.color }}
            />
          ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-smoke">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: r.color }} />
            {r.label} <span className="text-ink tabular-nums">{r.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const count = (rows, field, value) => rows.filter((r) => r[field] === value).length;

/* ------------------------------------------------------------------ */
/* Event (one session)                                                 */
/* ------------------------------------------------------------------ */

export function EventDetail({ event }) {
  const { report, reflections } = event;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-smoke">
        <span>{formatLongDay(event.date)}</span>
        {!event.reported && <Tag tone="attention">No leader report yet</Tag>}
      </div>

      <div className="mt-5">
        <Facts
          items={[
            { label: "Member rating", value: formatRating(event.memberRating), low: isLowRating(event.memberRating) },
            { label: "Leader rating", value: report ? `${report.rating}.0` : "–" },
            { label: "Volunteers", value: report ? report.volunteers : "–" },
            { label: "Reflections", value: reflections.length },
          ]}
        />
      </div>

      {report ? (
        <Block title="Leader’s report" aside={report.again === "Yes" ? "Would run again" : `Run again: ${report.again}`}>
          <Quote>{report.went_well}</Quote>
          {(report.partner || report.other_totals) && (
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              {report.partner && (
                <div>
                  <dt className="text-xs text-smoke">Partner</dt>
                  <dd className="mt-0.5 text-ink">{report.partner}</dd>
                </div>
              )}
              {report.other_totals && (
                <div>
                  <dt className="text-xs text-smoke">Also counted</dt>
                  <dd className="mt-0.5 text-ink">{report.other_totals}</dd>
                </div>
              )}
            </dl>
          )}
          {report.photos?.length > 0 && <Photos photos={report.photos} alt={`${event.activity} at ${event.school}`} />}
        </Block>
      ) : (
        <Block title="Leader’s report">
          <p className="rounded-[10px] border border-dashed border-ash bg-halo/60 px-4 py-3.5 text-sm text-slate">
            Members reflected on this event, but the chapter leader hasn’t sent a report. Volunteer
            numbers and photos will show here once they do.
          </p>
        </Block>
      )}

      {reflections.length > 0 && (
        <Block
          title="What members said"
          aside={`${reflections.length} anonymous ${reflections.length === 1 ? "reflection" : "reflections"}`}
        >
          <div className="grid gap-5 rounded-[10px] border border-rule p-4 sm:p-5">
            <Distribution
              label="Would volunteer again"
              rows={[
                { label: "Yes", count: count(reflections, "again", "Yes"), color: "var(--color-brand)" },
                { label: "Maybe", count: count(reflections, "again", "Maybe"), color: "var(--color-brand-light)" },
                { label: "No", count: count(reflections, "again", "No"), color: "var(--color-ash)" },
              ]}
            />
            <Distribution
              label="Felt prepared"
              rows={[
                {
                  label: "Agree",
                  count: count(reflections, "prepared", "Agree") + count(reflections, "prepared", "Strongly agree"),
                  color: "var(--color-brand)",
                },
                { label: "Neutral", count: count(reflections, "prepared", "Neutral"), color: "var(--color-brand-light)" },
                {
                  label: "Disagree",
                  count: count(reflections, "prepared", "Disagree") + count(reflections, "prepared", "Strongly disagree"),
                  color: "var(--color-ash)",
                },
              ]}
            />
            {event.firstTimers > 0 && (
              <p className="flex items-center gap-2 text-[13px] text-slate">
                <Users size={14} strokeWidth={1.75} className="text-brand" aria-hidden="true" />
                {event.firstTimers} of {reflections.length} were at their first Sightshare activity
              </p>
            )}
          </div>
          <ul className="mt-4 divide-y divide-rule rounded-[10px] border border-rule">
            {reflections.map((r, i) => (
              <Reflection key={r.id} reflection={r} index={i + 1} />
            ))}
          </ul>
        </Block>
      )}
    </div>
  );
}

function Photos({ photos, alt }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((photo, i) => (
        <a
          key={photo.id}
          href={photoUrl(photo)}
          target="_blank"
          rel="noopener noreferrer"
          className="group block overflow-hidden rounded-[10px] border border-rule bg-halo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <img
            src={photoUrl(photo)}
            alt={`${alt}, photo ${i + 1}`}
            loading="lazy"
            className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        </a>
      ))}
    </div>
  );
}

/** One member's answers, collapsed to their rating and first line. */
function Reflection({ reflection: r, index }) {
  const [open, setOpen] = useState(false);
  const id = `reflection-${r.id}`;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-halo/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
      >
        <span className="mt-0.5 w-6 shrink-0 font-serif text-[17px] leading-none text-ink tabular-nums">
          {r.rating}
          <span className="sr-only"> out of 5</span>
        </span>
        <span className={cn("min-w-0 flex-1 text-sm text-slate", !open && "line-clamp-1")}>
          <span className="sr-only">Member {index}: </span>
          {r.went_well}
        </span>
        <ChevronDown
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className={cn("mt-0.5 shrink-0 text-smoke transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden" inert={!open}>
          <dl className="grid gap-3 px-4 pb-4 pl-[52px] text-sm">
            <div className="flex flex-wrap gap-1.5">
              <Tag>{r.duration}</Tag>
              <Tag>Prepared: {r.prepared}</Tag>
              <Tag>Again: {r.again}</Tag>
              {r.first_activity === "Yes" && <Tag tone="brand">First activity</Tag>}
            </div>
            {r.learned && (
              <div>
                <dt className="text-xs text-smoke">What stuck with them</dt>
                <dd className="mt-0.5 text-slate">{r.learned}</dd>
              </div>
            )}
            {r.anything_else && (
              <div>
                <dt className="text-xs text-smoke">Anything else</dt>
                <dd className="mt-0.5 text-slate">{r.anything_else}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Chapter                                                             */
/* ------------------------------------------------------------------ */

export function ChapterDetail({ chapter, onOpenEvent }) {
  return (
    <div>
      {chapter.flags.length > 0 && (
        <ul className="mb-5 flex flex-wrap gap-1.5">
          {chapter.flags.map((flag) => (
            <li key={flag}>
              <Tag tone="attention">{flag}</Tag>
            </li>
          ))}
        </ul>
      )}
      <Facts
        items={[
          { label: "Member rating", value: formatRating(chapter.rating), low: isLowRating(chapter.rating) },
          { label: "Events", value: chapter.eventCount },
          { label: "Volunteers", value: chapter.volunteers },
          { label: "Would return", value: formatPercent(chapter.returnRate) },
        ]}
      />

      <Block title="Events" aside={`Newest first`}>
        <ul className="divide-y divide-rule overflow-hidden rounded-[10px] border border-rule">
          {chapter.events.map((event) => (
            <li key={event.key}>
              <button
                type="button"
                onClick={() => onOpenEvent(event.key)}
                className="group flex w-full cursor-pointer items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-halo/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand active:bg-halo"
              >
                <span className="w-12 shrink-0 text-[13px] text-smoke tabular-nums">{formatDay(event.date)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-ink">{event.activity}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-smoke">
                    <RatingMeter value={event.rating} size="sm" />
                    <span>
                      {event.reflections.length} {event.reflections.length === 1 ? "reflection" : "reflections"}
                    </span>
                    {!event.reported && <span className="text-destructive">No report</span>}
                  </span>
                </span>
                <ChevronRight
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="shrink-0 text-smoke transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                />
              </button>
            </li>
          ))}
        </ul>
      </Block>
    </div>
  );
}
