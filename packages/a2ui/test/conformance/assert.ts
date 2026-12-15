/** A tiny `node:assert` stand-in so the ported upstream adapter harness runs unchanged in a browser. */

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

const deepEq = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => deepEq(x, b[i]));
  }
  if (isObject(a) && isObject(b)) {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && deepEq(a[k], b[k]));
  }
  return false;
};

const show = (v: unknown): string => {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
};

const fail = (message: string): never => {
  throw new Error(message);
};

interface Assert {
  fail(message: string): never;
  ok(value: unknown, message?: string): asserts value;
  equal(actual: unknown, expected: unknown, message?: string): void;
  notEqual(actual: unknown, expected: unknown, message?: string): void;
  deepEqual(actual: unknown, expected: unknown, message?: string): void;
}

export const assert: Assert = {
  fail,
  ok(value: unknown, message?: string): asserts value {
    if (!value) fail(message ?? "expected a truthy value");
  },
  equal(actual, expected, message) {
    if (!Object.is(actual, expected)) fail(`${message ?? "values differ"}: expected ${show(expected)}, got ${show(actual)}`);
  },
  notEqual(actual, expected, message) {
    if (Object.is(actual, expected)) fail(`${message ?? "values should differ"}: both ${show(actual)}`);
  },
  deepEqual(actual, expected, message) {
    if (!deepEq(actual, expected)) fail(`${message ?? "values differ"}: expected ${show(expected)}, got ${show(actual)}`);
  },
};
