import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "@/lib/motion";

const EXIT_MS = 200;
const focusable =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Detail panel: slides in from the right on desktop and up from the bottom on
 * phones. Traps focus, closes on Esc or a backdrop click, locks page scroll,
 * and hands focus back to whatever opened it.
 */
export function Sheet({ open, onClose, onBack, eyebrow, title, children, contentKey }) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const panel = useRef(null);
  const body = useRef(null);
  const returnFocus = useRef(null);

  // Mount on open; on close keep the panel mounted for its exit animation
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setMounted(true);
      setClosing(false);
    } else if (mounted) {
      setClosing(true);
    }
  }

  useEffect(() => {
    if (open && !returnFocus.current) returnFocus.current = document.activeElement;
  }, [open]);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(
      () => {
        setMounted(false);
        setClosing(false);
        returnFocus.current?.focus?.({ preventScroll: true });
        returnFocus.current = null;
      },
      prefersReducedMotion() ? 0 : EXIT_MS,
    );
    return () => clearTimeout(timer);
  }, [closing]);

  useEffect(() => {
    if (!mounted) return;
    const { overflow, paddingRight } = document.body.style;
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (gutter) document.body.style.paddingRight = `${gutter}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, [mounted]);

  // Focus the panel when it opens, and scroll back to the top when the
  // content changes (e.g. moving from a chapter to one of its events)
  useEffect(() => {
    if (!open) return;
    body.current?.scrollTo({ top: 0 });
    panel.current?.focus({ preventScroll: true });
  }, [open, contentKey]);

  if (!mounted) return null;

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const items = [...panel.current.querySelectorAll(focusable)].filter(
      (el) => el.offsetParent !== null,
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60]" onKeyDown={onKeyDown}>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-ink/25 backdrop-blur-[2px]",
          closing ? "dash-fade-out" : "dash-fade-in",
        )}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
        className={cn(
          "absolute flex flex-col overflow-hidden border-rule bg-ivory outline-none",
          // phone: bottom sheet
          "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[14px] border-t",
          // tablet and up: right-hand panel
          "md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[min(560px,100vw)] md:rounded-none md:border-t-0 md:border-l",
          closing ? "dash-sheet-out" : "dash-sheet-in",
        )}
      >
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-ash md:hidden" />
        <header className="flex shrink-0 items-start gap-3 border-b border-rule px-5 pt-3 pb-4 sm:px-7 md:pt-6">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="-ml-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] text-ink transition-colors hover:bg-halo focus-visible:outline-2 focus-visible:outline-brand active:scale-[0.96]"
            >
              <ArrowLeft size={18} strokeWidth={1.75} />
            </button>
          )}
          <div className="min-w-0 flex-1 pt-1">
            {eyebrow && <div className="mb-1.5 text-[13px] text-smoke">{eyebrow}</div>}
            <h2 id="sheet-title" className="title text-ink">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] text-ink transition-colors hover:bg-halo focus-visible:outline-2 focus-visible:outline-brand active:scale-[0.96]"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </header>
        <div ref={body} className="flex-1 overflow-y-auto overscroll-contain px-5 pt-6 pb-10 sm:px-7">
          <div key={contentKey} className="dash-swap">
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
