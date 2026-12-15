import { css, html, nothing, type TemplateResult } from "lit";
import { ChoicePickerApi } from "@a2ui/web_core/catalogs/basic/v1";
import "@m3e/web/checkbox";
import "@m3e/web/chips";
import "@m3e/web/combobox";
import "@m3e/web/option";
import "@m3e/web/radio-group";

import { implement, type CatalogComponent } from "../base";
import { controlStyles, M3eA2uiControl } from "../control";

interface Option {
  label: string;
  value: string;
}

/** m3e filters a combobox by an option's `value`; A2UI values are stable ids, so match what the user sees: the label. */
const matchLabel = (option: { label: string }, term: string): boolean => option.label.toLocaleLowerCase().includes(term.toLocaleLowerCase());

const asArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : typeof value === "string" && value !== "" ? [value] : [];

/**
 * A2UI `ChoicePicker`. The data-model value is always a `string[]`.
 *
 * | variant · displayStyle              | M3E                                   |
 * | ----------------------------------- | ------------------------------------- |
 * | `mutuallyExclusive` · `checkbox`    | `m3e-radio-group` + `m3e-radio`       |
 * | `multipleSelection` · `checkbox`    | one `m3e-checkbox` per option         |
 * | either · `chips`                    | `m3e-filter-chip-set` + filter chips  |
 * | `filterable` (any displayStyle)     | `m3e-combobox` (`multi` when multiple)|
 *
 * Selection is always read back from the data model on render, so an `updateDataModel` that replaces
 * the array moves the chips, boxes and radios with it.
 */
export class M3eA2uiChoicePicker extends M3eA2uiControl<typeof ChoicePickerApi> {
  static readonly tagName = "m3e-a2ui-choice-picker";
  static override styles = [
    controlStyles,
    css`
      :host .group {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      :host m3e-filter-chip-set {
        margin-block-start: 0.25rem;
      }
    `,
  ];

  protected override render(): TemplateResult | typeof nothing {
    const props = this.controller.props;
    if (!props) return nothing;
    const options = (props.options ?? []) as Option[];
    const selected = asArray(props.value);
    const multiple = props.variant === "multipleSelection";
    const set = (next: string[]) => {
      this.touch();
      props.setValue?.(next);
    };
    const toggle = (value: string, on: boolean) =>
      set(multiple ? (on ? [...selected.filter((v) => v !== value), value] : selected.filter((v) => v !== value)) : [value]);

    const label = props.label ? html`<span class="label" id="${this.domId}-label">${props.label}</span>` : nothing;
    const body = props.filterable
      ? this.renderFilterable(props.label ?? "", options, selected, multiple, set)
      : props.displayStyle === "chips"
        ? this.renderChips(options, selected, multiple, set)
        : multiple
          ? html`<div class="group" role="group">
              ${options.map(
                (o, i) => html`<label class="choice">
                  <m3e-checkbox
                    aria-labelledby="${this.domId}-option-${i}"
                    .value=${o.value}
                    .checked=${selected.includes(o.value)}
                    @change=${(e: Event) => toggle(o.value, (e.currentTarget as HTMLInputElement).checked)}
                  ></m3e-checkbox>
                  <span id="${this.domId}-option-${i}">${o.label}</span>
                </label>`,
              )}
            </div>`
          : html`<m3e-radio-group
              @change=${(e: Event) => {
                const value = (e.currentTarget as unknown as { value: string | null }).value;
                if (value !== null) set([value]);
              }}
            >
              ${options.map(
                (o, i) => html`<label class="choice">
                  <m3e-radio
                    aria-labelledby="${this.domId}-option-${i}"
                    .value=${o.value}
                    .checked=${selected.includes(o.value)}
                  ></m3e-radio>
                  <span id="${this.domId}-option-${i}">${o.label}</span>
                </label>`,
              )}
            </m3e-radio-group>`;

    return html`${props.filterable ? nothing : label}${body}${this.renderErrors(props)}`;
  }

  private renderChips(options: Option[], selected: string[], multiple: boolean, set: (v: string[]) => void) {
    return html`<m3e-filter-chip-set
      ?multi=${multiple}
      @change=${(e: Event) => {
        const value = (e.currentTarget as unknown as { value: string | readonly string[] | null }).value;
        set(asArray(value));
      }}
    >
      ${options.map((o) => html`<m3e-filter-chip .value=${o.value} .selected=${selected.includes(o.value)}>${o.label}</m3e-filter-chip>`)}
    </m3e-filter-chip-set>`;
  }

  private renderFilterable(label: string, options: Option[], selected: string[], multiple: boolean, set: (v: string[]) => void) {
    return html`<m3e-combobox
      label=${label}
      ?multi=${multiple}
      require-selection
      .filter=${matchLabel}
      .value=${multiple ? selected : (selected[0] ?? null)}
      @change=${(e: Event) => set(asArray((e.currentTarget as unknown as { value: unknown }).value))}
    >
      ${options.map((o) => html`<m3e-option .value=${o.value}>${o.label}</m3e-option>`)}
    </m3e-combobox>`;
  }

  protected override accessibilityTarget(): Element | null {
    return this.querySelector("m3e-combobox, m3e-radio-group, m3e-filter-chip-set, .group");
  }
}

export const ChoicePicker: CatalogComponent = implement(ChoicePickerApi, M3eA2uiChoicePicker);
