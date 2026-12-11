import * as React from "react";
import { cn } from "@/lib/utils";
import { Toggle } from "@/components/Toggle";
import { DURATION } from "@/lib/motion";
import {
  IconArrowRight,
  IconChevronLeft,
  IconExternalLink,
  IconFocusCentered,
  IconMinus,
  IconPlus,
} from "@/components/Icon";

/**
 * Canvas — a Figma-style board of a prototype's screens, grouped by flow.
 *
 * Devs need to know what to build, not to replay a demo: clicking from the
 * launcher to the fourth state of a flow every time is the wrong tool for
 * that. The Canvas lays every screen and state out at once, titled the way
 * a Figma page is, so a dev scans to the one they need and opens it.
 *
 * Frames are live (the prototype itself in an iframe, never a screenshot that
 * drifts) but inert on the board — the board is for finding a screen, and a
 * frame's title opens it full-size, where it is interactive and inspectable
 * with Dev Mode. Frames load only once they scroll near the viewport.
 *
 * Pan: drag, or scroll. Zoom: pinch, or ⌘/Ctrl + scroll. Shift+1 fits all.
 */

/**
 * What a frame is to the dev building it: a screen that doesn't exist yet,
 * one that exists and changes, or one that exists untouched and is only on
 * the board so the flow reads end to end.
 */
export type CanvasFrameStatus = "new" | "changed" | "existing";

const STATUS_LABEL: Record<CanvasFrameStatus, string> = {
  new: "New",
  changed: "Changed",
  existing: "Existing · no change",
};

const STATUS_PILL: Record<CanvasFrameStatus, string> = {
  new: "border-success-border bg-success-secondary text-success",
  changed: "border-info-border bg-info-secondary text-info",
  existing: "border-line bg-muted text-muted-foreground",
};

export interface CanvasFrame {
  /** Unset reads as nothing to say — no badge. */
  status?: CanvasFrameStatus;
  id: string;
  title: string;
  /** What's different about this state — shown under the title. */
  description?: string;
  /** URL the frame shows, and opens full-size. */
  src: string;
  /**
   * Dev annotations — what the frame can't show by itself: rules, edge
   * cases, where copy comes from. Drawn as a note card under the frame.
   */
  notes?: React.ReactNode[];
  /** The viewport the screen is designed for, in px. */
  width: number;
  height: number;
}

export interface CanvasSection {
  id: string;
  title: string;
  description?: string;
  /**
   * `flow` (default): the frames are steps — one row, numbered, joined by
   * arrows, read left to right the way the user walks it.
   * `set`: the frames are siblings with no order — a wrapped grid.
   */
  layout?: "flow" | "set";
  /**
   * The flow this one belongs to — its edge-case states, say. Listed
   * indented under that flow in the sidebar.
   */
  parent?: string;
  frames: CanvasFrame[];
}

export interface CanvasProps {
  title: string;
  sections: CanvasSection[];
  /** Shows a back link at the top of the sidebar. */
  onBack?: () => void;
  backLabel?: string;
  /** Draw a frame's contents yourself (Storybook); default is a live iframe. */
  renderFrame?: (frame: CanvasFrame) => React.ReactNode;
  /**
   * Switch to the live prototype at this frame. Given, a frame's title opens
   * it here rather than in a new tab (⌘/Ctrl-click still opens a tab), and
   * Shift+P opens the selected frame.
   */
  onOpenFrame?: (frame: CanvasFrame) => void;
  /** Frame to open on — the one just left in prototype mode. */
  initialFrame?: string;
}

type View = { x: number; y: number; scale: number };

const MIN_SCALE = 0.05;
const MAX_SCALE = 2;
/** Room kept around whatever is fitted to the screen. */
const FIT_MARGIN = 48;

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

/**
 * A frame is a whole running prototype, so a board of sixty would boot sixty
 * apps at once. Each loads only when it is near the viewport *and* drawn large
 * enough to read (by height, so phones and desktops load at the same zoom);
 * zoomed out to the overview, frames are labelled cards.
 * Once loaded, a frame stays loaded, so panning back is instant.
 */
const MIN_LOAD_PX = 200;

