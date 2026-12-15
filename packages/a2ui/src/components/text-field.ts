import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { TextFieldApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/number-field";
import "@m3e/web/text-field";
import "@m3e/web/textarea";

import { implement, type CatalogComponent } from "../base";
import { controlStyles, M3eA2uiControl } from "../control";

type ValueElement = HTMLElement & { value: string | number | null };

/**
 * A2UI `TextField`, one M3E field per variant: `shortText` → `m3e-text-field`, `longText` →
 * `m3e-textarea` (auto-sizing), `obscured` → `m3e-text-field type="password"`, `number` →
 * `m3e-number-field` (the data model keeps the value as a string, as A2UI specifies).
 *
 * The value is bound with `live()` so a re-render that follows a keystroke never rewrites a value the
 * field already holds (which would move the caret).
 */
export class M3eA2uiTextField extends M3eA2uiControl<typeof TextFieldApi> {
  static readonly tagName = "m3e-a2ui-text-field";
  static override styles = [controlStyles, css`:host m3e-text-field, :host m3e-textarea, :host m3e-number-field { width: 100%; }`];

  protected override render(): TemplateResult | typeof nothing {
    const props = this.controller.props;
    if (!props) return nothing;
    const error = this.visibleErrors(props);
    const shared = {
      label: props.label ?? "",
      placeholder: props.placeholder ?? "",
      error: error !== undefined,
      errorText: error ?? "",
    };
    const text = String(props.value ?? "");
    const commit = (e: Event) => {
      this.touch();
      const raw = (e.currentTarget as ValueElement).value;
      props.setValue?.(raw === null ? "" : String(raw));
    };

    switch (props.variant) {
      case "longText":
        return html`<m3e-textarea
          autosize
          label=${shared.label}
          placeholder=${shared.placeholder}
          ?error=${shared.error}
          error-text=${shared.errorText}
          .value=${live(text)}
          @input=${commit}
          @focusout=${this.touch}
        ></m3e-textarea>`;
      case "number":
        return html`<m3e-number-field
          label=${shared.label}
          placeholder=${shared.placeholder}
          ?error=${shared.error}
          error-text=${shared.errorText}
          .value=${live(text === "" || Number.isNaN(Number(text)) ? null : Number(text))}
          @input=${commit}
          @focusout=${this.touch}
        ></m3e-number-field>`;
      default:
        return html`<m3e-text-field
          type=${props.variant === "obscured" ? "password" : "text"}
          label=${shared.label}
          placeholder=${shared.placeholder}
          ?error=${shared.error}
          error-text=${shared.errorText}
          .value=${live(text)}
          @input=${commit}
          @focusout=${this.touch}
        ></m3e-text-field>`;
    }
  }

  private field(): Element | null {
    return this.querySelector("m3e-text-field, m3e-textarea, m3e-number-field");
  }

  /**
   * The native `<input>`/`<textarea>` inside the M3E field (it renders it in its shadow root).
   *
   * Depends on M3E internals: the `render()` of `packages/web/src/text-field/TextFieldElement.ts`
   * (and `textarea/TextareaElement.ts`, `number-field/NumberFieldElement.ts`). There is no public
   * accessor. `test/e2e/inputs.spec.ts` ("M3E internals the catalog depends on") fails if this stops matching.
   */
  private nativeControl(): Element | null {
    return this.field()?.shadowRoot?.querySelector("input, textarea") ?? null;
  }

  /** `accessibility.label`/`description` belong on the native control, not on the custom element. */
  protected override accessibilityTarget(): Element | null {
    return this.nativeControl() ?? this.field();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.retargetWhenRendered(this.field(), this.nativeControl());
  }
}

export const TextField: CatalogComponent = implement(TextFieldApi, M3eA2uiTextField);
