import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountUp, Rise } from "./primitives";

/** White card with a hairline border, used for every dashboard panel. */
export function Card({ title, aside, className, children, ...props }) {
  return (
    <section className={cn("rounded-[10px] border border-rule bg-white", className)} {...props}>
      {(title || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-6">
          {title && <h2 className="font-serif text-[21px] leading-tight text-ink">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

const plural = (n, word) => `${n} ${n === 1 ? word : `${word}s`}`;

/* ------------------------------------------------------------------ */
/* Number of events per chapter                                        */
/* ------------------------------------------------------------------ */

const PLOT_HEIGHT = 140;

/** One bar with a hover/focus tooltip. Clicking it filters to that chapter. */
function Bar({ label, value, max, tone, pressed, onClick, tooltip }) {
  const height = Math.max(4, (value / max) * PLOT_HEIGHT);
  const Element = onClick ? "button" : "div";
  return (
    <Element
      {...(onClick && { type: "button", onClick, "aria-pressed": pressed })}
      aria-label={tooltip}
      className={cn(
        "group relative flex w-[76px] shrink-0 flex-col items-center outline-none",
        onClick && "cursor-pointer",
      )}
    >
      <span className="relative flex w-full items-end justify-center" style={{ height: PLOT_HEIGHT }}>
        <span
          role="tooltip"
          className="pointer-events-none absolute z-10 rounded-[6px] bg-ink px-2 py-1 text-[11px] whitespace-nowrap text-ivory opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{ bottom: height + 6 }}
        >
          {tooltip}
        </span>
        <span
          className={cn(
            "dash-rise block w-[64px] rounded-t-[4px] transition-[background-color,box-shadow] duration-150",
            tone === "dark" ? "bg-brand" : pressed ? "bg-brand" : "bg-[#a9b6cb] group-hover:bg-[#8fa0ba]",
            "group-focus-visible:shadow-[0_0_0_2px_var(--color-white),0_0_0_4px_var(--color-brand)]",
          )}
          style={{ height }}
        />
      </span>
      <span className="h-[2px] w-full bg-ink" aria-hidden="true" />
      <span
        className={cn(
          "mt-2 line-clamp-2 px-1 text-center font-serif text-[12px] leading-tight italic",
          pressed ? "text-ink" : "text-slate",
        )}
      >
        {label}
      </span>
    </Element>
  );
}

export function EventsChart({ chapters, selected, onSelect }) {
  if (!chapters.length) {
    return <p className="px-6 py-12 text-center text-sm text-smoke">No events match these filters.</p>;
  }
  const counts = chapters.map((c) => c.count);
  const max = Math.max(...counts);
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  const summary = [
    { label: "Highest", value: max },
    { label: "Avg", value: avg },
    { label: "Lowest", value: Math.min(...counts) },
  ];
  const format = (v) => (Number.isInteger(v) ? v : v.toFixed(1));

  return (
    <div className="flex gap-4 px-5 pt-5 pb-5 sm:px-6">
      <figure className="shrink-0 rounded-[10px] border border-brand px-3 pt-3 pb-2">
        <figcaption className="sr-only">Events per chapter: highest, average and lowest</figcaption>
        <div className="flex">
          {summary.map((s) => (
            <Bar
              key={s.label}
              label={s.label}
              value={s.value}
              max={max}
              tone="dark"
              tooltip={`${s.label}: ${format(s.value)} ${s.value === 1 ? "event" : "events"}`}
            />
          ))}
        </div>
      </figure>
      <div className="min-w-0 flex-1 overflow-x-auto pt-3 pb-3 [scrollbar-color:var(--color-ash)_transparent] [scrollbar-width:thin]">
        <div className="flex w-max">
          {chapters.map((c) => (
            <Bar
              key={c.name}
              label={c.name.replace(/ (High School|University)$/, "")}
              value={c.count}
              max={max}
              pressed={selected === c.name}
              onClick={() => onSelect(selected === c.name ? "all" : c.name)}
              tooltip={`${c.name}: ${plural(c.count, "event")}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stat cards                                                          */
/* ------------------------------------------------------------------ */

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function StatCards({ stats }) {
  const cards = [
    { label: "Number of Events", value: stats.eventCount, note: "matching these filters" },
    {
      label: "Total Money Raised",
      value: stats.money,
      format: (v) => money.format(v),
      note: `from ${plural(stats.reportCount, "leader report")}`,
    },
    {
      label: "Avg. Event Rating",
      value: stats.rating,
      star: true,
      note: `from ${plural(stats.ratingCount, "response")}`,
    },
    {
      label: "Avg. Prepared Rating",
      value: stats.prepared,
      star: true,
      note: `from ${plural(stats.preparedCount, "reflection")}`,
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {cards.map((card, i) => (
        <Rise key={card.label} delay={60 + i * 50} className="rounded-[10px] border border-rule bg-white px-5 py-4">
          <dt className="font-serif text-[18px] leading-tight text-ink sm:text-[19px]">{card.label}</dt>
          <dd className="mt-2">
            <span className="flex items-center gap-2 font-serif text-[30px] leading-none text-ink sm:text-[34px]">
              {card.star && card.value !== null && (
                <Star size={30} strokeWidth={0} className="fill-brand" aria-hidden="true" />
              )}
              {card.star ? (
                card.value === null ? (
                  "–"
                ) : (
                  <span>
                    <CountUp value={card.value} format={(v) => v.toFixed(1)} />
                    <span>/5.0</span>
                  </span>
                )
              ) : (
                <CountUp value={card.value} format={card.format} />
              )}
            </span>
            <span className="mt-2 block text-xs text-smoke">{card.note}</span>
          </dd>
        </Rise>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* Event types                                                         */
/* ------------------------------------------------------------------ */

const shortType = (type) => type.replace(" or ", "/");

export function EventTypeChart({ types, selected, onSelect }) {
  const max = Math.max(1, ...types.map((t) => t.count));
  return (
    <ul className="grid gap-[9px] px-5 pt-5 pb-6 sm:px-6">
      {types.map((t) => {
        const pressed = selected === t.type;
        return (
          <li key={t.type}>
            <button
              type="button"
              onClick={() => onSelect(pressed ? "all" : t.type)}
              aria-pressed={pressed}
              title={`${t.type}: ${plural(t.count, "event")}`}
              className="group grid w-full cursor-pointer grid-cols-[minmax(0,9.5rem)_1fr] items-center gap-2 rounded-[4px] text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span
                className={cn(
                  "truncate text-right font-serif text-[12.5px] italic",
                  pressed ? "text-ink" : "text-slate group-hover:text-ink",
                )}
              >
                {shortType(t.type)}
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "dash-grow block h-[15px] origin-left rounded-r-[4px] transition-colors duration-150",
                    pressed ? "bg-panel" : "bg-brand group-hover:bg-brand-deep",
                    t.count === 0 && "bg-rule",
                  )}
                  style={{ width: t.count ? `${(t.count / max) * 88}%` : 2 }}
                />
                <span className="text-[11px] text-smoke tabular-nums">({t.count})</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* What people think: word cloud                                       */
/* ------------------------------------------------------------------ */

/**
 * `words` are {text, weight} with weight 1–5. The biggest word goes in the
 * middle and smaller ones alternate around it.
 */
export function WordCloud({ words, source }) {
  if (!words.length) {
    return (
      <p className="m-5 rounded-[10px] bg-halo px-6 py-16 text-center text-sm text-smoke sm:m-6">
        No written comments match these filters.
      </p>
    );
  }
  const sorted = [...words].sort((a, b) => b.weight - a.weight);
  const arranged = [];
  sorted.forEach((w, i) => (i % 2 ? arranged.unshift(w) : arranged.push(w)));
  const top = sorted[0].weight;
  const low = sorted[sorted.length - 1].weight;
  const size = (w) => 17 + ((w - low) / Math.max(1, top - low)) * 55;

  return (
    <div className="px-5 pt-4 pb-5 sm:px-6">
      <ul
        aria-label="Common themes in the comments"
        className="flex min-h-[260px] flex-wrap content-center items-center justify-center gap-x-5 gap-y-1 rounded-[10px] bg-halo px-6 py-8"
      >
        {arranged.map((w, i) => (
          <li
            key={w.text}
            title={w.title}
            className={cn(
              "dash-rise font-serif leading-[0.95] transition-colors duration-150 hover:text-brand",
              w.weight === top ? "text-ink" : "text-slate",
            )}
            style={{ fontSize: size(w.weight), animationDelay: `${i * 30}ms`, marginTop: i % 3 === 1 ? 14 : 0 }}
          >
            {w.text}
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-xs text-smoke">{source}</p>
    </div>
  );
}
