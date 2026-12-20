import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { Check, Crown } from "lucide-react";

/**
 * The setup form as one bar of selectors.
 *
 * Six fields laid out as rows of pills is an honest design and a tall one:
 * every option of every field on screen at once, most of them irrelevant to
 * the choice being made right now. The bar shows what is *chosen* — which is
 * the thing a person rereads before pressing Begin — and opens the options
 * only for the field being changed.
 *
 * It also retires the "See all" escape hatch that the pill rows needed. A
 * panel that opens on demand has room for eighteen companies; a row that has
 * to fit them on one line never did.
 */

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    /* Airbnb's search bar: one white pill floating on the page, segments
       split by hairlines, each segment's label in ink and its value in grey. */
    <div className="flex min-w-0 flex-col divide-y divide-line rounded-[1.75rem] bg-surface-card p-1 shadow-lift transition-colors duration-200 has-[[aria-expanded=true]]:bg-surface-lift sm:flex-row sm:items-center sm:divide-x sm:divide-y-0 sm:rounded-full">
      {children}
    </div>
  );
}

/**
 * The bar, the way out to the rest of it, and the button, on one line.
 *
 * Nine selectors across a wide row asked someone to read the whole
 * configuration before they could start, when the answer for most people is
 * the defaults. Three are in the row — the ones a person actually changes,
 * which is why the caller orders them by what the plan can move — and the
 * others wait behind one control.
 *
 * The state lives here rather than in the screen: nothing outside this row
 * depends on whether the rest is open.
 */
export function FilterRow({
  entries,
  begin,
  moreLabel,
  fewerLabel,
  visible = 3,
}: {
  entries: { key: string; node: ReactNode }[];
  /** The button that starts the interview. */
  begin: ReactNode;
  /** Called with how many are hidden. */
  moreLabel: (count: number) => string;
  fewerLabel: string;
  visible?: number;
}) {
  const [showAll, setShowAll] = useState(false);
  const shown = entries.slice(0, visible);
  const hidden = entries.slice(visible);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center">
        <div data-tour="setup" className="min-w-0 flex-1">
          <FilterBar>
            {shown.map((entry) => (
              <Fragment key={entry.key}>{entry.node}</Fragment>
            ))}
          </FilterBar>
        </div>

        {hidden.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAll((current) => !current)}
            aria-expanded={showAll}
            className="focus-ring shrink-0 self-start rounded-full bg-surface-card px-5 py-3 text-sm font-medium text-cream-bright shadow-card transition-[box-shadow,transform] duration-200 ease-press hover:shadow-lift active:scale-[0.97] lg:self-auto"
          >
            {showAll ? fewerLabel : moreLabel(hidden.length)}
          </button>
        )}

        {/* Pinned to the bottom at every width, so starting is never a
            scroll away. On a phone it sits above the nav bar, where a thumb
            is; `z-20` keeps it under that bar. From `md` the nav bar is gone
            and it sits on the bottom edge, across the page, as the thesis
            screen's bar does. The setup screen reserves the space so nothing
            ends up hidden behind it. */}
        <div className="nav-lifted fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-20 !border-b-0 border-t border-line px-4 py-3 [&>*]:w-full [&_button]:w-full [&_button]:justify-center [&_button]:py-3 md:bottom-0 md:flex md:justify-end md:px-6 md:pb-[max(0.75rem,env(safe-area-inset-bottom))] md:[&>*]:w-auto md:[&_button]:w-auto md:[&_button]:px-7 lg:px-10">
          {begin}
        </div>
      </div>

      {/* A second bar rather than a longer one: the row above stays the width
          of one decision. */}
      {showAll && hidden.length > 0 && (
        <FilterBar>
          {hidden.map((entry) => (
            <Fragment key={entry.key}>{entry.node}</Fragment>
          ))}
        </FilterBar>
      )}
    </div>
  );
}

export interface Placement {
  left: number;
  width: number;
  /** One of the two is set; the other is undefined. */
  top?: number;
  bottom?: number;
  maxHeight: number;
}

/** The smallest panel worth opening downward before flipping it. */
export const MIN_PANEL = 160;

/** Panels are at least this wide, however narrow the segment is. */
export const MIN_WIDTH = 288;

const GAP = 8;

/**
 * Where the options panel goes, given the trigger and the viewport.
 *
 * Pure, so the flip and the clamping can be checked without a browser — the
 * arithmetic here is what put the panel halfway up the page the first time.
 */
export function placeUnder(
  rect: { left: number; top: number; bottom: number; width: number },
  viewportWidth: number,
  viewportHeight: number,
): Placement {
  const width = Math.max(rect.width, MIN_WIDTH);
  // Pulled left when it would run off the right: this bar reaches the edge of
  // the screen on a laptop and the last segment is Company.
  const left = Math.max(GAP, Math.min(rect.left, viewportWidth - width - GAP));

  const below = viewportHeight - rect.bottom - GAP * 2;
  if (below >= MIN_PANEL) {
    return { left, width, top: rect.bottom + GAP, maxHeight: below };
  }

  const above = rect.top - GAP * 2;
  // Neither side has room — take the larger and let it scroll.
  if (above <= below) {
    return { left, width, top: rect.bottom + GAP, maxHeight: Math.max(80, below) };
  }
  return {
    left,
    width,
    bottom: viewportHeight - rect.top + GAP,
    maxHeight: Math.max(80, above),
  };
}

