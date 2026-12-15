import assert from "node:assert/strict";
import { test } from "node:test";

import { cssLength, safeHref } from "../../src/internal/safe.js";

test("safeHref keeps fragments, relative references and http(s)/mailto URLs", () => {
  for (const ok of ["#intro", "page.html", "/docs/a", "?q=1", "https://example.com/x", "http://e.org", "mailto:a@b.c", "HTTPS://E.COM"]) {
    assert.equal(safeHref(ok), ok, ok);
  }
});

test("safeHref rejects script, data and protocol-relative targets, including obfuscated schemes", () => {
  for (const bad of ["javascript:alert(1)", "JavaScript:alert(1)", " java\tscript:x", "java\nscript:x", "data:text/html,<b>", "vbscript:x", "//evil.example/x", "file:///etc/passwd", 42, null, undefined]) {
    assert.equal(safeHref(bad), undefined, String(bad));
  }
});

test("cssLength accepts one length or percentage and nothing else", () => {
  assert.equal(cssLength("12px"), "12px");
  assert.equal(cssLength(" 4.5rem "), "4.5rem");
  assert.equal(cssLength("50%"), "50%");
  assert.equal(cssLength("0"), "0");
  assert.equal(cssLength(16), "16px");
  for (const bad of ["10px;position:fixed", "calc(1px)", "red", "url(x)", "1e3px", "-1px", "", {}, undefined]) {
    assert.equal(cssLength(bad), undefined, String(bad));
  }
});
