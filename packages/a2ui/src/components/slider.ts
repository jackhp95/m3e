import { css, html, nothing } from "lit";
import { SliderApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/slider";

import { implement, type CatalogComponent } from "../base";
import { controlStyles, M3eA2uiControl } from "../control";

/**
 * A2UI `Slider`: `m3e-slider` with one `m3e-slider-thumb`. `steps` is the number of intervals, so
 * the M3E `step` is `(max - min) / steps`. The label sits above the track with the current value.
 */
export class M3eA2uiSlider extends M3eA2uiControl<typeof SliderApi> {
  static readonly tagName = "m3e-a2ui-slider";
  static override styles = [
    controlStyles,
    css`
      :host .header {
        display: flex;
        justify-content: space-between;
      }
    `,
  ];

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const min = props.min ?? 0;
    const max = props.max ?? 100;
    const steps = props.steps;
    const step = typeof steps === "number" && steps > 0 && max > min ? (max - min) / steps : 1;
    const value = typeof props.value === "number" ? props.value : min;
    return html`<div class="header">
        <span class="label" id="${this.domId}-label">${props.label ?? ""}</span>
        <span class="value">${value}</span>
      </div>
      <m3e-slider min=${min} max=${max} step=${step}>
        <m3e-slider-thumb
          .value=${value}
          @input=${(e: Event) => {
            this.touch();
            const next = (e.currentTarget as unknown as { value: number | null }).value;
            if (next !== null) props.setValue?.(next);
          }}
          @focusout=${this.touch}
        ></m3e-slider-thumb>
      </m3e-slider>
      ${this.renderErrors(props)}`;
  }

  protected override accessibilityTarget(): Element | null {
    return this.querySelector("m3e-slider-thumb");
  }

  protected override fallbackName(): string {
    return "Slider";
  }
}

export const Slider: CatalogComponent = implement(SliderApi, M3eA2uiSlider);
