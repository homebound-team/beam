import { Icon } from "src/components/Icon";
import { usePresentationContext } from "src/components/PresentationContext";
import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { Css, Palette } from "src/Css";
import type { NumberFieldType } from "src/inputs/NumberField";
import type { Maybe } from "src/types";
import { getNumberFactor, getNumberFormatOptions } from "src/utils/numberFormat";

/**
 * Shows how a cell's number changed, as an unsigned amount and an arrow after the value, i.e. `$12.00 ↑` or `8% ↓`.
 *
 * The cell doesn't work out the change itself: from an earlier value, pass `value - previousValue`, or the percent
 * change with `percentChange`.
 */
export type CellDelta = {
  /**
   * The change, in the cell's own units (i.e. cents for a price), or a whole percent (`8` for 8%) with `percentChange`.
   * The delta is hidden when it's missing, or shows as zero once rounded (i.e. `0.3` with no decimal places).
   */
  change: Maybe<number>;
  /** Whether an increase is good (green) or bad (red). A decrease gets the other color. */
  increaseIsGood: boolean;
  /** Whether `change` is a percent change, shown as i.e. `8%`, rather than in the cell's own units. */
  percentChange?: boolean;
  /** Decimal places for a `percentChange`, i.e. `1` for `0.3%`. Defaults to whole percents. */
  numFractionDigits?: number;
};

/** The common cell builder options, plus a sign on positive values. */
export type NumberCellOpts = CellBuilderOpts & {
  /** Shows a `+` on positive values, i.e. `+$12.00` for a change. Zero shows no sign. */
  displayDirection?: boolean;
};

/** The number cell options, plus a delta. */
type DeltaCellOpts = NumberCellOpts & {
  /** Shows the unsigned change and an arrow after the value. Hidden when there's no change to show. */
  delta?: CellDelta;
};
export type PriceCellOpts = DeltaCellOpts;
export type PercentCellOpts = DeltaCellOpts & {
  /** Decimal places, the same as `NumberField`'s, i.e. `1` for `12.5%`. Defaults to whole percents. */
  numFractionDigits?: number;
};

/**
 * Builds a body cell for a plain number, formatted the same way as `NumberField` (i.e. `1,234.5`).
 *
 * - Left-aligned; money and percentages (`priceCell`, `percentCell`) are the right-aligned cells.
 * - Flexible rows wrap the text; fixed rows truncate it to one line.
 * - `null`, `undefined` and `NaN` render the table's `emptyCell` ("-").
 * - `value` (filtering and CSV) is the formatted text, and `sortValue` is the number, so sorting is numeric.
 */
export function numberCell(value: Maybe<number>, opts: NumberCellOpts = {}): GridCellContent {
  return buildNumberCell(value, opts, formattersFor(undefined), "left");
}

/**
 * Builds a body cell for a price in cents, formatted the same way as `NumberField type="cents"` (i.e. `$1,234.56`).
 *
 * Behaves like `numberCell`, except it's always right-aligned and can show a `delta`. A `delta` change is also in
 * cents unless it's a `percentChange`, and shows as i.e. `$12.00 ↑`. The delta is never sorted on.
 */
export function priceCell(valueInCents: Maybe<number>, opts: PriceCellOpts = {}): GridCellContent {
  return buildNumberCell(valueInCents, opts, formattersFor("cents"), "right");
}

/**
 * Builds a body cell for a whole percent (i.e. `12` for 12%), formatted the same way as `NumberField type="percent"`.
 *
 * Behaves like `numberCell`, except it's always right-aligned and can show a `delta`. A `delta` change is also a
 * whole percent (i.e. percentage points), and shows as i.e. `2% ↑`, with the cell's own decimal places. The delta is
 * never sorted on.
 */
export function percentCell(percent: Maybe<number>, opts: PercentCellOpts = {}): GridCellContent {
  const { numFractionDigits, ...rest } = opts;
  const formatters = formattersFor("percent", numFractionDigits);
  return buildNumberCell(percent, rest, formatters, "right");
}

