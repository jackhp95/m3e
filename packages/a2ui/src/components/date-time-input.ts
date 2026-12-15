import { css, html, nothing } from "lit";
import { DateTimeInputApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/date-field";

import { implement, type CatalogComponent } from "../base";
import { controlStyles, M3eA2uiControl } from "../control";
import { fieldType, formatIso, parseIso, resolveKind } from "../internal/datetime";

interface DateField extends HTMLElement {
  value: Date | null;
}

/**
 * A2UI `DateTimeInput`: `m3e-date-field` (`type` `date`, `time` or `datetime`) in the user's local
 * time zone. The data model holds ISO 8601 text: `YYYY-MM-DD`, `HH:mm`, or
 * `YYYY-MM-DDTHH:mm:ss±HH:MM` with the local offset. Incoming values may carry any offset (or `Z`,
 * or none, meaning local time).
 */
export class M3eA2uiDateTimeInput extends M3eA2uiControl<typeof DateTimeInputApi> {
  static readonly tagName = "m3e-a2ui-date-time-input";
  static override styles = [controlStyles, css`:host m3e-date-field { width: 100%; }`];

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const kind = resolveKind(props.enableDate, props.enableTime);
    const error = this.visibleErrors(props);
    const min = parseIso(typeof props.min === "string" ? props.min : undefined);
    const max = parseIso(typeof props.max === "string" ? props.max : undefined);
    const current = parseIso(typeof props.value === "string" ? props.value : undefined);
    return html`<m3e-date-field
      type=${fieldType(kind)}
      label=${props.label ?? ""}
      ?error=${error !== undefined}
      error-text=${error ?? ""}
      .minDate=${kind.enableDate ? min : null}
      .maxDate=${kind.enableDate ? max : null}
      .value=${current}
      @change=${(e: Event) => {
        this.touch();
        const value = (e.currentTarget as DateField).value;
        props.setValue?.(value ? formatIso(value, kind) : "");
      }}
      @focusout=${this.touch}
    ></m3e-date-field>`;
  }

  protected override accessibilityTarget(): Element | null {
    return this.querySelector("m3e-date-field");
  }
}

export const DateTimeInput: CatalogComponent = implement(DateTimeInputApi, M3eA2uiDateTimeInput);
