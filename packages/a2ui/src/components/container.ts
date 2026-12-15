import { css, html, nothing, type PropertyValues } from "lit";
import { CardApi, DividerApi, ModalApi, TabsApi } from "@a2ui/web_core/catalogs/basic/v1";
import type { A2uiChildRef } from "@a2ui/web_core/universal";
import "@m3e/web/card";
import "@m3e/web/divider";
import "@m3e/web/dialog";
import "@m3e/web/tabs";

import { implement, type CatalogComponent, M3eA2uiElement } from "../base";

/** A2UI `Card`: `m3e-card` with its single child in the content slot. */
export class M3eA2uiCard extends M3eA2uiElement<typeof CardApi> {
  static readonly tagName = "m3e-a2ui-card";

  static override styles = css`
    :host {
      display: block;
    }
    :host m3e-card {
      width: 100%;
      box-sizing: border-box;
    }
  `;

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return html`<m3e-card variant="outlined">
      <div slot="content">${props.child ? this.renderNode(props.child) : nothing}</div>
    </m3e-card>`;
  }
}

/** A2UI `Divider`: `m3e-divider`, vertical when `axis` is `vertical`. */
export class M3eA2uiDivider extends M3eA2uiElement<typeof DividerApi> {
  static readonly tagName = "m3e-a2ui-divider";

  static override styles = css`
    :host {
      display: block;
    }
    :host([axis="vertical"]) {
      align-self: stretch;
      display: flex;
    }
  `;

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.setAttribute("axis", this.controller.props?.axis === "vertical" ? "vertical" : "horizontal");
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return html`<m3e-divider ?vertical=${props.axis === "vertical"}></m3e-divider>`;
  }
}

interface TabItem {
  title: string;
  child: A2uiChildRef;
}

/**
 * A2UI `Tabs`: `m3e-tabs` with a `m3e-tab`/`m3e-tab-panel` pair per entry. Only the selected panel's
 * child is mounted, so hidden tabs cost nothing until opened.
 */
export class M3eA2uiTabs extends M3eA2uiElement<typeof TabsApi> {
  static readonly tagName = "m3e-a2ui-tabs";

  static override properties = { activeIndex: { state: true } };
  activeIndex = 0;

  static override styles = css`
    :host {
      display: block;
    }
  `;

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const tabs = (props.tabs ?? []) as TabItem[];
    const active = Math.min(this.activeIndex, Math.max(tabs.length - 1, 0));
    return html`<m3e-tabs
      @change=${(e: Event) => {
        const index = (e.currentTarget as unknown as { selectedIndex: number }).selectedIndex;
        if (index >= 0) this.activeIndex = index;
      }}
    >
      ${tabs.map(
        (tab, i) => html`<m3e-tab for="${this.domId}-panel-${i}" ?selected=${i === active}>${tab.title}</m3e-tab>`,
      )}
      ${tabs.map(
        (tab, i) =>
          html`<m3e-tab-panel id="${this.domId}-panel-${i}">${i === active ? this.renderNode(tab.child) : nothing}</m3e-tab-panel>`,
      )}
    </m3e-tabs>`;
  }
}

/**
 * A2UI `Modal`: the trigger renders in place and `m3e-dialog` holds the content, mounted only while
 * open. A click on the trigger *bubbles* to open the dialog, so a trigger `Button` keeps its own
 * `action`.
 */
export class M3eA2uiModal extends M3eA2uiElement<typeof ModalApi> {
  static readonly tagName = "m3e-a2ui-modal";

  static override properties = { isOpen: { state: true } };
  isOpen = false;

  static override styles = css`
    :host {
      display: inline-block;
    }
    :host .trigger {
      display: contents;
    }
    :host .content {
      outline: none;
    }
  `;

  /**
   * m3e-dialog moves focus only to an `[autofocus]` element; without one, focus stays on the trigger behind
   * the modal. The content wrapper takes it (APG: focus moves into the dialog), and Tab goes on to the first control.
   */
  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return html`<span class="trigger" @click=${() => (this.isOpen = true)}>
        ${props.trigger ? this.renderNode(props.trigger) : nothing}
      </span>
      <m3e-dialog
        dismissible
        ?open=${this.isOpen}
        @closed=${() => (this.isOpen = false)}
      >
        ${this.isOpen && props.content ? html`<div class="content" tabindex="-1" autofocus>${this.renderNode(props.content)}</div>` : nothing}
      </m3e-dialog>`;
  }
}

export const Card: CatalogComponent = implement(CardApi, M3eA2uiCard);
export const Divider: CatalogComponent = implement(DividerApi, M3eA2uiDivider);
export const Tabs: CatalogComponent = implement(TabsApi, M3eA2uiTabs);
export const Modal: CatalogComponent = implement(ModalApi, M3eA2uiModal);
