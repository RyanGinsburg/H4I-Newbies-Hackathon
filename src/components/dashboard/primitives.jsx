import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "@/lib/motion";

/* ------------------------------------------------------------------ */
/* Sliding tabs: one thumb that travels between options                */
/* ------------------------------------------------------------------ */

/**
 * Accessible tab row whose selected indicator slides to the chosen option.
 * `variant="pill"` is a compact segmented control (used for the date range),
 * `variant="solid"` is the same control with a filled blue thumb,
 * `variant="underline"` is a page-level tab row.
 */
export function SlidingTabs({ options, value, onChange, label, variant = "underline", className }) {
  const refs = useRef({});
  const [thumb, setThumb] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[value];
      if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    window.addEventListener("resize", measure);
    // Fonts can load after first paint and change button widths
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, [value, options]);

  const onKeyDown = (event) => {
    const index = options.findIndex((o) => o.id === value);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    onChange(next.id);
    refs.current[next.id]?.focus();
  };

  const solid = variant === "solid";
  const pill = variant === "pill" || solid;

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "relative flex",
        pill
          ? "w-fit rounded-[10px] border border-ash bg-ivory p-[3px]"
          : "gap-7 border-b border-rule",
        className,
      )}
    >
      {thumb && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            solid
              ? "top-[3px] bottom-[3px] left-0 rounded-[7px] bg-brand"
              : pill
                ? "top-[3px] bottom-[3px] left-0 rounded-[7px] bg-halo shadow-[inset_0_0_0_1px_var(--color-rule)]"
                : "-bottom-px left-0 h-[1.5px] bg-brand",
          )}
          style={{ width: thumb.width, transform: `translateX(${thumb.left}px)` }}
        />
      )}
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            ref={(el) => (refs.current[option.id] = el)}
            type="button"
            role="tab"
            id={option.tabId}
            aria-controls={option.panelId}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.id)}
            className={cn(
              "relative z-[1] cursor-pointer whitespace-nowrap transition-[color,transform] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
              pill
                ? "min-h-11 rounded-[7px] px-3.5 text-[13px] sm:min-h-9"
                : "flex min-h-11 items-center gap-2 pb-px text-[15px]",
              selected ? (solid ? "text-ivory" : "text-ink") : solid ? "text-slate hover:text-ink" : "text-smoke hover:text-ink",
              solid && "px-5",
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-px text-[11px] tabular-nums transition-colors",
                  selected ? "bg-brand-light/50 text-brand-deep" : "bg-halo text-smoke",
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

/** A number that rolls from its previous value to the new one. */
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString(), duration = 650 }) {
  const [shown, setShown] = useState(prefersReducedMotion() ? value : 0);
  const from = useRef(prefersReducedMotion() ? value : 0);

  useEffect(() => {
    if (value === null || value === undefined) return;
    if (prefersReducedMotion()) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const origin = from.current ?? 0;
    let frame;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = origin + (value - origin) * eased;
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  if (value === null || value === undefined) return "–";
  return <span className="tabular-nums">{format(shown)}</span>;
}

/** Five short bars filled to a 1–5 rating. */
export function RatingMeter({ value, className, size = "md" }) {
  const label = value === null ? "No rating yet" : `${value.toFixed(1)} out of 5`;
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("inline-flex items-center gap-[3px]", className)}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = value === null ? 0 : Math.max(0, Math.min(1, value - i));
        return (
          <span
            key={i}
            className={cn(
              "relative overflow-hidden rounded-[2px] bg-rule",
              size === "sm" ? "h-[5px] w-2.5" : "h-1.5 w-4",
            )}
          >
            <span
              className="absolute inset-y-0 left-0 bg-brand transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${fill * 100}%` }}
            />
          </span>
        );
      })}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const tagTones = {
  neutral: "border-rule bg-halo text-slate",
  attention: "border-[#e8d3dc] bg-[#fbf3f6] text-destructive",
  brand: "border-brand-light bg-[#f3f7fc] text-brand-deep",
};

export function Tag({ tone = "neutral", children, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs leading-5 whitespace-nowrap",
        tagTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }) {
  return <span aria-hidden="true" className={cn("dash-shimmer block rounded-[6px]", className)} />;
}

/** Wraps children so they rise in after `delay` ms, once, on mount. */
export function Rise({ delay = 0, as = "div", className, children, ...props }) {
  const Element = as;
  return (
    <Element className={cn("dash-rise", className)} style={{ animationDelay: `${delay}ms` }} {...props}>
      {children}
    </Element>
  );
}
