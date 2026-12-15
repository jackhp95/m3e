import { css, html, nothing, type PropertyValues } from "lit";
import { live } from "lit/directives/live.js";
import "@m3e/web/checkbox";
import "@m3e/web/chips";
import "@m3e/web/combobox";
import "@m3e/web/dropdown";
import "@m3e/web/form-field";
import "@m3e/web/calendar";
import "@m3e/web/number-field";
import "@m3e/web/option";
import "@m3e/web/radio-group";
import "@m3e/web/search";
import "@m3e/web/seekbar";
import "@m3e/web/segmented-button";
import "@m3e/web/switch";

import { controlStyles } from "../control";
import { formatIso, parseIso } from "../internal/datetime";
import { asArray, bind, type Item, Part, partStyles, tagFor } from "./kit";

const styles = [partStyles, controlStyles];
const optionsOf = (p: { options?: unknown }): Item[] => (Array.isArray(p.options) ? (p.options as Item[]) : []);
const valueOf = (e: Event): unknown => (e.currentTarget as unknown as { value: unknown }).value;

/** `Switch`: `m3e-switch` beside its label (the label is clickable). */
export class M3eA2uiSwitch extends Part {
  static readonly tagName = tagFor("Switch");
  static override primary = "m3e-switch";
  static override fallback = "Switch";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    return html`<label class="choice">
        <m3e-switch
          ${bind(p, ["value"])}
          .checked=${p.value === true}
          aria-describedby=${this.visibleErrors(p) ? `${this.domId}-error` : nothing}
          @change=${(e: Event) => {
            this.touch();
            p.setValue?.((e.currentTarget as HTMLInputElement).checked);
          }}
          @focusout=${this.touch}
        ></m3e-switch>
        ${p.label ? html`<span id="${this.domId}-label">${p.label}</span>` : nothing}
      </label>
      ${this.renderErrors(p)}`;
  }
}

/** `Select`: `m3e-dropdown` (a select with a form-field label) with one `m3e-option` per option. */
export class M3eA2uiSelect extends Part {
  static readonly tagName = tagFor("Select");
  static override primary = "m3e-dropdown";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    const error = this.visibleErrors(p);
    return html`<m3e-dropdown
      ${bind(p, ["value", "label", "errorText"])}
      label=${p.label ?? ""}
      ?error=${error !== undefined}
      error-text=${error ?? p.errorText ?? ""}
      .value=${live(typeof p.value === "string" ? p.value : "")}
      @change=${(e: Event) => {
        this.touch();
        const value = valueOf(e);
        if (typeof value === "string") p.setValue?.(value);
      }}
      @focusout=${this.touch}
    >
      ${optionsOf(p).map((o) => html`<m3e-option value=${o.value}>${o.label}</m3e-option>`)}
    </m3e-dropdown>`;
  }
}

/** m3e filters by an option's `value`; an A2UI option's value is a stable id, so match what the user sees: the label. */
const matchLabel = (option: { label: string }, term: string): boolean => option.label.toLocaleLowerCase().includes(term.toLocaleLowerCase());

/** `Combobox`: `m3e-combobox`, an autocomplete over `m3e-option`s (filtered by label). */
export class M3eA2uiCombobox extends Part {
  static readonly tagName = tagFor("Combobox");
  static override primary = "m3e-combobox";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    const error = this.visibleErrors(p);
    return html`<m3e-combobox
      ${bind(p, ["value", "label", "errorText"])}
      label=${p.label ?? ""}
      ?error=${error !== undefined}
      error-text=${error ?? p.errorText ?? ""}
      .filter=${matchLabel}
      .value=${live(typeof p.value === "string" && p.value !== "" ? p.value : null)}
      @change=${(e: Event) => {
        this.touch();
        const value = asArray(valueOf(e))[0];
        p.setValue?.(value ?? "");
      }}
      @focusout=${this.touch}
    >
      ${optionsOf(p).map((o) => html`<m3e-option .value=${o.value}>${o.label}</m3e-option>`)}
    </m3e-combobox>`;
  }
}

/** `NumberField`: `m3e-number-field`; writes the number back on every input. */
export class M3eA2uiNumberField extends Part {
  static readonly tagName = tagFor("NumberField");
  static override primary = "m3e-number-field";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    const error = this.visibleErrors(p);
    const write = (e: Event) => {
      this.touch();
      const value = valueOf(e);
      if (typeof value === "number") p.setValue?.(value);
    };
    return html`<m3e-number-field
      ${bind(p, ["value", "label", "errorText", "step"])}
      label=${p.label ?? ""}
      ?error=${error !== undefined}
      error-text=${error ?? p.errorText ?? ""}
      .step=${p.step ?? 1}
      .value=${live(typeof p.value === "number" ? p.value : null)}
      @input=${write}
      @change=${write}
      @focusout=${this.touch}
    ></m3e-number-field>`;
  }
}

