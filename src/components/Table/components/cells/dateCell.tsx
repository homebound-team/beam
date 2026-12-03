import type { GridCellContent } from "src/components/Table/components/cell";
import { dateFormats } from "src/inputs/DateFields/utils";
import type { PlainDate } from "src/types";
import { isDefined } from "src/utils/helpers";
import { formatPlainDate, isPlainDate, jsDateToPlainDate } from "src/utils/plainDate";
import { Temporal } from "temporal-polyfill";

/** How a `dateCell` shows its date. */
export type DateCellFormat = "short" | "medium" | "long";

export type DateCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "aiMode" | "cardSlot"> & {
  /**
   * - `short`: `01/02/20`, the same as `DateField`
   * - `medium`: `Jan 2, 2020`
   * - `long`: `January 2, 2020`
   * @default "short"
   */
  format?: DateCellFormat;
};

/**
 * Builds a body cell for a date, formatted the same way as `DateField` (i.e. `01/02/20`) unless `format` is passed.
 *
 * - Left-aligned, like `dateColumn`.
 * - Shows the calendar day only: a `Date` in the local time zone, a `ZonedDateTime` in its own time zone.
 * - `null`, `undefined` and an invalid `Date` render the table's `emptyCell` ("-").
 * - `value` (filtering and CSV) is the formatted text, and `sortValue` is the date, so sorting is chronological.
 */
export function dateCell(
  value: Date | PlainDate | Temporal.ZonedDateTime | null | undefined,
  opts: DateCellOpts = {},
): GridCellContent {
  const { format = "short", ...common } = opts;

  if (!isDefined(value) || (value instanceof Date && Number.isNaN(value.getTime()))) {
    return { ...common, content: "" };
  }

  const text = formatters[format](toPlainDate(value));
  // Plain text gets the table's own truncate/wrap handling.
  return { ...common, content: text, value: text, sortValue: value };
}

function toPlainDate(value: Date | PlainDate | Temporal.ZonedDateTime): PlainDate {
  if (isPlainDate(value)) return value;
  if (value instanceof Temporal.ZonedDateTime) return value.toPlainDate();
  return jsDateToPlainDate(value);
}

const formatters: Record<DateCellFormat, (date: PlainDate) => string> = {
  short: (date) => formatPlainDate(date, dateFormats.short),
  medium: (date) => date.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric" }),
  long: (date) => date.toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric" }),
};
