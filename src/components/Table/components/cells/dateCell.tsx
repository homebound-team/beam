import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { dateFormats } from "src/inputs/DateFields/utils";
import type { Maybe, PlainDate } from "src/types";
import { isDefined } from "src/utils/helpers";
import { formatPlainDate, isPlainDate } from "src/utils/plainDate";
import { Temporal } from "temporal-polyfill";

/** The common cell builder options, plus the time zone to take the day in. */
export type DateCellOpts = CellBuilderOpts & {
  /**
   * The IANA time zone to show a `Date` or `ZonedDateTime` in, i.e. `"America/Los_Angeles"` or `"UTC"`. Defaults to
   * the browser's time zone. A `PlainDate` has no time zone, so it always shows as is.
   */
  timeZone?: string;
};

/**
 * Builds a body cell for a date, formatted the same way as `DateField` (i.e. `01/02/20`).
 *
 * - Left-aligned, like `dateColumn`.
 * - Shows the calendar day only. A `Date` or `ZonedDateTime` uses `opts.timeZone`, or the browser's time zone, so a
 *   UTC timestamp from the viewer's evening shows their day, not the next one. A `PlainDate` shows as is.
 * - `null`, `undefined` and an invalid `Date` render the table's `emptyCell` ("-").
 * - `value` (filtering and CSV) is the formatted text, and `sortValue` is the date, so sorting is chronological.
 */
export function dateCell(
  value: Maybe<Date | PlainDate | Temporal.ZonedDateTime>,
  opts: DateCellOpts = {},
): GridCellContent {
  const { timeZone, ...rest } = opts;
  if (!isDefined(value) || (value instanceof Date && Number.isNaN(value.getTime()))) {
    return { ...rest, content: "" };
  }

  const text = formatPlainDate(toPlainDate(value, timeZone), dateFormats.short);
  // Plain text gets the table's own truncate/wrap handling.
  return { ...rest, content: text, value: text, sortValue: value };
}

function toPlainDate(value: Date | PlainDate | Temporal.ZonedDateTime, timeZone: string | undefined): PlainDate {
  if (isPlainDate(value)) return value;
  const zone = timeZone ?? Temporal.Now.timeZoneId();
  const zoned =
    value instanceof Temporal.ZonedDateTime
      ? value.withTimeZone(zone)
      : Temporal.Instant.fromEpochMilliseconds(value.getTime()).toZonedDateTimeISO(zone);
  return zoned.toPlainDate();
}
