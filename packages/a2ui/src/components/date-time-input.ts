import { css, html, nothing, type PropertyValues } from "lit";
import { live } from "lit/directives/live.js";
import { DateTimeInputApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/date-field";

import { implement, type CatalogComponent } from "../base";
import { controlStyles, M3eA2uiControl } from "../control";
import { fieldType, formatIso, parseIso, resolveKind } from "../internal/datetime";

interface TimeParts {
  hour: number;
  minute: number;
  second: number;
}

interface DateField extends HTMLElement {
  value: Date | null;
}

/** `m3e-date-field` takes time bounds as clock parts (`minTime`/`maxTime`), not as a `Date`. */
const timeParts = (date: Date | null): TimeParts | null =>
  date ? { hour: date.getHours(), minute: date.getMinutes(), second: date.getSeconds() } : null;

/**
 * A2UI `DateTimeInput`: `m3e-date-field` (`type` `date`, `time` or `datetime`) in the user's local
 * time zone. The data model holds ISO 8601 text: `YYYY-MM-DD`, `HH:mm`, or
 * `YYYY-MM-DDTHH:mm:ss±HH:MM` with the local offset. Incoming values may carry any offset (or `Z`,
 * or none, meaning local time).
 */
export class M3eA2uiDateTimeInput extends M3eA2uiControl<typeof DateTimeInputApi> {
  static readonly tagName = "m3e-a2ui-date-time-input";
  static override styles = [controlStyles, css`:host m3e-date-field { width: 100%; }`];

  /** The last ISO text and the `Date` it stands for, so an unchanged value is never re-assigned to the field. */
  private lastIso: string | undefined;
  private lastDate: Date | null = null;

  private dateFor(iso: string | undefined): Date | null {
    if (iso !== this.lastIso) {
      this.lastIso = iso;
      this.lastDate = parseIso(iso);
    }
    return this.lastDate;
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const kind = resolveKind(props.enableDate, props.enableTime);
    const error = this.visibleErrors(props);
    const min = parseIso(typeof props.min === "string" ? props.min : undefined);
    const max = parseIso(typeof props.max === "string" ? props.max : undefined);
    const timeOnly = kind.enableTime && !kind.enableDate; // a date+time bound constrains the date; a clock bound would hit every day
    const current = this.dateFor(typeof props.value === "string" ? props.value : undefined);
    const write = (e: Event, onlyComplete: boolean) => {
      this.touch();
      const value = (e.currentTarget as DateField).value;
      if (onlyComplete && !value) return; // a half-edited field is not a value yet
      const iso = value ? formatIso(value, kind) : "";
      this.lastIso = iso;
      this.lastDate = value;
      props.setValue?.(iso);
    };
    return html`<m3e-date-field
      type=${fieldType(kind)}
      label=${props.label ?? ""}
      ?error=${error !== undefined}
      error-text=${error ?? ""}
      .minDate=${kind.enableDate ? min : null}
      .maxDate=${kind.enableDate ? max : null}
      .minTime=${timeOnly ? timeParts(min) : null}
      .maxTime=${timeOnly ? timeParts(max) : null}
      .value=${live(current)}
      @input=${(e: Event) => write(e, true)}
      @change=${(e: Event) => write(e, false)}
      @focusout=${this.touch}
      @keydown=${this.dismissCalendar}
    ></m3e-date-field>`;
  }

  /**
   * A docked m3e-datepicker has no Escape handling (only the modal variant does), so a keyboard user could not
   * dismiss the calendar. Escape from inside an open one closes it and returns focus to the field.
   */
  private readonly dismissCalendar = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    const picker = this.field()?.shadowRoot?.querySelector("m3e-datepicker") as (Element & { isOpen: boolean; hide(restoreFocus?: boolean): void }) | null;
    if (!picker?.isOpen) return;
    e.preventDefault();
    e.stopPropagation(); // the first Escape closes the calendar only, not an enclosing Modal
    picker.hide(true);
  };

  private field(): Element | null {
    return this.querySelector("m3e-date-field");
  }

  /**
   * The `role=group` segmented input inside the field, which is what assistive tech announces.
   *
   * Depends on M3E internals: the template in `packages/web/src/date-field/DateFieldElement.ts`
   * that renders its `m3e-date-input` into its shadow root; there is no public accessor.
   * `test/e2e/inputs.spec.ts` ("M3E internals the catalog depends on") fails if this stops matching.
   */
  private segments(): Element | null {
    return this.field()?.shadowRoot?.querySelector("m3e-date-input") ?? null;
  }

  protected override accessibilityTarget(): Element | null {
    return this.segments() ?? this.field();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.retargetWhenRendered(this.field(), this.segments());
  }
}

export const DateTimeInput: CatalogComponent = implement(DateTimeInputApi, M3eA2uiDateTimeInput);