function LazyFrame({
  frame,
  root,
  scale,
}: {
  frame: CanvasFrame;
  root: React.RefObject<HTMLDivElement | null>;
  scale: number;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [near, setNear] = React.useState(false);
  const [load, setLoad] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || load) return;
    const io = new IntersectionObserver(
      (entries) => setNear(entries.some((e) => e.isIntersecting)),
      {
        root: root.current,
        rootMargin: "0px",
      },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [load, root]);
  React.useEffect(() => {
    if (near && frame.height * scale >= MIN_LOAD_PX) setLoad(true);
  }, [near, scale, frame.height]);
  return (
    <div ref={ref} className="size-full">
      {load ? (
        <iframe
          src={frame.src}
          title={frame.title}
          tabIndex={-1}
          className="pointer-events-none block size-full border-0"
        />
      ) : (
        // Board-sized type, like the section titles: read zoomed out.
        <div className="flex size-full items-center justify-center bg-muted p-10 text-center text-[64px] leading-[1.2] font-medium text-muted-foreground">
          {frame.title}
        </div>
      )}
    </div>
  );
}

/** Frames per row before a section wraps, as a Figma page would lay them. */
const COLUMNS = 5;

/** "2 new · 1 changed · 1 existing" — what a flow holds for the dev. */
function statusSummary(frames: CanvasFrame[]) {
  const counts = (["new", "changed", "existing"] as const)
    .map(
      (status) =>
        [status, frames.filter((f) => f.status === status).length] as const,
    )
    .filter(([, n]) => n > 0)
    .map(([status, n]) => `${n} ${status}`);
  return counts.length ? counts.join(" · ") : `${frames.length} screens`;
}

/** Toggles canvas ↔ prototype; prototypes listen for the same key. */
export const CANVAS_TOGGLE_HINT = "Shift P";

