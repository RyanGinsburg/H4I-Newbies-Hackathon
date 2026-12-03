import { useRef, useState } from "react";
import { Check, ImagePlus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Visually hidden radio that still receives focus, clicks and validation. */
const hiddenRadio =
  "absolute inset-0 m-0 cursor-pointer appearance-none opacity-0";

/** Focus ring + selected state for anything wrapping a hidden radio. */
const optionBox =
  "relative cursor-pointer rounded-[10px] border border-ash bg-white transition-colors duration-150 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-[#f3f7fc] has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-brand)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand";

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/**
 * One question. Pass `id` for a single input (renders a <label>), or
 * `group` for a set of radios (renders a <fieldset> + <legend>).
 */
export function Field({ label, id, group, optional, hint, className, children }) {
  const Wrapper = group ? "fieldset" : "div";
  const Label = group ? "legend" : "label";
  const note = hint ?? (optional ? "Optional" : null);

  return (
    <Wrapper className={cn("mb-[29px] min-w-0 border-0 p-0", className)}>
      <Label
        htmlFor={group ? undefined : id}
        className="mb-[7px] block p-0 text-base leading-tight font-medium text-ink"
      >
        {label}
        {!optional && (
          <span aria-hidden="true" className="text-ink">
            {" "}
            *
          </span>
        )}
      </Label>
      {note && <p className="-mt-1 mb-2.5 text-[13px] text-smoke">{note}</p>}
      {children}
    </Wrapper>
  );
}

/** Serif sub-heading with a hairline above, used to split the leader form. */
export function SectionTitle({ children }) {
  return (
    <h2 className="mt-[43px] mb-[25px] border-t border-rule pt-[34px] font-serif text-[26px] leading-tight font-normal text-ink">
      {children}
    </h2>
  );
}

/* ------------------------------------------------------------------ */
/* Choice controls (all native radios underneath)                      */
/* ------------------------------------------------------------------ */

/** Large selectable card with a title and a one-line description. */
export function ChoiceCard({
  name,
  value,
  title,
  description,
  size = "md",
  showCheck = false,
  required,
  ...inputProps
}) {
  return (
    <label
      className={cn(
        optionBox,
        "group block text-left",
        size === "lg" ? "min-h-[98px] px-5 py-[18px]" : "min-h-[67px] px-[15px] py-3",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        required={required}
        className={hiddenRadio}
        {...inputProps}
      />
      <span className="block pr-6 text-[15px] leading-tight font-medium text-ink">
        {title}
      </span>
      <span
        className={cn(
          "block text-[13px] leading-[1.45] text-[#525252]",
          size === "lg" ? "mt-2 max-w-[260px]" : "mt-1.5",
        )}
      >
        {description}
      </span>
      {showCheck && (
        <span
          aria-hidden="true"
          className="absolute top-3.5 right-3 hidden size-5 place-items-center rounded-full bg-brand text-white group-has-[:checked]:grid"
        >
          <Check size={12} strokeWidth={3} />
        </span>
      )}
    </label>
  );
}

/** 1–5 rating as five square buttons. */
export function RatingScale({ name = "rating", required }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <label
          key={n}
          className={cn(
            optionBox,
            "grid size-[53px] place-items-center text-[17px] font-medium text-ink has-[:checked]:text-brand-deep",
          )}
        >
          <input
            type="radio"
            name={name}
            value={n}
            required={required}
            aria-label={`${n} out of 5`}
            className={hiddenRadio}
          />
          {n}
        </label>
      ))}
    </div>
  );
}

/** Row of pill-shaped radio options with a visible radio dot. */
export function PillGroup({ name, options, required }) {
  return (
    <div className="flex flex-wrap gap-2 sm:gap-2.5">
      {options.map((option) => (
        <label
          key={option}
          className={cn(
            optionBox,
            "group flex min-h-[45px] items-center gap-2 px-[13px] text-sm text-ink has-[:checked]:text-brand-deep",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option}
            required={required}
            className={hiddenRadio}
          />
          <span
            aria-hidden="true"
            className="size-4 shrink-0 rounded-full border border-[#66717e] bg-white group-has-[:checked]:border-4 group-has-[:checked]:border-brand"
          />
          {option}
        </label>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Photo upload                                                        */
/* ------------------------------------------------------------------ */

const MAX_PHOTOS = 10;
const isPhoto = (file) => /^image\/(jpeg|png)$/.test(file.type);

/** Dashed drop zone: click to browse or drag JPG/PNG files onto it. */
export function PhotoUpload({ id, files, onChange }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);

  const accept = (list) =>
    onChange(Array.from(list || []).filter(isPhoto).slice(0, MAX_PHOTOS));

  return (
    <>
      <input
        id={id}
        ref={input}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        multiple
        className="sr-only"
        onChange={(e) => accept(e.target.files)}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          accept(e.dataTransfer.files);
        }}
        className={cn(
          "flex h-[150px] w-full cursor-pointer flex-col items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-[#8da7cb] text-[15px] text-ink transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
          dragging ? "border-brand bg-[#f3f7fc]" : "bg-[#fcfbf8] hover:bg-halo",
        )}
      >
        <ImagePlus aria-hidden="true" size={28} strokeWidth={1.5} className="mb-2.5 text-brand" />
        <span>
          <strong className="font-medium text-brand">Choose photos</strong> or
          drag them here
        </span>
        <small className="mt-2 block text-[13px] text-[#525252]">
          {files.length
            ? `${files.length} photo${files.length === 1 ? "" : "s"} selected`
            : "No photos selected yet"}
        </small>
      </button>
    </>
  );
}
