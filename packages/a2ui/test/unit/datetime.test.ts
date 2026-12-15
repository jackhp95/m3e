import assert from "node:assert/strict";
import { test } from "node:test";

import { fieldType, formatIso, parseIso, resolveKind } from "../../src/internal/datetime.js";

// All expectations below are for one fixed zone with a DST rule: US Mountain (UTC-7 / UTC-6).
process.env.TZ = "America/Denver";

const DATE = resolveKind(true, false);
const TIME = resolveKind(false, true);
const BOTH = resolveKind(true, true);

test("the test zone is America/Denver", () => {
  assert.equal(new Date(2026, 0, 15, 12).getTimezoneOffset(), 420);
  assert.equal(new Date(2026, 6, 15, 12).getTimezoneOffset(), 360);
});

test("resolveKind: date is the default; enableTime alone means time only", () => {
  assert.deepEqual(resolveKind(undefined, undefined), { enableDate: true, enableTime: false });
  assert.deepEqual(resolveKind(undefined, true), { enableDate: false, enableTime: true });
  assert.deepEqual(resolveKind(true, true), { enableDate: true, enableTime: true });
  assert.equal(fieldType(DATE), "date");
  assert.equal(fieldType(TIME), "time");
  assert.equal(fieldType(BOTH), "datetime");
});

test("formats date-only, time-only and date-time (with the local offset)", () => {
  const d = new Date(2026, 11, 15, 9, 30, 5);
  assert.equal(formatIso(d, DATE), "2026-12-15");
  assert.equal(formatIso(d, TIME), "09:30");
  assert.equal(formatIso(d, BOTH), "2026-12-15T09:30:05-07:00");
});

test("the offset follows daylight saving time", () => {
  assert.equal(formatIso(new Date(2026, 6, 4, 18, 0, 0), BOTH), "2026-07-04T18:00:00-06:00");
  assert.equal(formatIso(new Date(2026, 0, 4, 18, 0, 0), BOTH), "2026-01-04T18:00:00-07:00");
});

test("DST spring-forward (2026-03-08): the offset changes between 01:30 and 03:30", () => {
  assert.equal(formatIso(new Date(2026, 2, 8, 1, 30), BOTH), "2026-03-08T01:30:00-07:00");
  assert.equal(formatIso(new Date(2026, 2, 8, 3, 30), BOTH), "2026-03-08T03:30:00-06:00");
  // An explicit-offset instant either side of the jump is one hour apart on the clock, not two.
  const before = parseIso("2026-03-08T01:30:00-07:00")!;
  const after = parseIso("2026-03-08T03:30:00-06:00")!;
  assert.equal(after.getTime() - before.getTime(), 60 * 60 * 1000);
});

test("DST fall-back (2026-11-01): 01:30 happens twice and the offsets tell them apart", () => {
  const first = parseIso("2026-11-01T01:30:00-06:00")!;
  const second = parseIso("2026-11-01T01:30:00-07:00")!;
  assert.equal(second.getTime() - first.getTime(), 60 * 60 * 1000);
  assert.equal(formatIso(first, BOTH), "2026-11-01T01:30:00-06:00");
  assert.equal(formatIso(second, BOTH), "2026-11-01T01:30:00-07:00");
});

test("a local time that does not exist (02:30 on spring-forward day) lands after the gap", () => {
  const skipped = parseIso("2026-03-08T02:30:00")!;
  assert.equal(formatIso(skipped, BOTH), "2026-03-08T03:30:00-06:00");
});

test("parses date-only and time-only values as local", () => {
  const date = parseIso("2026-12-15")!;
  assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()], [2026, 11, 15, 0]);
  const reference = new Date(2026, 5, 1);
  const time = parseIso("14:45", reference)!;
  assert.deepEqual([time.getMonth(), time.getDate(), time.getHours(), time.getMinutes()], [5, 1, 14, 45]);
  assert.equal(parseIso("14:45:30", reference)!.getSeconds(), 30);
});

test("parses date-time with and without an offset", () => {
  const withOffset = parseIso("2026-12-15T09:30:00-07:00")!;
  assert.equal(withOffset.toISOString(), "2026-12-15T16:30:00.000Z");
  const utc = parseIso("2026-12-15T16:30:00Z")!;
  assert.equal(utc.getTime(), withOffset.getTime());
  const compactOffset = parseIso("2026-12-15T16:30:00+0000")!;
  assert.equal(compactOffset.getTime(), withOffset.getTime());
  const noOffset = parseIso("2026-12-15T09:30:00")!;
  assert.equal(noOffset.getTime(), withOffset.getTime(), "no offset means the user's local time");
  assert.equal(parseIso("2026-12-15T09:30")!.getTime(), withOffset.getTime());
});

test("a foreign offset is shown in the user's zone and re-serialised with the local offset", () => {
  const fromTokyo = parseIso("2026-12-16T01:30:00+09:00")!;
  assert.equal(formatIso(fromTokyo, BOTH), "2026-12-15T09:30:00-07:00");
});

test("round trips", () => {
  for (const text of ["2026-12-15", "2026-02-28"]) assert.equal(formatIso(parseIso(text)!, DATE), text);
  for (const text of ["00:00", "23:59", "09:05"]) assert.equal(formatIso(parseIso(text)!, TIME), text);
  for (const text of ["2026-12-15T09:30:00-07:00", "2026-07-04T18:00:00-06:00"]) {
    assert.equal(formatIso(parseIso(text)!, BOTH), text);
  }
});

test("rejects empty, malformed and impossible values", () => {
  for (const bad of ["", "   ", undefined, null, "tomorrow", "2026-13-01", "2026-02-31", "25:00x", "2026-12-15T9:30"]) {
    assert.equal(parseIso(bad as string | undefined), null, String(bad));
  }
});