export function Canvas({
  title,
  sections,
  onBack,
  backLabel = "Back",
  renderFrame,
  onOpenFrame,
  initialFrame,
}: CanvasProps) {
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const worldRef = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState<View>({ x: 0, y: 0, scale: 0.25 });
  const [gliding, setGliding] = React.useState(false);
  const [activeFrame, setActiveFrame] = React.useState<string | null>(null);
  const viewRef = React.useRef(view);
  viewRef.current = view;

  /** Jumps (fit, go-to-frame) glide; direct manipulation never does. */
  const glideTo = React.useCallback((next: View) => {
    setGliding(true);
    setView(next);
  }, []);
  React.useEffect(() => {
    if (!gliding) return;
    const timer = window.setTimeout(() => setGliding(false), DURATION.slow);
    return () => window.clearTimeout(timer);
  }, [gliding, view]);

  /** Fit a box in world coordinates to the viewport. */
  const fitBox = React.useCallback(
    (box: { x: number; y: number; w: number; h: number }, maxScale = 1) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const vw = vp.clientWidth - FIT_MARGIN * 2;
      const vh = vp.clientHeight - FIT_MARGIN * 2;
      const scale = clamp(
        Math.min(vw / box.w, vh / box.h),
        MIN_SCALE,
        maxScale,
      );
      glideTo({
        scale,
        x: (vp.clientWidth - box.w * scale) / 2 - box.x * scale,
        y: (vp.clientHeight - box.h * scale) / 2 - box.y * scale,
      });
    },
    [glideTo],
  );

  /** World-space box of an element inside the board. */
  const boxOf = React.useCallback((el: Element) => {
    const world = worldRef.current!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const s = viewRef.current.scale;
    return {
      x: (r.left - world.left) / s,
      y: (r.top - world.top) / s,
      w: r.width / s,
      h: r.height / s,
    };
  }, []);

  const fitAll = React.useCallback(() => {
    const world = worldRef.current;
    if (world)
      fitBox({ x: 0, y: 0, w: world.offsetWidth, h: world.offsetHeight });
  }, [fitBox]);

  /**
   * Go to a flow: its whole height on screen, from its first step, so it
   * reads left to right like the opening view. Fitting a wide flow's width
   * would shrink it to an unreadable strip.
   */
  // Existing screens are context, not work. Shown (dimmed) by default so a
  // flow still reads end to end; hidden, the board is only what to build.
  const [showExisting, setShowExisting] = React.useState(true);
  const visibleSections = React.useMemo(
    () =>
      showExisting
        ? sections
        : sections
            .map((s) => ({
              ...s,
              frames: s.frames.filter((f) => f.status !== "existing"),
            }))
            .filter((s) => s.frames.length > 0),
    [sections, showExisting],
  );

  const [activeSection, setActiveSection] = React.useState<string | null>(
    sections[0]?.id ?? null,
  );
  const showSection = React.useCallback(
    (id: string) => {
      const vp = viewportRef.current;
      const el = worldRef.current?.querySelector(
        `[data-canvas-id="${CSS.escape(id)}"]`,
      );
      if (!vp || !el) return;
      setActiveSection(id);
      const box = boxOf(el);
      const scale = clamp(
        Math.min(
          (vp.clientHeight - FIT_MARGIN * 2) / box.h,
          // A short flow (two frames) needn't zoom past what fits across.
          (vp.clientWidth - FIT_MARGIN * 2) / Math.min(box.w, 1600),
        ),
        MIN_SCALE,
        1,
      );
      glideTo({
        scale,
        x: FIT_MARGIN - box.x * scale,
        y: FIT_MARGIN - box.y * scale,
      });
    },
    [boxOf, glideTo],
  );

  const zoomBy = React.useCallback(
    (factor: number, cx?: number, cy?: number, glide = false) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const v = viewRef.current;
      const px = cx ?? vp.clientWidth / 2;
      const py = cy ?? vp.clientHeight / 2;
      const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
      const k = scale / v.scale;
      const next = { scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
      if (glide) glideTo(next);
      else setView(next);
    },
    [glideTo],
  );

  // Open at the start of the first flow, its full height on screen, so it
  // reads from step 1 and pans right. Fitting a whole flow — or the board —
  // would open on a strip of unreadable cards.
  React.useLayoutEffect(() => {
    const vp = viewportRef.current;
    const back = initialFrame
      ? worldRef.current?.querySelector(
          `[data-canvas-id="${CSS.escape(initialFrame)}"]`,
        )
      : null;
    const first = back ?? worldRef.current?.querySelector("[data-canvas-id]");
    if (!vp || !first) return;
    if (back) {
      setActiveFrame(initialFrame!);
      const owner = sections.find((sec) =>
        sec.frames.some((f) => f.id === initialFrame),
      );
      if (owner) setActiveSection(owner.id);
    }
    const box = boxOf(first);
    const scale = clamp(
      (vp.clientHeight - FIT_MARGIN * 2) / box.h,
      MIN_SCALE,
      1,
    );
    setView({
      scale,
      x: FIT_MARGIN - box.x * scale,
      y: FIT_MARGIN - box.y * scale,
    });
    // Mount only: later prop changes must not yank the view around.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxOf]);

  const frameById = React.useMemo(
    () =>
      new Map(sections.flatMap((s) => s.frames.map((f) => [f.id, f] as const))),
    [sections],
  );

  // Wheel: pan, or zoom around the cursor with ⌘/Ctrl (and trackpad pinch,
  // which browsers report as a ctrl-wheel). Non-passive so it can stop the
  // page itself from scrolling or zooming.
  React.useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setGliding(false);
      if (e.ctrlKey || e.metaKey) {
        const rect = vp.getBoundingClientRect();
        zoomBy(
          Math.exp(-e.deltaY * 0.01),
          e.clientX - rect.left,
          e.clientY - rect.top,
        );
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))
      )
        return;
      if (e.shiftKey && e.code === "Digit1") {
        e.preventDefault();
        fitAll();
      } else if (e.shiftKey && e.code === "KeyP" && onOpenFrame) {
        // The selected frame, or the first one if nothing is selected.
        const frame =
          (activeFrame && frameById.get(activeFrame)) || sections[0]?.frames[0];
        if (frame) {
          e.preventDefault();
          onOpenFrame(frame);
        }
      } else if (e.key === "=" || e.key === "+") {
        zoomBy(1.25, undefined, undefined, true);
      } else if (e.key === "-") {
        zoomBy(0.8, undefined, undefined, true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeFrame, fitAll, frameById, onOpenFrame, sections, zoomBy]);

  // Drag to pan. A drag that starts on a link still pans once it moves, so
  // the whole board is grabbable; a still press on a link is a click.
  const drag = React.useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    moved: boolean;
  } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      vx: view.x,
      vy: view.y,
      moved: false,
    };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) {
      d.moved = true;
      setGliding(false);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
  };
  // The click that ends a drag shouldn't also open a frame. Pointerup fires
  // before click, so remember the drag until that click has gone by.
  const justDragged = React.useRef(false);
  const onPointerUp = () => {
    justDragged.current = Boolean(drag.current?.moved);
    drag.current = null;
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (justDragged.current) {
      e.preventDefault();
      e.stopPropagation();
      justDragged.current = false;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-white">
        <div className="flex flex-col gap-1 border-b border-line px-4 py-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="-ml-1 inline-flex items-center gap-1 self-start rounded-sm text-label-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand/24"
            >
              <IconChevronLeft size={16} />
              {backLabel}
            </button>
          )}
          <h1 className="text-heading-lg text-foreground">{title}</h1>
        </div>
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {(["new", "changed", "existing"] as const).map((status) => (
              <span
                key={status}
                className={cn(
                  "rounded-full border px-2 text-label-xs",
                  STATUS_PILL[status],
                )}
              >
                {STATUS_LABEL[status]}
              </span>
            ))}
          </div>
          <Toggle
            size="sm"
            checked={showExisting}
            onCheckedChange={setShowExisting}
            label="Show existing screens"
          />
        </div>
        <nav
          className="min-h-0 flex-1 overflow-y-auto px-2 py-3"
          aria-label="Flows"
        >
          <ul className="flex flex-col gap-0.5">
            {visibleSections.map((section) => {
              const active = activeSection === section.id;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => showSection(section.id)}
                    aria-current={active ? "location" : undefined}
                    className={cn(
                      "flex w-full flex-col gap-0.5 rounded-sm px-2 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/24",
                      section.parent && "pl-6",
                      active ? "bg-brand-subtle" : "hover:bg-surface-hover",
                    )}
                  >
                    <span
                      className={cn(
                        section.parent ? "text-paragraph-md" : "text-label-md",
                        active ? "text-brand" : "text-foreground",
                      )}
                    >
                      {section.title}
                    </span>
                    <span className="text-paragraph-sm text-muted-foreground">
                      {statusSummary(section.frames)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <p className="border-t border-line px-4 py-3 text-paragraph-sm text-muted-foreground">
          Drag or scroll to pan · ⌘ + scroll to zoom · Shift 1 to fit
          {onOpenFrame && (
            <>
              {" "}
              · Click a frame, then {CANVAS_TOGGLE_HINT} to open the prototype
              there
            </>
          )}
        </p>
      </aside>

      <div
        ref={viewportRef}
        className="relative min-w-0 flex-1 cursor-grab overflow-hidden bg-secondary-bg active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
      >
        <div
          ref={worldRef}
          className={cn(
            "absolute top-0 left-0 flex w-max origin-top-left flex-col gap-40 p-16",
            gliding &&
              "transition-transform duration-slow ease-standard motion-reduce:transition-none",
          )}
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          {visibleSections.map((section) => (
            <section
              key={section.id}
              data-canvas-id={section.id}
              className="flex flex-col gap-10"
            >
              <header className="flex flex-col gap-2">
                {/* Board type is sized for the board, not the page: it is read
                    zoomed out to 20–40%, where a heading token would vanish. */}
                <h2 className="text-[64px] leading-[1.1] font-semibold text-foreground">
                  {section.title}
                </h2>
                {section.description && (
                  <p className="max-w-[1200px] text-[28px] leading-[1.4] text-muted-foreground">
                    {section.description}
                  </p>
                )}
              </header>
              <div
                className={cn(
                  "items-start",
                  section.layout === "set" ? "grid gap-x-20 gap-y-24" : "flex",
                )}
                style={
                  section.layout === "set"
                    ? {
                        gridTemplateColumns: `repeat(${Math.min(COLUMNS, section.frames.length)}, max-content)`,
                      }
                    : undefined
                }
              >
                {section.frames.map((frame, index) => (
                  <React.Fragment key={frame.id}>
                    {section.layout !== "set" && index > 0 && (
                      // Centred on the frames, below the captions.
                      <div className="flex w-40 shrink-0 items-center justify-center self-center pt-24 text-muted-foreground">
                        <IconArrowRight size={24} className="size-20" />
                      </div>
                    )}
                    <figure
                      data-canvas-id={frame.id}
                      className="m-0 flex flex-col gap-4"
                    >
                      <figcaption
                        className="flex flex-col gap-1"
                        style={{ maxWidth: frame.width }}
                      >
                        <a
                          href={frame.src}
                          target={onOpenFrame ? undefined : "_blank"}
                          rel="noreferrer"
                          onClick={(e) => {
                            // Plain click switches here; modified clicks keep
                            // the browser's own new-tab behaviour.
                            if (
                              !onOpenFrame ||
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey
                            )
                              return;
                            e.preventDefault();
                            onOpenFrame(frame);
                          }}
                          className="group inline-flex items-center gap-2 self-start text-[28px] leading-[1.3] font-medium text-foreground outline-none hover:text-brand"
                        >
                          {section.layout !== "set" && (
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-[22px] font-semibold text-background">
                              {index + 1}
                            </span>
                          )}
                          {frame.title}
                          {frame.status && (
                            <span
                              className={cn(
                                "rounded-full border-2 px-3 text-[20px] leading-[1.6] font-semibold",
                                STATUS_PILL[frame.status],
                              )}
                            >
                              {STATUS_LABEL[frame.status]}
                            </span>
                          )}
                          <IconExternalLink
                            size={24}
                            className="opacity-0 transition-opacity group-hover:opacity-100"
                          />
                        </a>
                        {frame.description && (
                          <span className="text-[22px] leading-[1.4] text-muted-foreground">
                            {frame.description}
                          </span>
                        )}
                      </figcaption>
                      <div
                        // Click selects (for Shift+P); double-click opens.
                        onClick={() => setActiveFrame(frame.id)}
                        onDoubleClick={() => onOpenFrame?.(frame)}
                        className={cn(
                          "overflow-hidden rounded-lg border bg-white shadow-300",
                          // Dimmed so the eye skips it: context, not work.
                          frame.status === "existing" && "opacity-40",
                          activeFrame === frame.id
                            ? "border-brand ring-4 ring-brand/24"
                            : "border-line",
                        )}
                        style={{ width: frame.width, height: frame.height }}
                      >
                        {renderFrame ? (
                          renderFrame(frame)
                        ) : (
                          <LazyFrame
                            frame={frame}
                            root={viewportRef}
                            scale={view.scale}
                          />
                        )}
                      </div>
                      {frame.notes?.length ? (
                        // Dev annotations, sticky-note style, read with the frame.
                        <ol
                          className="m-0 flex list-none flex-col gap-3 rounded-lg border-2 border-warning-border bg-warning-secondary p-6"
                          style={{ width: frame.width }}
                        >
                          {frame.notes.map((note, n) => (
                            <li
                              key={n}
                              className="flex gap-3 text-[22px] leading-[1.4] text-foreground"
                            >
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-warning text-[16px] font-semibold text-white">
                                {n + 1}
                              </span>
                              <span>{note}</span>
                            </li>
                          ))}
                        </ol>
                      ) : null}
                    </figure>
                  </React.Fragment>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="absolute bottom-4 left-4 flex items-center gap-1 rounded-md border border-line bg-white p-1 shadow-200">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => zoomBy(0.8, undefined, undefined, true)}
            className="flex size-8 items-center justify-center rounded-sm text-foreground outline-none transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-brand/24"
          >
            <IconMinus size={16} />
          </button>
          <span className="w-12 text-center font-mono text-label-sm text-foreground">
            {Math.round(view.scale * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => zoomBy(1.25, undefined, undefined, true)}
            className="flex size-8 items-center justify-center rounded-sm text-foreground outline-none transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-brand/24"
          >
            <IconPlus size={16} />
          </button>
          <button
            type="button"
            aria-label="Fit everything (Shift+1)"
            onClick={fitAll}
            className="flex size-8 items-center justify-center rounded-sm text-foreground outline-none transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-brand/24"
          >
            <IconFocusCentered size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
