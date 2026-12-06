import { ChevronDown, ListFilter, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EVENT_TYPES, RANGES, SOURCES } from "@/lib/dashboard";
import { SlidingTabs } from "./primitives";

/**
 * A native <select> dressed as an outlined button. Native keeps keyboard,
 * screen reader and phone pickers working for free.
 */
export function Select({ label, value, onChange, options, prefix = "", className }) {
  const current = options.find((o) => o.id === value);
  return (
    <label
      className={cn(
        "relative inline-flex min-h-11 items-center rounded-[10px] border border-ash bg-white text-[14px] text-ink transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand hover:bg-halo sm:min-h-10",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="pointer-events-none truncate py-2 pr-9 pl-3.5">
        {prefix}
        {current?.label}
      </span>
      <ChevronDown
        size={15}
        strokeWidth={1.75}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 text-slate"
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterBar({ filters, chapters, onChange }) {
  const active =
    filters.chapter !== "all" || filters.range !== "all" || filters.type !== "all" || filters.source !== "all";
  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-rule bg-white px-4 py-3 sm:gap-3 sm:px-5">
      <span className="mr-1 inline-flex items-center gap-2 text-[14px] font-medium text-ink">
        <ListFilter size={16} strokeWidth={1.75} aria-hidden="true" />
        Filter by
      </span>
      <Select
        label="Chapter"
        value={filters.chapter}
        onChange={(chapter) => onChange({ chapter })}
        options={[{ id: "all", label: "All Chapters" }, ...chapters.map((name) => ({ id: name, label: name }))]}
        className="max-w-[260px]"
      />
      <Select
        label="Date range"
        value={filters.range}
        onChange={(range) => onChange({ range })}
        options={RANGES.map((r) => ({ id: r.id, label: r.label }))}
      />
      <Select
        label="Event type"
        value={filters.type}
        onChange={(type) => onChange({ type })}
        options={[{ id: "all", label: "All Types" }, ...EVENT_TYPES.map((t) => ({ id: t, label: t }))]}
        className="max-w-[260px]"
      />
      <SlidingTabs
        label="Response source"
        variant="solid"
        value={filters.source}
        onChange={(source) => onChange({ source })}
        options={SOURCES}
      />
      {active && (
        <button
          type="button"
          onClick={() => onChange({ chapter: "all", range: "all", type: "all", source: "all" })}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[10px] px-2.5 text-[13px] text-slate transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand sm:min-h-10"
        >
          <X size={14} strokeWidth={1.75} aria-hidden="true" />
          Clear filters
        </button>
      )}
    </div>
  );
}
