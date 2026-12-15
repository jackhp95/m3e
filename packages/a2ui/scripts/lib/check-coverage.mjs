// Coverage check: every tag in the @m3e/web custom-elements manifest must be exactly one of
//   - the primary tag of one catalog component,
//   - folded into one named catalog component, or
//   - excluded, with a reason;
// and nothing in the coverage file may name a tag the manifest does not have. Pure functions, so the
// node:test suite can feed them bad data.

/**
 * @typedef {{ tag: string | null, folds: string[], basic?: boolean }} Entry
 * @typedef {{ components: Record<string, Entry>, excluded: Record<string, string> }} Coverage
 */

/** @param {{ modules?: Array<{ declarations?: any[] }> }} manifest */
export const manifestTags = (manifest) =>
  (manifest.modules ?? []).flatMap((m) => (m.declarations ?? []).filter((d) => d.customElement && d.tagName).map((d) => d.tagName));

/**
 * @param {Coverage} coverage
 * @param {string[]} tags every tag in the manifest
 * @returns {string[]} one message per violation; empty when coverage is exact.
 */
export const checkCoverage = (coverage, tags) => {
  const known = new Set(tags);
  /** @type {Map<string, string[]>} tag -> where it is claimed */
  const claims = new Map();
  const claim = (tag, where) => claims.set(tag, [...(claims.get(tag) ?? []), where]);
  for (const [name, entry] of Object.entries(coverage.components)) {
    if (entry.tag) claim(entry.tag, `component ${name}`);
    for (const f of entry.folds) claim(f, `folded into ${name}`);
  }
  for (const [tag, reason] of Object.entries(coverage.excluded)) {
    claim(tag, "excluded");
  }
  /** @type {string[]} */
  const errors = [];
  for (const [tag, where] of claims) {
    if (!known.has(tag)) errors.push(`${tag} is named (${where.join(", ")}) but is not in the @m3e/web manifest`);
    else if (where.length > 1) errors.push(`${tag} is in more than one place: ${where.join("; ")}`);
  }
  for (const [tag, reason] of Object.entries(coverage.excluded)) {
    if (typeof reason !== "string" || reason.trim() === "") errors.push(`${tag} is excluded without a reason`);
  }
  for (const tag of tags) if (!claims.has(tag)) errors.push(`${tag} is in the manifest but is not a component, folded, or excluded`);
  return [...new Set(errors)];
};

/** @param {Coverage} coverage @returns {{ components: number, folded: number, excluded: number }} */
export const coverageCounts = (coverage) => ({
  components: Object.keys(coverage.components).length,
  folded: Object.values(coverage.components).reduce((n, c) => n + c.folds.length, 0),
  excluded: Object.keys(coverage.excluded).length,
});
