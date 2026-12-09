import { Icon } from "src/components/Icon";
import { usePresentationContext } from "src/components/PresentationContext";
import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { Css, Palette } from "src/Css";
import type { NumberFieldType } from "src/inputs/NumberField";
import type { Maybe } from "src/types";
import { getNumberFactor, getNumberFormatOptions } from "src/utils/numberFormat";

/**
 * Shows how a cell's number changed, as an amount and an arrow after the value, i.e. `$12.00 ↑` or `8% ↓`.
 *
 * Give either the `previousValue` to compare against, or the `change` itself when it's already known.
 */
export type CellDelta = {
  /** Whether an increase is good (green) or bad (red). A decrease gets the other color. */
  increaseIsGood: boolean;
  /**
   * How the change shows. Defaults to `"value"`.
   *
   * - `"value"`: in the cell's own format, i.e. `$12.00` for a price.
   * - `"percent"`: as a whole percent, i.e. `8%`. From a `previousValue`, it's the change relative to that value.
   */
  format?: "value" | "percent";
} & (
  | {
      /** The earlier value, in the same units as the cell's value. The delta is hidden when it's missing. */
      previousValue: Maybe<number>;
      change?: never;
    }
  | {
      /**
       * The change itself: in the cell's units (i.e. cents) for `format: "value"`, or a whole percent (`8` for 8%) for
       * `format: "percent"`. The delta is hidden when it's missing.
       */
      change: Maybe<number>;
      previousValue?: never;
    }
);

/** The common cell builder options, plus a sign on positive values. */
export type NumberCellOpts = CellBuilderOpts & {
  /** Shows a `+` on positive values, i.e. `+$12.00` for a change. Zero shows no sign. */
  displayDirection?: boolean;
};

/** The number cell options, plus a delta. */
type DeltaCellOpts = NumberCellOpts & {
  /** Shows the unsigned change and an arrow after the value. Hidden when the change is `0`. */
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
export function numberCell(value: Maybe<number>, opts: NumberCellOpts = {}): GridCellContent {
  return buildNumberCell(value, opts, numberFormatters, "left");
}

/**
 * Builds a body cell for a price in cents, formatted the same way as `NumberField type="cents"` (i.e. `$1,234.56`).
 *
 * Behaves like `numberCell`, except it's always right-aligned and can show a `delta`. A `"value"` delta is also in
 * cents, and shows as i.e. `$12.00 ↑`. The delta is hidden for an empty value, and is never sorted on.
 */
export function priceCell(valueInCents: Maybe<number>, opts: PriceCellOpts = {}): GridCellContent {
  return buildNumberCell(valueInCents, opts, priceFormatters, "right");
}

/**
 * Builds a body cell for a whole percent (i.e. `12` for 12%), formatted the same way as `NumberField type="percent"`.
 *
 * Behaves like `numberCell`, except it's always right-aligned and can show a `delta`. A `"value"` delta is also a
 * whole percent, and shows as i.e. `2% ↑`. The delta is hidden for an empty value, and is never sorted on.
 */
export function percentCell(percent: Maybe<number>, opts: PercentCellOpts = {}): GridCellContent {
  return buildNumberCell(percent, opts, percentFormatters, "right");
}

/**
 * `signed` shows a sign on everything but zero, for `displayDirection`. `factor` turns the stored value (i.e. cents)
 * into what `Intl` formats (i.e. dollars).
 */
type Formatters = { value: Intl.NumberFormat; signed: Intl.NumberFormat; factor: number };

/** The same options as `NumberField` with this `type`. Builders run outside React, so these use the runtime's default locale. */
function formattersFor(type: NumberFieldType | undefined): Formatters {
  const options = getNumberFormatOptions({ type });
  return {
    value: new Intl.NumberFormat(undefined, options),
    // Not `NumberField`'s `displayDirection`, which signs zero too (`+$0.00`).
    signed: new Intl.NumberFormat(undefined, { ...options, signDisplay: "exceptZero" }),
    factor: getNumberFactor(type),
  };
}

const numberFormatters = formattersFor(undefined);
const priceFormatters = formattersFor("cents");
const percentFormatters = formattersFor("percent");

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
  const change = delta && resolveChange(value, delta);
  return {
    ...common,
    ...alignmentOpts,
    // Plain text gets the table's own truncate/wrap handling, so only build JSX when there's a delta.
    content:
      delta && change !== undefined
        ? () => (
            <NumberWithDelta
              text={text}
              changeText={formatChange(change, delta, formatters)}
              isIncrease={change > 0}
              increaseIsGood={delta.increaseIsGood}
            />
          )
        : text,
    value: text,
    sortValue: value,
  };
}

/**
 * The change to show, in the cell's units for `"value"` and as a whole percent for `"percent"`.
 *
 * `undefined` when there's nothing to compare against, nothing changed, or a percent change from `0`.
 */
function resolveChange(value: number, delta: CellDelta): number | undefined {
  const { previousValue, change, format } = delta;
  const resolved = previousValue === undefined ? change : changeFromPrevious(value, previousValue, format);
  return isEmpty(resolved) || resolved === 0 ? undefined : resolved;
}

/** The change from `previousValue`, or `undefined` when it's missing or a percent change would divide by `0`. */
function changeFromPrevious(value: number, previousValue: Maybe<number>, format: CellDelta["format"]): Maybe<number> {
  if (isEmpty(previousValue)) return undefined;
  if (format !== "percent") return value - previousValue;
  if (previousValue === 0) return undefined;
  return ((value - previousValue) / Math.abs(previousValue)) * 100;
}

/** The unsigned change, since the arrow already shows its direction. */
function formatChange(change: number, delta: CellDelta, formatters: Formatters): string {
  const { value, factor } = delta.format === "percent" ? percentFormatters : formatters;
  return value.format(Math.abs(change) / factor);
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
