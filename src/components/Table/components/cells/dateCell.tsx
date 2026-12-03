import type { GridCellContent } from "src/components/Table/components/cell";
import { dateFormats } from "src/inputs/DateFields/utils";
import type { PlainDate } from "src/types";
import { isDefined } from "src/utils/helpers";
import { formatPlainDate, isPlainDate, jsDateToPlainDate } from "src/utils/plainDate";
import { Temporal } from "temporal-polyfill";

export type DateCellOpts = Pick<GridCellContent, "tooltip" | "sticky" | "colspan" | "css" | "aiMode" | "cardSlot">;

/**
 * Builds a body cell for a date, formatted the same way as `DateField` (i.e. `01/02/20`).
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
  if (!isDefined(value) || (value instanceof Date && Number.isNaN(value.getTime()))) {
    return { ...opts, content: "" };
  }

  const text = formatPlainDate(toPlainDate(value), dateFormats.short);
  // Plain text gets the table's own truncate/wrap handling.
  return { ...opts, content: text, value: text, sortValue: value };
}

function toPlainDate(value: Date | PlainDate | Temporal.ZonedDateTime): PlainDate {
  if (isPlainDate(value)) return value;
  if (value instanceof Temporal.ZonedDateTime) return value.toPlainDate();
  return jsDateToPlainDate(value);
}
