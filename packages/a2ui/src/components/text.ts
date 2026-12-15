import { css, html, nothing, type PropertyValues } from "lit";
import { markdown } from "@a2ui/web_core/universal";
import { TextApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/heading";

import { implement, type CatalogComponent, M3eA2uiElement } from "../base";
import { renderM3eMarkdown } from "../markdown";

/** A2UI `Text`: Markdown rendered with M3E typography tokens; headings are `m3e-heading`. */
export class M3eA2uiText extends M3eA2uiElement<typeof TextApi> {
  static readonly tagName = "m3e-a2ui-text";

  static override styles = css`
    :host {
      display: block;
      color: inherit;
      font-size: var(--md-sys-typescale-body-medium-font-size, 0.875rem);
      font-weight: var(--md-sys-typescale-body-medium-font-weight, 400);
      line-height: var(--md-sys-typescale-body-medium-line-height, 1.25rem);
      letter-spacing: var(--md-sys-typescale-body-medium-tracking, normal);
    }
    :host([variant="caption"]) {
      font-size: var(--md-sys-typescale-body-small-font-size, 0.75rem);
      line-height: var(--md-sys-typescale-body-small-line-height, 1rem);
      color: var(--md-sys-color-on-surface-variant, inherit);
    }
    /* The markdown directive paints the raw source first; keep its layout but never show it. */
    :host .no-markdown-renderer {
      visibility: hidden;
    }
    :host p {
      margin: 0;
    }
    :host p + p,
    :host ul,
    :host ol,
    :host m3e-heading {
      margin-block-start: 0.5em;
    }
    :host m3e-heading {
      display: block;
    }
  `;

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.setAttribute("variant", this.controller.props?.variant ?? "body");
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return html`${markdown(String(props.text ?? ""), renderM3eMarkdown)}`;
  }
}

export const Text: CatalogComponent = implement(TextApi, M3eA2uiText);