/** `RadioGroup`: `m3e-radio-group`, one labelled `m3e-radio` per option. */
export class M3eA2uiRadioGroup extends Part {
  static readonly tagName = tagFor("RadioGroup");
  static override primary = "m3e-radio-group";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    return html`${this.labelled(p.label)}
      <m3e-radio-group
        ${bind(p, ["value"])}
        aria-labelledby="${this.domId}-label"
        @change=${(e: Event) => {
          this.touch();
          const value = valueOf(e);
          if (typeof value === "string") p.setValue?.(value);
        }}
      >
        ${optionsOf(p).map(
          (o, i) => html`<label class="choice">
            <m3e-radio aria-labelledby="${this.domId}-option-${i}" .value=${o.value} .checked=${p.value === o.value}></m3e-radio>
            <span id="${this.domId}-option-${i}">${o.label}</span>
          </label>`,
        )}
      </m3e-radio-group>
      ${this.renderErrors(p)}`;
  }
}

/** `SegmentedButtons`: `m3e-segmented-button` with one `m3e-button-segment` per option. */
export class M3eA2uiSegmentedButtons extends Part {
  static readonly tagName = tagFor("SegmentedButtons");
  static override primary = "m3e-segmented-button";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    const selected = asArray(p.value);
    return html`${this.labelled(p.label)}
      <m3e-segmented-button
        ${bind(p, ["value"])}
        ?multi=${p.multiple === true}
        aria-labelledby="${this.domId}-label"
        @change=${(e: Event) => {
          this.touch();
          p.setValue?.(asArray(valueOf(e)));
        }}
      >
        ${optionsOf(p).map((o) => html`<m3e-button-segment .value=${o.value} .checked=${selected.includes(o.value)}>${o.label}</m3e-button-segment>`)}
      </m3e-segmented-button>
      ${this.renderErrors(p)}`;
  }
}

/** `FilterChips`: `m3e-filter-chip-set` with one `m3e-filter-chip` per option. */
export class M3eA2uiFilterChips extends Part {
  static readonly tagName = tagFor("FilterChips");
  static override primary = "m3e-filter-chip-set";
  static override styles = styles;

  /** In multi mode the set is a plain `group`, on which aria-orientation (m3e's chip set sets it) is not allowed. */
  private readonly orientation = new MutationObserver(() => this.dropOrientation());
  private watched: Element | null = null;

  private dropOrientation(): void {
    const set = this.querySelector("m3e-filter-chip-set");
    if (set?.getAttribute("role") === "group" && set.hasAttribute("aria-orientation")) set.removeAttribute("aria-orientation");
  }

  override disconnectedCallback(): void {
    this.orientation.disconnect();
    this.watched = null;
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const set = this.querySelector("m3e-filter-chip-set");
    if (set && set !== this.watched) {
      this.orientation.disconnect();
      this.orientation.observe(set, { attributes: true, attributeFilter: ["aria-orientation", "role"] });
      this.watched = set;
    }
    this.dropOrientation();
  }

  protected override render() {
    const p = this.p;
    const selected = asArray(p.value);
    return html`<m3e-filter-chip-set
        ${bind(p, ["value"])}
        ?multi=${p.multiple === true}
        aria-label=${p.label ?? nothing}
        @change=${(e: Event) => {
          this.touch();
          p.setValue?.(asArray(valueOf(e)));
        }}
      >
        ${optionsOf(p).map((o) => html`<m3e-filter-chip .value=${o.value} .selected=${selected.includes(o.value)}>${o.label}</m3e-filter-chip>`)}
      </m3e-filter-chip-set>
      ${this.renderErrors(p)}`;
  }
}

/**
 * `InputChips`: `m3e-input-chip-set` around a native `<input slot="input">`. The set creates a chip
 * itself when the user presses Enter, so the chips are reconciled imperatively (the set owns them);
 * Lit only renders the input.
 */
export class M3eA2uiInputChips extends Part {
  static readonly tagName = tagFor("InputChips");
  static override primary = "m3e-input-chip-set";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    return html`<m3e-input-chip-set
        ${bind(p, ["value"])}
        aria-label=${p.label ?? nothing}
        @change=${(e: Event) => {
          this.touch();
          p.setValue?.(asArray((e.currentTarget as unknown as { value: unknown }).value));
        }}
      >
        <input slot="input" placeholder=${p.placeholder ?? ""} aria-label=${p.label ?? nothing} />
      </m3e-input-chip-set>
      ${this.renderErrors(p)}`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const set = this.querySelector("m3e-input-chip-set");
    if (!set) return;
    const wanted = asArray(this.p.value);
    const have = [...set.querySelectorAll("m3e-input-chip")] as Array<HTMLElement & { value: string }>;
    for (const chip of have) if (!wanted.includes(chip.value)) chip.remove();
    const input = set.querySelector("input");
    for (const value of wanted) {
      if (have.some((c) => c.value === value && c.isConnected)) continue;
      const chip = document.createElement("m3e-input-chip") as HTMLElement & { value: string; removable: boolean };
      chip.value = value;
      chip.removable = true;
      chip.textContent = value;
      set.insertBefore(chip, input);
    }
  }
}

