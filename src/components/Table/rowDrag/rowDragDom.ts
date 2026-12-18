import { Css, Tokens } from "src/Css";
import { setInlineStyles } from "src/utils/inlineStyles";
import { zIndices } from "src/utils/zIndices";

export type RowRect = { top: number; bottom: number };

export type RowDragPreview = {
  height: number;
  move: (clientY: number) => void;
  destroy: () => void;
};

// Matches the 300ms `slow` duration and `decelerate` easing in tokens/motion.json.
const rowFlipTransition = "transform 300ms cubic-bezier(0, 0, 0.2, 1)";
const previewCss = Css.pen.bshModal
  .add("outline", `2px solid ${Tokens.FieldBorderFocus}`)
  .add("outlineOffset", "-2px").$;

/** Copies the grabbed row and any visible descendants into a fixed group preview that follows the pointer. Returns nothing when there are no rows to copy. */
export function liftRowGroup(rows: HTMLElement[], clientY: number): RowDragPreview | undefined {
  if (rows.length === 0) return undefined;
  const rects = rows.map((rowEl) => rowEl.getBoundingClientRect());
  const top = Math.min(...rects.map((rect) => rect.top));
  const left = Math.min(...rects.map((rect) => rect.left));
  const width = Math.max(...rects.map((rect) => rect.width));
  const height = Math.max(...rects.map((rect) => rect.bottom)) - top;

  const preview = document.createElement("div");
  preview.setAttribute("data-row-drag-preview", "true");
  const { className, style } = Css.props(previewCss) as { className?: string; style?: object };
  if (className) preview.className = className;
  if (style) setInlineStyles(preview, style);
  preview.style.position = "fixed";
  preview.style.left = `${left}px`;
  preview.style.top = `${top}px`;
  preview.style.width = `${width}px`;
  preview.style.zIndex = String(zIndices.rowDragPreview);
  for (let index = 0; index < rows.length; index++) {
    const rect = rects[index];
    const source = rows[index];
    if (source.tagName === "TR") {
      const table = document.createElement("table");
      table.style.width = `${rect.width}px`;
      table.style.borderCollapse = "separate";
      table.style.borderSpacing = "0";
      const body = document.createElement("tbody");
      const clone = cloneRow(source);
      const sourceCells = source.children;
      const cloneCells = clone.children;
      for (let cellIndex = 0; cellIndex < sourceCells.length; cellIndex++) {
        const cloneCell = cloneCells[cellIndex] as HTMLElement | undefined;
        if (cloneCell) cloneCell.style.width = `${sourceCells[cellIndex].getBoundingClientRect().width}px`;
      }
      body.appendChild(clone);
      table.appendChild(body);
      preview.appendChild(table);
    } else {
      const clone = cloneRow(source);
      clone.style.width = `${rect.width}px`;
      clone.style.height = `${rect.height}px`;
      clone.style.boxSizing = "border-box";
      preview.appendChild(clone);
    }
  }
  document.body.appendChild(preview);
  // `top` stays fixed and the transform moves the preview, so each pointer move skips layout.
  return {
    height,
    move: (nextY: number) => {
      preview.style.transform = `translate3d(0, ${nextY - clientY}px, 0)`;
    },
    destroy: () => preview.remove(),
  };
}

/**
 * Top and bottom viewport edges of each registered row, leaving out `skipIds`.
 *
 * This is the "First" step of FLIP: the positions to animate from. See `flipRows`.
 */
export function snapshotRowRects(
  elements: ReadonlyMap<string, HTMLElement>,
  skipIds: ReadonlySet<string>,
): Map<string, RowRect> {
  const rects = new Map<string, RowRect>();
  for (const [id, el] of elements) {
    if (skipIds.has(id)) continue;
    const rect = el.getBoundingClientRect();
    rects.set(id, { top: rect.top, bottom: rect.bottom });
  }
  return rects;
}

/**
 * Slides each registered row from its `before` position to where it sits now.
 *
 * FLIP (First, Last, Invert, Play) animates a layout change without animating layout. Each row's new position is
 * measured ("Last"), then the row is shifted back with `transform: translateY` to its old spot ("Invert"), and the
 * transform is cleared with a transition ("Play"). We avoid animating `top` and `height`, which relayout the table on
 * every frame. `transform` runs on the compositor, so the slide stays smooth. See https://aerotwist.com/blog/flip-your-animations/
 */
