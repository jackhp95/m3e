import { css, html, nothing } from "lit";
import { ButtonApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/button";

import { implement, type CatalogComponent, M3eA2uiElement } from "../base";

const VARIANT: Readonly<Record<string, string>> = {
  primary: "filled",
  default: "tonal",
  borderless: "text",
};

/**
 * A2UI `Button`: `m3e-button` (`primary` → filled, `default` → tonal, `borderless` → text). It is
 * disabled while the button's `@checks` fail.
 */
export class M3eA2uiButton extends M3eA2uiElement<typeof ButtonApi> {
  static readonly tagName = "m3e-a2ui-button";

  static override styles = css`
    :host {
      display: inline-block;
    }
  `;

  private readonly content = new MutationObserver(() => this.requestUpdate());

  override connectedCallback(): void {
    super.connectedCallback();
    // A child Icon renders after the button does; re-evaluate the fallback name when it arrives.
    this.content.observe(this, { childList: true, subtree: true });
  }

  override disconnectedCallback(): void {
    this.content.disconnect();
    super.disconnectedCallback();
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const disabled = props.isValid === false;
    return html`<m3e-button
      variant=${VARIANT[props.variant ?? "default"] ?? "tonal"}
      ?disabled=${disabled}
      @click=${() => {
        if (!disabled) props.action?.();
      }}
      >${props.child ? this.renderNode(props.child) : nothing}</m3e-button
    >`;
  }

  protected override accessibilityTarget(): Element | null {
    return this.querySelector("m3e-button");
  }

  /**
   * A button whose only content is an `Icon` has no text to name it; name it from the icon
   * (`skip_previous` → "Skip previous"). A button with text is named by that text.
   */
  protected override fallbackName(): string | undefined {
    const button = this.querySelector("m3e-button");
    if (!button || (button.textContent ?? "").replace(/\s+/g, "") !== "") return undefined;
    const names = Array.from(button.querySelectorAll("m3e-icon[name]"), (icon) => icon.getAttribute("name") ?? "");
    const text = names.join(" ").replace(/[_\s]+/g, " ").trim();
    return text === "" ? undefined : text.charAt(0).toUpperCase() + text.slice(1);
  }
}

export const Button: CatalogComponent = implement(ButtonApi, M3eA2uiButton);
