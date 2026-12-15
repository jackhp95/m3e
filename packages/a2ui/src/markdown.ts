import type { MarkdownRenderer } from "@a2ui/web_core";
import { renderMarkdown } from "@a2ui/markdown-it";

/** `# …` to `###### …` → the `m3e-heading` that draws it. */
const HEADINGS: Readonly<Record<string, { level: number; variant: string; size: string }>> = {
  H1: { level: 1, variant: "headline", size: "large" },
  H2: { level: 2, variant: "headline", size: "medium" },
  H3: { level: 3, variant: "headline", size: "small" },
  H4: { level: 4, variant: "title", size: "large" },
  H5: { level: 5, variant: "title", size: "medium" },
  H6: { level: 6, variant: "title", size: "small" },
};

/**
 * Swaps the `<h1>`–`<h6>` of already-sanitised Markdown HTML for `<m3e-heading>`.
 *
 * Only tag names change (attributes on a heading, if any survived sanitising, are dropped), so this
 * cannot reintroduce anything `@a2ui/markdown-it`'s DOMPurify pass removed.
 */
export const toM3eHeadings = (html: string): string => {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const heading of Array.from(template.content.querySelectorAll("h1,h2,h3,h4,h5,h6"))) {
    const spec = HEADINGS[heading.tagName];
    const replacement = document.createElement("m3e-heading");
    replacement.setAttribute("level", String(spec.level));
    replacement.setAttribute("variant", spec.variant);
    replacement.setAttribute("size", spec.size);
    replacement.append(...Array.from(heading.childNodes));
    heading.replaceWith(replacement);
  }
  return template.innerHTML;
};

/** The Markdown renderer `Text` uses: `@a2ui/markdown-it` (sanitised) with headings drawn by M3E. */
export const renderM3eMarkdown: MarkdownRenderer = async (value, options) =>
  toM3eHeadings(await renderMarkdown(value, options));