/** `SearchBar`: `m3e-search-bar` around a native input; Enter dispatches `action`. */
export class M3eA2uiSearchBar extends Part {
  static readonly tagName = tagFor("SearchBar");
  static override primary = "m3e-search-bar";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    return html`<m3e-search-bar ${bind(p, ["value"])} @clear=${() => p.setValue?.("")}>
      <input
        slot="input"
        type="search"
        aria-label=${p.label ?? nothing}
        placeholder=${p.placeholder ?? ""}
        .value=${live(typeof p.value === "string" ? p.value : "")}
        @input=${(e: Event) => p.setValue?.((e.currentTarget as HTMLInputElement).value)}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === "Enter") p.action?.();
        }}
      />
    </m3e-search-bar>`;
  }
}

/** `SearchView`: `m3e-search-view` around a native input, with the suggestions as its content. */
export class M3eA2uiSearchView extends Part {
  static readonly tagName = tagFor("SearchView");
  static override primary = "m3e-search-view";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    return html`<m3e-search-view
      ${bind(p, ["value", "open"])}
      ?open=${p.open === true}
      @toggle=${(e: Event) => p.setOpen?.((e.currentTarget as unknown as { open: boolean }).open)}
      @clear=${() => p.setValue?.("")}
    >
      <input
        slot="input"
        type="search"
        aria-label=${p.label ?? nothing}
        placeholder=${p.placeholder ?? ""}
        .value=${live(typeof p.value === "string" ? p.value : "")}
        @input=${(e: Event) => p.setValue?.((e.currentTarget as HTMLInputElement).value)}
      />
      ${this.kids(p.children)}
    </m3e-search-view>`;
  }
}

/** `Seekbar`: `m3e-seekbar`. */
export class M3eA2uiSeekbar extends Part {
  static readonly tagName = tagFor("Seekbar");
  static override primary = "m3e-seekbar";
  static override styles = [
    ...styles,
    css`
      :host .header {
        display: flex;
        justify-content: space-between;
      }
    `,
  ];

  protected override render() {
    const p = this.p;
    return html`<m3e-seekbar
        ${bind(p, ["value", "label"])}
        aria-label=${p.label ?? nothing}
        .value=${live(typeof p.value === "number" ? p.value : 0)}
        @input=${(e: Event) => {
          this.touch();
          const value = valueOf(e);
          if (typeof value === "number") p.setValue?.(value);
        }}
      ></m3e-seekbar>
      ${this.renderErrors(p)}`;
  }
}

/** `Calendar`: `m3e-calendar`; the value is an ISO 8601 date in the user's local time zone. */
export class M3eA2uiCalendar extends Part {
  static readonly tagName = tagFor("Calendar");
  static override primary = "m3e-calendar";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    const date = (v: unknown) => (typeof v === "string" ? parseIso(v) : null);
    return html`<m3e-calendar
      ${bind(p, ["value"])}
      .date=${live(date(p.value))}
      .minDate=${date(p.minDate)}
      .maxDate=${date(p.maxDate)}
      @change=${(e: Event) => {
        this.touch();
        const value = (e.currentTarget as unknown as { date: Date | null }).date;
        if (value) p.setValue?.(formatIso(value, { enableDate: true, enableTime: false }));
      }}
    ></m3e-calendar>`;
  }
}

/** `FormField`: `m3e-form-field` with a label, hint and error around a child control. */
export class M3eA2uiFormField extends Part {
  static readonly tagName = tagFor("FormField");
  static override primary = "m3e-form-field";
  static override styles = styles;

  protected override render() {
    const p = this.p;
    return html`<m3e-form-field ${bind(p)} ?error=${typeof p.error === "string" && p.error !== ""}>
      <span slot="label">${p.label}</span>
      ${this.kid(p.child)}
      ${p.hint ? html`<span slot="hint">${p.hint}</span>` : nothing}
      ${p.error ? html`<span slot="error">${p.error}</span>` : nothing}
    </m3e-form-field>`;
  }
}

export const inputElements = {
  Switch: M3eA2uiSwitch,
  Select: M3eA2uiSelect,
  Combobox: M3eA2uiCombobox,
  NumberField: M3eA2uiNumberField,
  RadioGroup: M3eA2uiRadioGroup,
  SegmentedButtons: M3eA2uiSegmentedButtons,
  FilterChips: M3eA2uiFilterChips,
  InputChips: M3eA2uiInputChips,
  SearchBar: M3eA2uiSearchBar,
  SearchView: M3eA2uiSearchView,
  Seekbar: M3eA2uiSeekbar,
  Calendar: M3eA2uiCalendar,
  FormField: M3eA2uiFormField,
};