export function flipRows(elements: ReadonlyMap<string, HTMLElement>, before: ReadonlyMap<string, RowRect>): void {
  // Read every rect before writing any style, so the layout is measured once rather than once per row.
  const moves: { el: HTMLElement; dy: number }[] = [];
  for (const [id, el] of elements) {
    const previous = before.get(id);
    if (!previous) continue;
    const rect = el.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
    const dy = previous.top - rect.top;
    if (Math.abs(dy) < 1) continue;
    moves.push({ el, dy });
  }
  for (const { el, dy } of moves) {
    el.style.transition = "none";
    el.style.transform = `translateY(${dy}px)`;
  }
  if (moves.length === 0) return;
  // Commit the starting transform before clearing it so the browser runs the transition instead of coalescing both writes.
  void moves[0].el.offsetHeight;
  for (const { el } of moves) {
    el.style.transition = rowFlipTransition;
    el.style.transform = "";
    el.addEventListener(
      "transitionend",
      () => {
        if (el.style.transform === "") el.style.transition = "";
      },
      { once: true },
    );
  }
}

/**
 * Attaches document pointer, keyboard, and ancestor-scroll listeners for a pointer drag,
 * setting the body cursor to `grabbing` until the returned cleanup runs.
 */
export function attachPointerDrag(
  startEl: HTMLElement | undefined,
  initialY: number,
  handlers: {
    onMove: (clientY: number) => void;
    onScroll: (deltaY: number, lastClientY: number) => void;
    onCommit: () => void;
    onCancel: () => void;
  },
): () => void {
  const previousCursor = document.body.style.cursor;
  document.body.style.cursor = "grabbing";
  let lastPointerY = initialY;
  const scrollPositions = snapshotScrollPositions(startEl);

  const onMove = (event: PointerEvent) => {
    lastPointerY = event.clientY;
    handlers.onMove(event.clientY);
  };
  const onScroll = (event: Event) => {
    const target = event.target ?? document;
    const prevScrollTop = scrollPositions.get(target);
    // Only ancestors snapshotted at drag start move this table; ignore unrelated scrollers on the page.
    if (prevScrollTop === undefined) return;
    const nextScrollTop = scrollTopOf(target);
    scrollPositions.set(target, nextScrollTop);
    const deltaY = nextScrollTop - prevScrollTop;
    if (deltaY !== 0) handlers.onScroll(deltaY, lastPointerY);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") handlers.onCancel();
  };

  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", handlers.onCommit);
  document.addEventListener("pointercancel", handlers.onCancel);
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("scroll", onScroll, true);

  return () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", handlers.onCommit);
    document.removeEventListener("pointercancel", handlers.onCancel);
    document.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("scroll", onScroll, true);
    document.body.style.cursor = previousCursor;
  };
}

/** Snapshots the current scroll top of `document` and every ancestor of `startEl`. */
function snapshotScrollPositions(startEl: HTMLElement | undefined): WeakMap<EventTarget, number> {
  const positions = new WeakMap<EventTarget, number>();
  positions.set(document, window.scrollY);
  if (document.documentElement) positions.set(document.documentElement, document.documentElement.scrollTop);
  let el: HTMLElement | null = startEl ?? null;
  while (el) {
    positions.set(el, el.scrollTop);
    el = el.parentElement;
  }
  return positions;
}

function scrollTopOf(target: EventTarget): number {
  if (target === document || target === window) return window.scrollY;
  return target instanceof HTMLElement ? target.scrollTop : 0;
}

function cloneRow(source: HTMLElement): HTMLElement {
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.removeAttribute("data-testid");
  clone.removeAttribute("data-row-id");
  clone.querySelectorAll<HTMLElement>("[id], [data-testid], [data-row-id]").forEach((el) => {
    el.removeAttribute("id");
    el.removeAttribute("data-testid");
    el.removeAttribute("data-row-id");
  });
  return clone;
}
