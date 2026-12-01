import { Icon } from "src/components/Icon";
import { usePresentationContext } from "src/components/PresentationContext";
import type { GridCellContent } from "src/components/Table/components/cell";
import { Css, Palette } from "src/Css";
import type { NumberFieldType } from "src/inputs/NumberField";
import { getNumberFactor, getNumberFormatOptions } from "src/utils/numberFormat";

/** Compares a cell's number with an earlier one, e.g. the last revision, and shows the change. */
export type CellDelta = {
  /** The earlier value, in the same units as the cell's value. The delta is hidden when it's missing. */
  previousValue: number | null | undefined;
  /** Whether an increase is good (green) or bad (red). A decrease gets the other color. */
  increaseIsGood: boolean;
};

export type NumberCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "aiMode" | "cardSlot">;

/** `numberCell`'s options, plus a delta. */
type DeltaCellOpts = NumberCellOpts & {
  /** Shows an arrow and the signed change from `previousValue` after the value, in the same format. Hidden when it's `0`. */
  delta?: CellDelta;
};
export type PriceCellOpts = DeltaCellOpts;
export type PercentCellOpts = DeltaCellOpts;

/**
 * Builds a body cell for a plain number, formatted the same way as `NumberField` (i.e. `1,234.5`).
 *
 * - Left-aligned; money and percentages (`priceCell`, `percentCell`) are the right-aligned cells.
 * - Flexible rows wrap the text; fixed rows truncate it to one line.
 * - `null`, `undefined` and `NaN` render the table's `emptyCell` ("-").
 * - `value` (filtering and CSV) is the formatted text, and `sortValue` is the number, so sorting is numeric.
 */
export function numberCell(value: number | null | undefined, opts: NumberCellOpts = {}): GridCellContent {
  return buildNumberCell(value, opts, numberFormatters, "left");
}

/**
 * Builds a body cell for a price in cents, formatted the same way as `NumberField type="cents"` (i.e. `$1,234.56`).
 *
 * Behaves like `numberCell`, except it's always right-aligned and can show a `delta`. `delta.previousValue` is also in
 * cents, and the change shows as i.e. `+$12.00`. The delta is hidden for an empty value, and is never sorted on.
 */
export function priceCell(valueInCents: number | null | undefined, opts: PriceCellOpts = {}): GridCellContent {
  return buildNumberCell(valueInCents, opts, priceFormatters, "right");
}

/**
 * Builds a body cell for a whole percent (i.e. `12` for 12%), formatted the same way as `NumberField type="percent"`.
 *
 * Behaves like `numberCell`, except it's always right-aligned and can show a `delta`. `delta.previousValue` is also a
 * whole percent, and the change shows as i.e. `+2%`. The delta is hidden for an empty value, and is never sorted on.
 */
export function percentCell(percent: number | null | undefined, opts: PercentCellOpts = {}): GridCellContent {
  return buildNumberCell(percent, opts, percentFormatters, "right");
}

/** `factor` turns the stored value (i.e. cents) into what `Intl` formats (i.e. dollars). */
type Formatters = { value: Intl.NumberFormat; delta: Intl.NumberFormat; factor: number };

/** The same options as `NumberField` with this `type`. Builders run outside React, so these use the runtime's default locale. */
function formattersFor(type: NumberFieldType | undefined): Formatters {
  return {
    value: new Intl.NumberFormat(undefined, getNumberFormatOptions({ type })),
    delta: new Intl.NumberFormat(undefined, getNumberFormatOptions({ type, displayDirection: true })),
    factor: getNumberFactor(type),
  };
}

const numberFormatters = formattersFor(undefined);
const priceFormatters = formattersFor("cents");
const percentFormatters = formattersFor("percent");

/** The empty check, formatting, sort value and (for price and percent) delta shared by the number cells. */
function buildNumberCell(
  value: number | null | undefined,
  opts: DeltaCellOpts,
  formatters: Formatters,
  alignment: "left" | "right",
): GridCellContent {
  const { delta, ...common } = opts;
  const { factor } = formatters;
  // Left is the default, so leave it unset and let a column's `align` still apply.
  const alignmentOpts = alignment === "right" ? { alignment } : {};

  if (value === null || value === undefined || Number.isNaN(value)) {
    return { ...common, ...alignmentOpts, content: "" };
  }

  const text = formatters.value.format(value / factor);
  const previousValue = delta?.previousValue;
  // `undefined` when there's nothing to compare against, or nothing changed.
  const change =
    previousValue === null || previousValue === undefined || Number.isNaN(previousValue) || value === previousValue
      ? undefined
      : value - previousValue;
  return {
    ...common,
    ...alignmentOpts,
    // Plain text gets the table's own truncate/wrap handling, so only build JSX when there's a delta.
    content:
      delta && change !== undefined
        ? () => (
            <NumberWithDelta
              text={text}
              changeText={formatters.delta.format(change / factor)}
              isIncrease={change > 0}
              increaseIsGood={delta.increaseIsGood}
            />
          )
        : text,
    value: text,
    sortValue: value,
  };
}

type NumberWithDeltaProps = {
  text: string;
  changeText: string;
  isIncrease: boolean;
  increaseIsGood: boolean;
};

/**
 * Fixed rows keep the delta inline and truncate the number.
 *
 * Flexible rows drop the delta onto the next line when both don't fit, since numbers have no break points and would
 * otherwise overflow under the delta. A number wider than the whole column breaks mid-number as a last resort.
 */
function NumberWithDelta({ text, changeText, isIncrease, increaseIsGood }: NumberWithDeltaProps) {
  const { wrap } = usePresentationContext();
  const fixed = wrap === false;
  const isGood = isIncrease === increaseIsGood;

  return (
    // Delta cells are right-aligned, so a wrapped delta stays on the right edge too.
    <span css={Css.df.cg1.mw0.maxw100.jcfe.if(!fixed).fww.$}>
      <span css={Css.mw0.if(fixed).truncate.else.add("overflowWrap", "anywhere").$} title={fixed ? text : undefined}>
        {text}
      </span>
      <span css={Css.df.aic.gapPx(2).fs0.color(isGood ? Palette.Green700 : Palette.Red600).$}>
        <Icon icon={isIncrease ? "arrowUp" : "arrowDown"} inc={2} />
        {changeText}
      </span>
    </span>
  );
}
