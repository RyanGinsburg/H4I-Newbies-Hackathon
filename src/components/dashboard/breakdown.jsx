import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatLongDay, splitTotals } from "@/lib/dashboard";
import { Card } from "./overview";
import { Select } from "./filter-bar";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const formatDate = (value) => {
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return dateFormat.format(new Date(y, m - 1, d));
};

const dash = (value) => (value === null || value === undefined || value === "" ? "—" : value);

const SORTS = {
  newest: { label: "Date (newest)", compare: (a, b) => b.date.localeCompare(a.date) || b.order - a.order },
  oldest: { label: "Date (oldest)", compare: (a, b) => a.date.localeCompare(b.date) || a.order - b.order },
  rating: { label: "Rating (highest)", compare: (a, b) => b.rating - a.rating || b.order - a.order },
  chapter: { label: "Chapter (A–Z)", compare: (a, b) => a.school.localeCompare(b.school) || b.order - a.order },
};

/** A response's ID, as a button that opens the event it belongs to. */
function IdCell({ response, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(response.eventKey)}
      title={`Open ${response.activity} at ${response.school}, ${formatLongDay(response.date)}`}
      className="cursor-pointer rounded-[4px] font-medium whitespace-nowrap text-brand underline-offset-4 hover:text-brand-deep hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {response.id}
    </button>
  );
}

function SourceTag({ kind }) {
  return kind === "report" ? (
    <span className="inline-block rounded-[4px] bg-brand px-2 py-0.5 text-xs whitespace-nowrap text-ivory">
      Chapter leader report
    </span>
  ) : (
    <span className="inline-block rounded-[4px] bg-[#eef1f6] px-2 py-0.5 text-xs whitespace-nowrap text-brand-deep">
      Individual reflection
    </span>
  );
}

/** One table card with its own sort control. */
function ResponseTable({ title, rows, columns, sorts, onOpen }) {
  const [sort, setSort] = useState("newest");
  const sorted = [...rows].sort(SORTS[sort].compare);

  return (
    <Card
      title={title}
      aside={
        <Select
          label={`Sort ${title.toLowerCase()} by`}
          prefix="Sort by: "
          value={sort}
          onChange={setSort}
          options={sorts.map((id) => ({ id, label: SORTS[id].label }))}
        />
      }
    >
      {sorted.length === 0 ? (
        <p className="px-6 py-10 text-center text-sm text-smoke">Nothing here matches these filters.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-b-[10px]">
          <table className="w-full min-w-[860px] border-collapse text-left text-[14px]">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-y border-rule bg-halo">
                <th scope="col" className="px-5 py-3 text-[13px] font-medium text-slate sm:px-6">
                  ID
                </th>
                {columns.map((col) => (
                  <th
                    key={col.label}
                    scope="col"
                    className={cn("border-l border-rule px-4 py-3 text-[13px] font-medium text-slate", col.head)}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id} className="border-b border-rule transition-colors last:border-b-0 hover:bg-halo/50">
                  <th scope="row" className="px-5 py-3.5 align-top font-normal sm:px-6">
                    <IdCell response={r} onOpen={onOpen} />
                  </th>
                  {columns.map((col) => (
                    <td key={col.label} className={cn("border-l border-rule px-4 py-3.5 align-top text-ink", col.cell)}>
                      {col.render(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function Breakdown({ responses, onOpenEvent }) {
  const reflections = responses.filter((r) => r.kind === "reflection");
  const reports = responses.filter((r) => r.kind === "report");

  return (
    <div className="grid gap-6">
      <ResponseTable
        title="Responses"
        rows={responses}
        sorts={["newest", "oldest", "rating", "chapter"]}
        onOpen={onOpenEvent}
        columns={[
          { label: "Event date", render: (r) => formatDate(r.date), cell: "whitespace-nowrap" },
          { label: "Chapter", render: (r) => r.school },
          { label: "Event type", render: (r) => r.activity },
          { label: "Response source", render: (r) => <SourceTag kind={r.kind} /> },
          {
            label: "Rating",
            render: (r) => <span className="whitespace-nowrap text-brand tabular-nums">{r.rating} / 5</span>,
          },
          { label: "What went well / What could improve", render: (r) => r.row.went_well, head: "w-[38%]" },
        ]}
      />

      <ResponseTable
        title="Individual Reflections"
        rows={reflections}
        sorts={["newest", "oldest", "rating", "chapter"]}
        onOpen={onOpenEvent}
        columns={[
          { label: "Duration", render: (r) => r.row.duration, cell: "whitespace-nowrap" },
          { label: "First activity?", render: (r) => r.row.first_activity },
          { label: "Felt prepared", render: (r) => r.row.prepared, cell: "whitespace-nowrap" },
          { label: "Volunteer again?", render: (r) => r.row.again },
          { label: "What they learned", render: (r) => dash(r.row.learned), head: "w-[28%]" },
          { label: "Anything else", render: (r) => dash(r.row.anything_else), head: "w-[28%]" },
        ]}
      />

      <ResponseTable
        title="Chapter Leader Reports"
        rows={reports}
        sorts={["newest", "oldest", "rating", "chapter"]}
        onOpen={onOpenEvent}
        columns={[
          { label: "Partner organization", render: (r) => dash(r.row.partner) },
          { label: "Volunteers", render: (r) => <span className="tabular-nums">{r.row.volunteers}</span> },
          { label: "Event-specific total", render: (r) => dash(splitTotals(r.row.other_totals).main) },
          { label: "Other counts or totals", render: (r) => dash(splitTotals(r.row.other_totals).other) },
          { label: "Run it again?", render: (r) => r.row.again },
          { label: "What went well / What could improve", render: (r) => r.row.went_well, head: "w-[30%]" },
        ]}
      />
    </div>
  );
}
