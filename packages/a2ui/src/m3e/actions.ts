import { css, html, nothing, type TemplateResult } from "lit";
import "@m3e/web/button";
import "@m3e/web/button-group";
import "@m3e/web/chips";
import "@m3e/web/divider";
import "@m3e/web/fab";
import "@m3e/web/fab-menu";
import "@m3e/web/icon-button";
import "@m3e/web/menu";
import "@m3e/web/split-button";
import "@m3e/web/tooltip";

import { bind, icon, type Item, itemsOf, Part, partStyles, tagFor } from "./kit";

/** A component is disabled by the agent or while its `@checks` fail. */
const off = (p: { disabled?: boolean; isValid?: boolean }): boolean => p.disabled === true || p.isValid === false;

/** `IconButton`: `m3e-icon-button`; `label` is its accessible name. `toggle` makes it a selectable toggle. */
export class M3eA2uiIconButton extends Part {
  static readonly tagName = tagFor("IconButton");
  static override primary = "m3e-icon-button";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-icon-button
      ${bind(p, ["disabled"])}
      aria-label=${p.label ?? nothing}
      ?disabled=${off(p)}
      @click=${() => {
        if (!off(p)) p.action?.();
      }}
      @change=${(e: Event) => p.setSelected?.((e.currentTarget as unknown as { selected: boolean }).selected)}
      >${icon(p.icon)}</m3e-icon-button
    >`;
  }
}

/** `Fab`: `m3e-fab`; the label is shown when `extended`. */
export class M3eA2uiFab extends Part {
  static readonly tagName = tagFor("Fab");
  static override primary = "m3e-fab";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-fab
      ${bind(p, ["disabled"])}
      aria-label=${p.label ?? nothing}
      ?disabled=${off(p)}
      @click=${() => {
        if (!off(p)) p.action?.();
      }}
      >${icon(p.icon)}${p.extended ? html`<span slot="label">${p.label}</span>` : nothing}</m3e-fab
    >`;
  }
}

/** `FabMenu`: `m3e-fab` with an `m3e-fab-menu-trigger`, and `m3e-fab-menu` with one item per action. */
export class M3eA2uiFabMenu extends Part {
  static readonly tagName = tagFor("FabMenu");
  static override primary = "m3e-fab";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    const id = `${this.domId}-menu`;
    return html`<m3e-fab ${bind(p, ["variant"])} variant=${p.variant ?? "primary"} aria-label=${p.label ?? nothing}>
        <m3e-fab-menu-trigger for=${id}>${icon(p.icon)}</m3e-fab-menu-trigger>
      </m3e-fab>
      <m3e-fab-menu id=${id} variant=${p.variant ?? "primary"}>
        ${itemsOf(p.items).map(
          (item) => html`<m3e-fab-menu-item ?disabled=${item.disabled === true} @click=${() => item.action?.()}>${icon(item.icon, "icon")}${item.label}</m3e-fab-menu-item>`,
        )}
      </m3e-fab-menu>`;
  }
}

