import { css, html, nothing } from "lit";
import { IconApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/icon";

import { implement, type CatalogComponent, M3eA2uiElement } from "../base";
import { symbolFor } from "../internal/icons";

/**
 * A2UI `Icon`: `m3e-icon` for named icons (Material Symbols ligatures; load the font, or register
 * SVGs with `@m3e/icons`) and an inline SVG for `{ svgPath }`.
 */
export class M3eA2uiIcon extends M3eA2uiElement<typeof IconApi> {
  static readonly tagName = "m3e-a2ui-icon";

  static override styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }
    :host svg {
      width: var(--m3e-icon-size, 24px);
      height: var(--m3e-icon-size, 24px);
      fill: currentColor;
    }
  `;

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const name = props.name as string | { svgPath?: string };
    if (typeof name === "object" && name !== null) {
      return html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d=${name.svgPath ?? ""}></path></svg>`;
    }
    const symbol = symbolFor(String(name));
    return html`<m3e-icon name=${symbol.name} ?filled=${symbol.filled}></m3e-icon>`;
  }
}

export const Icon: CatalogComponent = implement(IconApi, M3eA2uiIcon);
