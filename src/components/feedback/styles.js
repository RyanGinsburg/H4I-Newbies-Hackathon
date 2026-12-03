import { cn } from "@/lib/utils";

// Shared input styles for the feedback form.

const focusRing =
  "outline-none focus:border-brand focus:ring-[3px] focus:ring-brand/15";

/** Text, date, number and select inputs. */
export const inputClass = cn(
  "h-[49px] w-full rounded-[10px] border border-ash bg-white px-[15px] text-[15px] text-slate transition-[border-color,box-shadow] duration-150 placeholder:text-smoke disabled:cursor-not-allowed disabled:bg-halo disabled:text-smoke",
  focusRing,
);

export const textareaClass = cn(
  "min-h-[105px] w-full resize-y rounded-[10px] border border-ash bg-white px-[15px] py-3 text-[15px] text-slate transition-[border-color,box-shadow] duration-150",
  focusRing,
);