/** `ButtonGroup`: `m3e-button-group` around its child buttons. */
export class M3eA2uiButtonGroup extends Part {
  static readonly tagName = tagFor("ButtonGroup");
  static override primary = "m3e-button-group";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-button-group ${bind(p)} role="group">${this.kids(p.children)}</m3e-button-group>`;
  }
}

/** Renders `items` as `m3e-menu-item`s (shared by SplitButton). */
const menuItems = (items: Item[]): TemplateResult =>
  html`${items.map(
    (item) => html`<m3e-menu-item ?disabled=${item.disabled === true} @click=${() => item.action?.()}>${icon(item.icon, "icon")}${item.label}</m3e-menu-item>`,
  )}`;

/** `SplitButton`: `m3e-split-button` — the main action plus a menu of related actions. */
export class M3eA2uiSplitButton extends Part {
  static readonly tagName = tagFor("SplitButton");
  static override primary = "m3e-split-button";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    const id = `${this.domId}-menu`;
    return html`<m3e-split-button ${bind(p)}>
        <m3e-button slot="leading-button" ?disabled=${p.isValid === false} @click=${() => p.action?.()}>${p.label}</m3e-button>
        <m3e-icon-button slot="trailing-button" aria-label="More ${p.label ?? ""} options">
          ${icon("keyboardArrowDown")}
          <m3e-menu-trigger for=${id}></m3e-menu-trigger>
        </m3e-icon-button>
      </m3e-split-button>
      <m3e-menu id=${id}>${menuItems(itemsOf(p.items))}</m3e-menu>`;
  }
}

/** `Chip`: an assist chip, or — when `value` is supplied — a filter chip whose selected state is `value`. */
export class M3eA2uiChip extends Part {
  static readonly tagName = tagFor("Chip");
  static override primary = "m3e-assist-chip, m3e-filter-chip";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    const disabled = off(p);
    if (typeof p.value === "boolean") {
      return html`<m3e-filter-chip
        ?disabled=${disabled}
        .selected=${p.value}
        @change=${(e: Event) => {
          p.setValue?.((e.currentTarget as unknown as { selected: boolean }).selected);
          p.action?.();
        }}
        >${icon(p.icon, "icon")}${p.label}</m3e-filter-chip
      >`;
    }
    return html`<m3e-assist-chip ${bind(p, ["value"])} ?disabled=${disabled} @click=${() => !disabled && p.action?.()}>${icon(p.icon, "icon")}${p.label}</m3e-assist-chip>`;
  }
}

/** `SuggestionChip`: `m3e-suggestion-chip`. */
export class M3eA2uiSuggestionChip extends Part {
  static readonly tagName = tagFor("SuggestionChip");
  static override primary = "m3e-suggestion-chip";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-suggestion-chip ${bind(p)} ?disabled=${off(p)} @click=${() => !off(p) && p.action?.()}>${icon(p.icon, "icon")}${p.label}</m3e-suggestion-chip>`;
  }
}

/** `ChipSet`: `m3e-chip-set` around its child chips. */
export class M3eA2uiChipSet extends Part {
  static readonly tagName = tagFor("ChipSet");
  static override primary = "m3e-chip-set";

  protected override render() {
    const p = this.p;
    return html`<m3e-chip-set ${bind(p)}>${this.kids(p.children)}</m3e-chip-set>`;
  }
}

/**
 * `Menu`: the trigger renders in place and `m3e-menu` is opened against it on click (a trigger
 * `Button` with its own `action` still fires it). Checkable items fire their `action` on click (m3e dispatches no change event for them).
 */
export class M3eA2uiMenu extends Part {
  static readonly tagName = tagFor("Menu");
  static override primary = "m3e-menu";
  static override styles = [partStyles, css`:host { display: inline-block; } :host .trigger { display: contents; }`];

  protected override render() {
    const p = this.p;
    const id = `${this.domId}-menu`;
    const items = itemsOf(p.items);
    const row = (item: Item) => {
      const content = html`${icon(item.icon, "icon")}${item.label}`;
      const divider = item.divider ? html`<m3e-menu-gap></m3e-menu-gap>` : nothing;
      if (item.type === "checkbox") {
        return html`${divider}<m3e-menu-item-checkbox ?disabled=${item.disabled === true} .checked=${item.checked === true} @click=${() => item.action?.()}>${content}</m3e-menu-item-checkbox>`;
      }
      if (item.type === "radio") {
        return html`${divider}<m3e-menu-item-radio ?disabled=${item.disabled === true} .checked=${item.checked === true} @click=${() => item.action?.()}>${content}</m3e-menu-item-radio>`;
      }
      return html`${divider}<m3e-menu-item ?disabled=${item.disabled === true} @click=${() => item.action?.()}>${content}</m3e-menu-item>`;
    };
    // Consecutive items sharing a `group` name sit inside one m3e-menu-item-group.
    const rows: TemplateResult[] = [];
    for (let i = 0; i < items.length; ) {
      const group = items[i].group as string | undefined;
      let j = i + 1;
      while (group && j < items.length && items[j].group === group) j++;
      const slice = items.slice(i, j);
      rows.push(group ? html`<m3e-menu-item-group>${slice.map(row)}</m3e-menu-item-group>` : row(items[i]));
      i = j;
    }
    return html`<span
        class="trigger"
        @click=${(e: Event) => {
          const menu = this.querySelector("m3e-menu") as unknown as { toggle(trigger: HTMLElement): void };
          const anchor = ((e.currentTarget as HTMLElement).firstElementChild ?? e.currentTarget) as HTMLElement;
          menu.toggle(anchor);
        }}
        >${this.kid(p.trigger)}</span
      >
      <m3e-menu id=${id} ${bind(p)} @toggle=${this.restoreFocus}>${rows}</m3e-menu>`;
  }

