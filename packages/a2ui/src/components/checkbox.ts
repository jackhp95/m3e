import { css, html, nothing } from "lit";
import { CheckBoxApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/checkbox";

import { implement, type CatalogComponent } from "../base";
import { controlStyles, M3eA2uiControl } from "../control";

/**
 * A2UI `CheckBox`: `m3e-checkbox` inside a `<label>`. `m3e-checkbox` has no label slot (its host
 * contract is an external label), and the wrapping label also makes the text clickable.
 */
export class M3eA2uiCheckBox extends M3eA2uiControl<typeof CheckBoxApi> {
  static readonly tagName = "m3e-a2ui-checkbox";
  static override styles = [controlStyles, css``];

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return html`<label class="choice">
        <m3e-checkbox
          aria-labelledby=${props.label ? `${this.domId}-label` : nothing}
          .checked=${props.value === true}
          aria-describedby=${this.visibleErrors(props) ? `${this.domId}-error` : nothing}
          @change=${(e: Event) => {
            this.touch();
            props.setValue?.((e.currentTarget as HTMLInputElement).checked);
          }}
          @focusout=${this.touch}
        ></m3e-checkbox>
        ${props.label ? html`<span id="${this.domId}-label">${props.label}</span>` : nothing}
      </label>
      ${this.renderErrors(props)}`;
  }

  protected override accessibilityTarget(): Element | null {
    return this.querySelector("m3e-checkbox");
  }
}

export const CheckBox: CatalogComponent = implement(CheckBoxApi, M3eA2uiCheckBox);
