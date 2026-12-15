import { css, html, nothing } from "lit";
import "@m3e/web/badge";
import "@m3e/web/callout";
import "@m3e/web/loading-indicator";
import "@m3e/web/progress-indicator";
import "@m3e/web/shape";
import "@m3e/web/skeleton";
import "@m3e/web/core";
import "@m3e/web/theme";

import { bind, icon, Part, partStyles, tagFor } from "./kit";
import { cssLength } from "../internal/safe";

const inline = [partStyles, css`:host { display: inline-block; }`];

/** `Badge`: `m3e-badge` carrying a short text or count. */
export class M3eA2uiBadge extends Part {
  static readonly tagName = tagFor("Badge");
  static override primary = "m3e-badge";
  static override styles = inline;

  protected override render() {
    const p = this.p;
    return html`<m3e-badge ${bind(p, ["text"])}>${p.text}</m3e-badge>`;
  }
}

/** `Callout`: `m3e-callout` with an optional icon and title. */
export class M3eA2uiCallout extends Part {
  static readonly tagName = tagFor("Callout");
  static override primary = "m3e-callout";

  protected override render() {
    const p = this.p;
    return html`<m3e-callout ${bind(p, ["text", "label", "icon"])}>
      ${icon(p.icon, "icon")}${p.label ? html`<span slot="label">${p.label}</span>` : nothing}${p.text}
    </m3e-callout>`;
  }
}

/** `Skeleton`: `m3e-skeleton` sized by `width` and `height`. */
export class M3eA2uiSkeleton extends Part {
  static readonly tagName = tagFor("Skeleton");
  static override primary = "m3e-skeleton";

  protected override render() {
    const p = this.p;
    // Only plain CSS lengths reach the style attribute: an agent string must not inject declarations.
    const width = cssLength(p.width);
    const height = cssLength(p.height);
    const size = [width ? `width:${width}` : "", height ? `height:${height}` : ""].filter(Boolean).join(";");
    return html`<m3e-skeleton ${bind(p, ["width", "height"])} style=${size || nothing} aria-hidden="true"></m3e-skeleton>`;
  }
}

/** `LoadingIndicator`: `m3e-loading-indicator`, named by `label`. */
export class M3eA2uiLoadingIndicator extends Part {
  static readonly tagName = tagFor("LoadingIndicator");
  static override primary = "m3e-loading-indicator";
  static override styles = inline;

  protected override render() {
    const p = this.p;
    return html`<m3e-loading-indicator ${bind(p, ["label"])} role="progressbar" aria-label=${p.label ?? nothing}></m3e-loading-indicator>`;
  }
}

/** `Progress`: linear by default, circular when `circular`; indeterminate while `value` is absent. */
export class M3eA2uiProgress extends Part {
  static readonly tagName = tagFor("Progress");
  static override primary = "m3e-linear-progress-indicator, m3e-circular-progress-indicator";

  protected override render() {
    const p = this.p;
    const max = typeof p.max === "number" && p.max > 0 ? p.max : 1;
    const known = typeof p.value === "number";
    const common = { label: p.label ?? nothing };
    return p.circular === true
      ? html`<m3e-circular-progress-indicator
          ${bind(p, ["value", "max", "circular", "label", "bufferValue"])}
          role="progressbar"
          aria-label=${common.label}
          .max=${max}
          .value=${known ? p.value : 0}
          ?indeterminate=${!known}
        ></m3e-circular-progress-indicator>`
      : html`<m3e-linear-progress-indicator
          ${bind(p, ["value", "max", "circular", "label"])}
          role="progressbar"
          aria-label=${common.label}
          .max=${max}
          .value=${known ? p.value : 0}
          mode=${known ? "determinate" : "indeterminate"}
        ></m3e-linear-progress-indicator>`;
  }
}

/** `Shape`: `m3e-shape` clipping its child. */
export class M3eA2uiShape extends Part {
  static readonly tagName = tagFor("Shape");
  static override primary = "m3e-shape";
  static override styles = inline;

  protected override render() {
    const p = this.p;
    return html`<m3e-shape ${bind(p, ["child"])}>${this.kid(p.child)}</m3e-shape>`;
  }
}

/** `ThemeIcon`: `m3e-theme-icon` previewing a colour theme. */
export class M3eA2uiThemeIcon extends Part {
  static readonly tagName = tagFor("ThemeIcon");
  static override primary = "m3e-theme-icon";
  static override fallback = "Theme preview";
  static override styles = inline;

  protected override render() {
    return html`<m3e-theme-icon ${bind(this.p, ["label"])} aria-label=${this.p.label ?? nothing}></m3e-theme-icon>`;
  }
}

/** `TextHighlight`: `m3e-text-highlight` marking where `term` occurs in `text`. */
export class M3eA2uiTextHighlight extends Part {
  static readonly tagName = tagFor("TextHighlight");
  static override primary = "m3e-text-highlight";
  static override styles = inline;

  protected override render() {
    const p = this.p;
    return html`<m3e-text-highlight ${bind(p, ["text"])} .term=${p.term ?? ""}>${p.text}</m3e-text-highlight>`;
  }
}

/** `TextOverflow`: `m3e-text-overflow` truncating its child with an ellipsis. */
export class M3eA2uiTextOverflow extends Part {
  static readonly tagName = tagFor("TextOverflow");
  static override primary = "m3e-text-overflow";
  static override styles = [partStyles, css`:host { min-width: 0; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-text-overflow>${this.kid(p.child)}</m3e-text-overflow>`;
  }
}

export const displayElements = {
  Badge: M3eA2uiBadge,
  Callout: M3eA2uiCallout,
  Skeleton: M3eA2uiSkeleton,
  LoadingIndicator: M3eA2uiLoadingIndicator,
  Progress: M3eA2uiProgress,
  Shape: M3eA2uiShape,
  ThemeIcon: M3eA2uiThemeIcon,
  TextHighlight: M3eA2uiTextHighlight,
  TextOverflow: M3eA2uiTextOverflow,
};
