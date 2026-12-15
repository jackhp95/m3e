import type { ComponentApi } from "@a2ui/web_core";
import { css, html, nothing } from "lit";

import { M3eA2uiElement } from "./base";

/** The slice of resolved props every `@checks`-aware component receives from web_core. */
export interface Checkable {
  readonly isValid?: boolean;
  readonly validationErrors?: readonly string[];
}

/** Styles shared by the controls that draw their own label and error block. */
export const controlStyles = css`
  :host {
    display: block;
  }
  :host .label {
    display: block;
    color: var(--md-sys-color-on-surface-variant, inherit);
    font-size: var(--md-sys-typescale-body-medium-font-size, 0.875rem);
  }
  :host .errors {
    color: var(--md-sys-color-error, #b3261e);
    font-size: var(--md-sys-typescale-body-small-font-size, 0.75rem);
    margin-block-start: 0.25rem;
  }
  :host .choice {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
  }
`;

/**
 * Base class of the input components. A2UI `@checks` can fail before the user has touched a field
 * (a required field starts empty), so the failure is only *shown* after the first interaction:
 * the control is marked touched on `input`, `change` or `focusout`.
 */
export abstract class M3eA2uiControl<Api extends ComponentApi = ComponentApi> extends M3eA2uiElement<Api> {
  static override properties = { touched: { state: true } };
  touched = false;

  /** Event listener that marks the control as touched. */
  protected readonly touch = (): void => {
    if (!this.touched) this.touched = true;
  };

  /** The failing checks' messages, or `undefined` while untouched or valid. */
  protected visibleErrors(props: Checkable | undefined): string | undefined {
    return this.touched && props?.isValid === false ? (props.validationErrors ?? []).join(" ") || undefined : undefined;
  }

  /** The error block for controls with no built-in error text. */
  protected renderErrors(props: Checkable | undefined) {
    const text = this.visibleErrors(props);
    return text
      ? html`<div id="${this.domId}-error" class="errors" role="alert">${text}</div>`
      : nothing;
  }
}