export function FilterSegment({
  label,
  value,
  hint,
  disabled = false,
  disabledReason,
  children,
  width = "flex-1",
}: {
  label: string;
  /** What is currently chosen. The reason the bar is readable at a glance. */
  value: string;
  /** One line under the options, explaining what the field changes. */
  hint?: string;
  disabled?: boolean;
  /** Shown in place of the options when the plan does not include this. */
  disabledReason?: string;
  /** The options. Given `close` so choosing one can dismiss the panel. */
  children: (close: () => void) => ReactNode;
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<Placement | null>(null);

  /**
   * Measured and positioned by hand, in a portal.
   *
   * The setup panel is a glass surface and carries `overflow-hidden` to keep
   * its rounded edge — which clipped an absolutely positioned panel at the
   * border. Anchoring to the trigger's own rect and rendering into the body
   * escapes that without changing a surface the rest of the app shares.
   *
   * Opens downward and simply gets shorter when the space is tight, and only
   * flips above when there is genuinely no room. The flipped case is anchored
   * by `bottom` rather than `top` because the panel's height is not known
   * until after it renders — computing a `top` from a guessed height is what
   * left it floating halfway up the page.
   */
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      setAt(placeUnder(rect, window.innerWidth, window.innerHeight));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      // The panel lives in a portal, so it is not inside `box`. Checking only
      // the trigger would close on mousedown before the click on an option
      // ever landed, and the field would never change.
      const target = event.target as Node;
      if (box.current?.contains(target) || panel.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className={`relative min-w-0 ${width}`}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        {...(disabled && disabledReason ? { title: disabledReason } : {})}
        onClick={() => setOpen((current) => !current)}
        className={`focus-ring flex w-full flex-col gap-0.5 rounded-[1.5rem] px-5 py-2.5 text-left transition-[background-color,box-shadow,transform] duration-150 ease-press active:scale-[0.98] sm:rounded-full sm:px-6 ${
          open ? "bg-surface-card shadow-float" : "hover:bg-surface-lift"
        }`}
      >
        <span className="flex items-center gap-1.5 text-xs font-semibold text-cream-bright">
          {/* A greyed value reads as "nothing chosen" as easily as "you cannot
              choose". The lock is what separates the two, and it sits on the
              label rather than the value because that is the part naming the
              thing being withheld. Decorative: the reason is already on the
              trigger's title and in the panel it opens. */}
          {disabled && (
            <Crown aria-hidden className="h-3.5 w-3.5 shrink-0 text-premium" fill="currentColor" strokeWidth={2.5} />
          )}
          {label}
        </span>
        <span
          className={`truncate text-sm ${disabled ? "text-cream-faint" : "text-cream-dim"}`}
        >
          {value}
        </span>
      </button>

      {open &&
        at &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-label={label}
            style={{
              left: at.left,
              width: at.width,
              maxHeight: at.maxHeight,
              ...(at.top === undefined ? { bottom: at.bottom } : { top: at.top }),
              // Grows out of the segment it belongs to: down from its top edge
              // when it opens below, up from its bottom edge when above.
              transformOrigin: at.top === undefined ? "bottom left" : "top left",
            }}
            className="pop-in fixed z-50 overflow-y-auto rounded-3xl bg-surface-raised p-2 shadow-float"
          >
            {disabled ? (
              <p className="p-3 text-sm text-cream-dim">{disabledReason}</p>
            ) : (
              <>
                {hint && <p className="mb-2 px-3 pt-2 text-xs text-cream-dim">{hint}</p>}
                {children(() => setOpen(false))}
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * One option inside a panel.
 *
 * A full-width row with a tick rather than a pill: the panel is a list being
 * read top to bottom, and a wrapped bag of pills makes the reader hunt for
 * which one is filled in.
 */
export function FilterOption({
  label,
  detail,
  selected,
  onSelect,
  disabled = false,
  wrap = false,
}: {
  label: string;
  detail?: string;
  /** Lets both lines run on, where the words are what the choice is made by. */
  wrap?: boolean;
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`focus-ring flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-[background-color,transform] duration-150 ease-press active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${
        selected ? "bg-surface-lift" : "hover:bg-surface-lift"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className={`block ${wrap ? "text-pretty" : "truncate"} text-sm text-cream-bright ${selected ? "font-semibold" : ""}`}>{label}</span>
        {detail && <span className={`block ${wrap ? "mt-0.5 text-pretty" : "truncate"} text-xs text-cream-dim`}>{detail}</span>}
      </span>
      {selected && <Check className="h-4 w-4 shrink-0 text-accent-text" strokeWidth={2.5} aria-hidden />}
    </button>
  );
}

/**
 * A heading between groups of options in one panel.
 *
 * The role panel went from six options to forty. A flat list that long is
 * read by scrolling until something looks familiar; grouped by area, a
 * finance analyst skips straight past engineering and design.
 */
export function FilterHeading({ children }: { children: ReactNode }) {
  return (
    <p className="px-3 pb-1 pt-4 text-xs font-semibold text-cream-faint first:pt-1" role="presentation">
      {children}
    </p>
  );
}
