/**
 * Guards for agent-supplied strings that reach a URL or CSS sink. A2UI's security model is that no
 * code crosses the wire; a `javascript:` link or a free-form style string would break it.
 */

const ALLOWED_SCHEMES = new Set(["http:", "https:", "mailto:"]);

/**
 * `value` when it is a safe link target: a fragment, a relative reference, or an `http:`, `https:`
 * or `mailto:` URL. Anything else (`javascript:`, `data:`, `vbscript:`, a non-string) is `undefined`,
 * and the caller renders the label without a link.
 */
export const safeHref = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  // Browsers ignore ASCII whitespace and control characters inside a scheme ("java\tscript:").
  const compact = [...value].filter((c) => c.charCodeAt(0) > 0x20 && c.charCodeAt(0) !== 0x7f).join("");
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact);
  if (!scheme) return compact.startsWith("//") ? undefined : value;
  return ALLOWED_SCHEMES.has(scheme[1].toLowerCase() + ":") ? value : undefined;
};

/** `value` when it is one CSS length or percentage (`12px`, `4.5rem`, `50%`, `0`), else `undefined`. */
export const cssLength = (value: unknown): string | undefined => {
  const text = typeof value === "number" ? `${value}px` : value;
  if (typeof text !== "string") return undefined;
  return /^(0|\d+(\.\d+)?(px|rem|em|ch|ex|%|vw|vh|vmin|vmax|svh|lvh|dvh|cqw|cqh))$/.test(text.trim()) ? text.trim() : undefined;
};
