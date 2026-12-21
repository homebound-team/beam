import type { CellBuilderOpts, GridCellContent } from "src/components/Table/components/cell";
import { dateFormats } from "src/inputs/DateFields/utils";
import type { Maybe, PlainDate } from "src/types";
import { isDefined } from "src/utils/helpers";
import { formatPlainDate, isPlainDate } from "src/utils/plainDate";
import { Temporal } from "temporal-polyfill";

/** The common cell builder options, plus the time zone to take the day in and whether to show the time. */
export type DateCellOpts = CellBuilderOpts & {
  /**
   * The IANA time zone to show a `Date` or `ZonedDateTime` in, i.e. `"America/Los_Angeles"` or `"UTC"`. Defaults to
   * the browser's time zone. A `PlainDate` has no time zone, so it always shows as is.
   */
  timeZone?: string;
  /**
   * Shows the time after the date, i.e. `01/02/20 3:30 PM`. When `timeZone` isn't the browser's time zone, the zone
   * follows, i.e. `01/02/20 6:00 PM PST`. A `PlainDate` has no time, so it shows the date only.
   */
  showTime?: boolean;
};

/**
 * Builds a body cell for a date, formatted the same way as `DateField` (i.e. `01/02/20`).
 *
 * - Left-aligned, like `dateColumn`.
 * - Shows the calendar day only, unless `showTime` is set. A `Date` or `ZonedDateTime` uses `opts.timeZone`, or the
 *   browser's time zone, so a timestamp shows the viewer's day. A `PlainDate` shows as is.
 * - `null`, `undefined` and an invalid `Date` render the table's `emptyCell` ("-").
 * - `value` (filtering and CSV) is the formatted text, and `sortValue` is the date, so sorting is chronological.
 */
export function dateCell(
  value: Maybe<Date | PlainDate | Temporal.ZonedDateTime>,
  opts: DateCellOpts = {},
): GridCellContent {
  const { timeZone, showTime, ...rest } = opts;
  if (!isDefined(value) || (value instanceof Date && Number.isNaN(value.getTime()))) {
    return { ...rest, content: "" };
  }

  const text = formatValue(value, timeZone, showTime);
  // Plain text gets the table's own truncate/wrap handling.
  return { ...rest, content: text, value: text, sortValue: value };
}

function formatValue(
  value: Date | PlainDate | Temporal.ZonedDateTime,
  timeZone: string | undefined,
  showTime: boolean | undefined,
): string {
  if (isPlainDate(value)) return formatPlainDate(value, dateFormats.short);

  const browserZone = browserTimeZone();
  const zone = timeZone ?? browserZone;
  const instant =
    value instanceof Temporal.ZonedDateTime
      ? value.toInstant()
      : Temporal.Instant.fromEpochMilliseconds(value.getTime());
  const date = formatPlainDate(instant.toZonedDateTimeISO(zone).toPlainDate(), dateFormats.short);
  if (!showTime) return date;

  // Some engines still put a narrow no-break space (U+202F) before AM/PM. Swap it for a normal space so a typed
  // "3:30 PM" search matches.
  const time = timeFormatterFor(zone, zone !== browserZone)
    .format(instant.epochMilliseconds)
    .replace(/\u202f/g, " ");
  return `${date} ${time}`;
}

// `Temporal.Now.timeZoneId()` builds an `Intl.DateTimeFormat` on every call, so look it up on first use and reuse it.
let cachedBrowserZone: string | undefined;

function browserTimeZone(): string {
  return (cachedBrowserZone ??= Temporal.Now.timeZoneId());
}

/** Forgets the cached browser time zone, so tests can fake a different one. */
export function resetBrowserTimeZone(): void {
  cachedBrowserZone = undefined;
}

// `Intl.DateTimeFormat` is slow to build, and builders run once per cell, so share one per zone.
const timeFormatterCache = new Map<string, Intl.DateTimeFormat>();

/** I.e. `3:30 PM`, or `3:30 PM PST` with `showZone`. */
function timeFormatterFor(timeZone: string, showZone: boolean): Intl.DateTimeFormat {
  const key = `${timeZone}|${showZone}`;
  let formatter = timeFormatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
      timeZoneName: showZone ? "short" : undefined,
    });
    timeFormatterCache.set(key, formatter);
  }
  return formatter;
}