  /** The element that had focus when the menu opened: what keyboard focus returns to. */
  private opener: HTMLElement | null = null;

  /**
   * m3e hides the menu without restoring focus when an item is chosen, which drops keyboard focus on `<body>`
   * (or leaves it on the hidden item). When the popover closes and focus was lost, it goes back to the opener.
   */
  private readonly restoreFocus = (e: Event) => {
    const { newState } = e as ToggleEvent;
    if (newState === "open") {
      this.opener = document.activeElement as HTMLElement | null;
      return;
    }
    const active = document.activeElement;
    const lost = !active || active === document.body || (e.currentTarget as Element).contains(active);
    if (lost && this.opener?.isConnected) this.opener.focus();
    this.opener = null;
  };
}

/** `Tooltip`: `m3e-tooltip` anchored to its child. */
export class M3eA2uiTooltip extends Part {
  static readonly tagName = tagFor("Tooltip");
  static override primary = "m3e-tooltip";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    const anchor = `${this.domId}-anchor`;
    return html`<span id=${anchor} class="anchor">${this.kid(p.child)}</span>
      <m3e-tooltip for=${anchor} ${bind(p)}>${p.text}</m3e-tooltip>`;
  }
}

/** `RichTooltip`: `m3e-rich-tooltip` anchored to its child, with an optional subhead and actions. */
export class M3eA2uiRichTooltip extends Part {
  static readonly tagName = tagFor("RichTooltip");
  static override primary = "m3e-rich-tooltip";
  static override styles = [partStyles, css`:host { display: inline-block; }`];

  protected override render() {
    const p = this.p;
    const anchor = `${this.domId}-anchor`;
    return html`<span id=${anchor} class="anchor">${this.kid(p.child)}</span>
      <m3e-rich-tooltip for=${anchor} ${bind(p)}>
        ${p.subhead ? html`<span slot="subhead">${p.subhead}</span>` : nothing}
        ${p.text}
        ${itemsOf(p.actions).length > 0
          ? html`<div slot="actions">
              ${itemsOf(p.actions).map((a) => html`<m3e-button variant="text" @click=${() => a.action?.()}><m3e-rich-tooltip-action>${a.label}</m3e-rich-tooltip-action></m3e-button>`)}
            </div>`
          : nothing}
      </m3e-rich-tooltip>`;
  }
}

export const actionElements = {
  IconButton: M3eA2uiIconButton,
  Fab: M3eA2uiFab,
  FabMenu: M3eA2uiFabMenu,
  ButtonGroup: M3eA2uiButtonGroup,
  SplitButton: M3eA2uiSplitButton,
  Chip: M3eA2uiChip,
  SuggestionChip: M3eA2uiSuggestionChip,
  ChipSet: M3eA2uiChipSet,
  Menu: M3eA2uiMenu,
  Tooltip: M3eA2uiTooltip,
  RichTooltip: M3eA2uiRichTooltip,
};
