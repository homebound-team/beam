import { ProgressBar } from "src/components/ProgressBar";
import { cardProgressSlot } from "src/components/Table/cardSlots";
import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { CenterOnFirstLine } from "src/components/Table/components/cells/CenterOnFirstLine";
import type { Maybe } from "src/types";

/** The card always shows the bar in its progress slot, so there's no `cardSlot`. */
export type ProgressCellOpts = Omit<CellBuilderOpts, "cardSlot">;

/**
 * Builds a body cell showing a `ProgressBar` with its % label.
 *
 * - `value` is a percentage from 0 to 100; `ProgressBar` clamps anything outside that range.
 * - `null` and `undefined` render the table's `emptyCell` ("-").
 * - `value` is the number, so sorting, filtering and CSV use it.
 * - The card always shows the same bar, as its progress slot.
 * - `aiMode` paints the bar's track for the AI surface, as well as the label's AI text treatment.
 */
export function progressCell(value: Maybe<number>, opts: ProgressCellOpts = {}): GridCellContent {
  if (value === null || value === undefined) {
    return { ...opts, content: "" };
  }

  return {
    ...opts,
    content: () => (
      <CenterOnFirstLine fill>
        <ProgressBar value={value} aiMode={opts.aiMode} />
      </CenterOnFirstLine>
    ),
    value,
    cardSlot: cardProgressSlot(value),
  };
}
