import { ProgressBar } from "src/components/ProgressBar";
import { cardProgressSlot } from "src/components/Table/cardSlots";
import type { GridCellContent } from "src/components/Table/components/cell";
import { Css } from "src/Css";

export type ProgressCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "aiMode">;

/**
 * Builds a body cell showing a `ProgressBar` with its % label.
 *
 * - `value` is a percentage from 0 to 100; `ProgressBar` clamps anything outside that range.
 * - `null` and `undefined` render the table's `emptyCell` ("-").
 * - `value` is the number, so sorting, filtering and CSV use it.
 * - The card always shows the same bar, as its progress slot.
 * - `aiMode` paints the bar's track for the AI surface, as well as the label's AI text treatment.
 */
export function progressCell(value: number | null | undefined, opts: ProgressCellOpts = {}): GridCellContent {
  if (value === null || value === undefined) {
    return { ...opts, content: "" };
  }

  return {
    ...opts,
    content: () => (
      // One line tall, so the bar centers on the first line of neighboring text cells.
      <div css={Css.df.aic.w100.h("1lh").$}>
        <ProgressBar value={value} aiMode={opts.aiMode} />
      </div>
    ),
    value,
    cardSlot: cardProgressSlot(value),
  };
}
