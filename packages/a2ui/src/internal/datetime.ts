/**
 * A2UI `DateTimeInput` values are ISO 8601 strings. This module converts them to and from the
 * `Date` objects `m3e-date-field` works with, using the user's local time zone.
 *
 * - date only  → `YYYY-MM-DD`
 * - time only  → `HH:mm`
 * - date+time  → `YYYY-MM-DDTHH:mm:ss±HH:MM` (the local UTC offset at that instant)
 *
 * Incoming values are accepted with or without an offset (and `Z`); a value without an offset is
 * read as local time.
 */

export interface DateTimeKind {
  readonly enableDate: boolean;
  readonly enableTime: boolean;
}

const pad = (n: number, width = 2): string => String(Math.trunc(Math.abs(n))).padStart(width, "0");

/** Formats the local UTC offset of `date` as `±HH:MM`. */
export const formatOffset = (date: Date): string => {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes < 0 ? "-" : "+";
  return `${sign}${pad(minutes / 60)}:${pad(minutes % 60)}`;
};

const formatDatePart = (date: Date): string =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const formatTimePart = (date: Date): string => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Serialises `date` for an A2UI data model, in the user's local time zone. */
export const formatIso = (date: Date, kind: DateTimeKind): string => {
  if (kind.enableDate && kind.enableTime) {
    return `${formatDatePart(date)}T${formatTimePart(date)}:${pad(date.getSeconds())}${formatOffset(date)}`;
  }
  return kind.enableTime ? formatTimePart(date) : formatDatePart(date);
};

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i;

const localDate = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0): Date | null => {
  const date = new Date(y, mo - 1, d, h, mi, s);
  // Reject overflow such as 2026-02-31, which `Date` would silently roll into March.
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
};

/**
 * Parses an A2UI date/time string. `referenceDay` supplies the calendar day for time-only values.
 * Returns `null` for empty or malformed input.
 */
export const parseIso = (value: string | undefined | null, referenceDay: Date = new Date()): Date | null => {
  const text = (value ?? "").trim();
  if (!text) return null;

  const date = DATE.exec(text);
  if (date) return localDate(+date[1], +date[2], +date[3]);

  const time = TIME.exec(text);
  if (time) {
    return localDate(
      referenceDay.getFullYear(),
      referenceDay.getMonth() + 1,
      referenceDay.getDate(),
      +time[1],
      +time[2],
      +(time[3] ?? 0),
    );
  }

  const dateTime = DATE_TIME.exec(text);
  if (!dateTime) return null;
  const [, y, mo, d, h, mi, s = "0", zone] = dateTime;
  if (!zone) return localDate(+y, +mo, +d, +h, +mi, +s);
  const offset = /^z$/i.test(zone) ? "Z" : zone.length === 5 ? `${zone.slice(0, 3)}:${zone.slice(3)}` : zone;
  const instant = new Date(`${y}-${mo}-${d}T${h}:${mi}:${pad(+s)}${offset}`);
  return Number.isNaN(instant.getTime()) ? null : instant;
};

/** Narrows a pair of `enableDate`/`enableTime` flags to a concrete kind (date is the default). */
export const resolveKind = (enableDate: boolean | undefined, enableTime: boolean | undefined): DateTimeKind => {
  const time = enableTime ?? false;
  return { enableDate: enableDate ?? !time, enableTime: time };
};

/** The `m3e-date-field` `type` for a kind. */
export const fieldType = (kind: DateTimeKind): "date" | "time" | "datetime" =>
  kind.enableDate && kind.enableTime ? "datetime" : kind.enableTime ? "time" : "date";