/**
 * `signed` shows a sign on everything but zero, for `displayDirection`. `factor` turns the stored value (i.e. cents)
 * into what `Intl` formats (i.e. dollars).
 */
type Formatters = {
  value: Intl.NumberFormat;
  signed: Intl.NumberFormat;
  factor: number;
};

// `Intl.NumberFormat` is slow to build, and builders run once per cell, so share one per format.
const formatterCache = new Map<string, Formatters>();

/** The same options as `NumberField` with this `type`. Builders run outside React, so these use the runtime's default locale. */
function formattersFor(type: NumberFieldType | undefined, numFractionDigits?: number): Formatters {
  const key = `${type}:${numFractionDigits}`;
  const cached = formatterCache.get(key);
  if (cached) return cached;
  const options = getNumberFormatOptions({ type, numFractionDigits });
  const formatters = {
    value: new Intl.NumberFormat(undefined, options),
    // Not `NumberField`'s `displayDirection`, which signs zero too (`+$0.00`).
    signed: new Intl.NumberFormat(undefined, { ...options, signDisplay: "exceptZero" }),
    factor: getNumberFactor(type),
  };
  formatterCache.set(key, formatters);
  return formatters;
}

/** The empty check, formatting, sort value and (for price and percent) delta shared by the number cells. */
function buildNumberCell(
  value: Maybe<number>,
  opts: DeltaCellOpts,
  formatters: Formatters,
  alignment: "left" | "right",
): GridCellContent {
  const { delta, displayDirection, ...common } = opts;
  // Left is the default, so leave it unset and let a column's `align` still apply.
  const alignmentOpts = alignment === "right" ? { alignment } : {};

  if (isEmpty(value)) {
    return { ...common, ...alignmentOpts, content: "" };
  }

  const text = (displayDirection ? formatters.signed : formatters.value).format(value / formatters.factor);
  const change = delta && formatChange(delta, formatters);
  return {
    ...common,
    ...alignmentOpts,
    // Plain text gets the table's own truncate/wrap handling, so only build JSX when there's a delta.
    content:
      delta && change
        ? () => (
            <NumberWithDelta
              text={text}
              changeText={change.text}
              isIncrease={change.isIncrease}
              increaseIsGood={delta.increaseIsGood}
            />
          )
        : text,
    value: text,
    sortValue: value,
  };
}

/**
 * The unsigned change, since the arrow already shows its direction.
 *
 * `undefined` when there's no change, or it rounds to zero (i.e. `0.3` as a whole percent), since `0% ↑` would claim a
 * direction the text doesn't show.
 */
function formatChange(delta: CellDelta, formatters: Formatters): { text: string; isIncrease: boolean } | undefined {
  const { change, percentChange, numFractionDigits } = delta;
  if (isEmpty(change)) return undefined;
  const { value: format, factor } = percentChange ? formattersFor("percent", numFractionDigits) : formatters;
  const text = format.format(Math.abs(change) / factor);
  return text === format.format(0) ? undefined : { text, isIncrease: change > 0 };
}

function isEmpty(value: Maybe<number>): value is null | undefined {
  return value === null || value === undefined || Number.isNaN(value);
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
      <span css={Css.mw0.if(fixed).truncate.else.ovwa.$} title={fixed ? text : undefined}>
        {text}
      </span>
      <span css={Css.df.aic.gapPx(2).fs0.color(isGood ? Palette.Green700 : Palette.Red600).$}>
        {changeText}
        {/* The amount is unsigned and `Icon` is aria-hidden, so screen readers need the direction spelled out. */}
        <span css={Css.visuallyHidden.$}>{isIncrease ? " increase" : " decrease"}</span>
        <Icon icon={isIncrease ? "arrowUp" : "arrowDown"} inc={2} />
      </span>
    </span>
  );
}
