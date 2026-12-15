import { css, html, nothing, type PropertyValues } from "lit";
import type { A2uiChildRef } from "@a2ui/web_core/universal";
import "@m3e/web/app-bar";
import "@m3e/web/bottom-sheet";
import "@m3e/web/carousel";
import "@m3e/web/core";
import "@m3e/web/content-pane";
import "@m3e/web/drawer-container";
import "@m3e/web/expansion-panel";
import "@m3e/web/slide-group";
import "@m3e/web/snackbar";
import "@m3e/web/split-pane";
import "@m3e/web/stepper";
import "@m3e/web/swipe-reveal";
import "@m3e/web/toolbar";
import "@m3e/web/button";

import { bind, icon, itemsOf, Part, partStyles, tagFor } from "./kit";

const el = (e: Event) => e.currentTarget as unknown as Record<string, unknown>;

/** `SlideShow`: `m3e-slide` cycling its children. */
export class M3eA2uiSlideShow extends Part {
  static readonly tagName = tagFor("SlideShow");
  static override primary = "m3e-slide";

  protected override render() {
    return html`<m3e-slide ${bind(this.p)}>${this.kids(this.p.children)}</m3e-slide>`;
  }
}

/** `SlideGroup`: `m3e-slide-group` paging overflowing children. */
export class M3eA2uiSlideGroup extends Part {
  static readonly tagName = tagFor("SlideGroup");
  static override primary = "m3e-slide-group";

  protected override render() {
    return html`<m3e-slide-group ${bind(this.p)}>${this.kids(this.p.children)}</m3e-slide-group>`;
  }
}

/** `Collapsible`: `m3e-collapsible`; `open` is two-way. */
export class M3eA2uiCollapsible extends Part {
  static readonly tagName = tagFor("Collapsible");
  static override primary = "m3e-collapsible";

  protected override render() {
    const p = this.p;
    return html`<m3e-collapsible
      ${bind(p, ["open"])}
      .open=${p.open === true}
      @opened=${(e: Event) => p.setOpen?.(el(e).open === true)}
      @closed=${(e: Event) => p.setOpen?.(el(e).open === true)}
      >${this.kid(p.child)}</m3e-collapsible
    >`;
  }
}

/** `Accordion`: `m3e-accordion` with one `m3e-expansion-panel` per item. */
export class M3eA2uiAccordion extends Part {
  static readonly tagName = tagFor("Accordion");
  static override primary = "m3e-accordion";

  protected override render() {
    const p = this.p;
    return html`<m3e-accordion ?multi=${p.multiple === true}>
      ${itemsOf(p.items).map(
        (item) => html`<m3e-expansion-panel ?disabled=${item.disabled === true}>
          <span slot="header">${item.title}</span>${this.kid(item.child)}
        </m3e-expansion-panel>`,
      )}
    </m3e-accordion>`;
  }
}

/**
 * `Stepper`: `m3e-stepper`; `value` is the zero-based current step. Each step is tied to its panel with
 * `for`/`id`, and the stepper is always driven through `moveTo` (it selects the first step itself once the
 * steps are slotted): setting `selected` on the steps never activates their panels.
 */
export class M3eA2uiStepper extends Part {
  static readonly tagName = tagFor("Stepper");
  static override primary = "m3e-stepper";

  protected override render() {
    const p = this.p;
    return html`<m3e-stepper
      ${bind(p, ["value"])}
      @change=${(e: Event) => {
        const index = el(e).selectedIndex;
        if (typeof index === "number" && index !== p.value) p.setValue?.(index);
      }}
    >
      ${itemsOf(p.steps).map(
        (s, i) => html`<m3e-step slot="step" for="${this.domId}-panel-${i}" ?optional=${s.optional === true}>
            ${s.label}${s.hint ? html`<span slot="hint">${s.hint}</span>` : nothing}
          </m3e-step>
          <m3e-step-panel slot="panel" id="${this.domId}-panel-${i}">${this.kid(s.child)}</m3e-step-panel>`,
      )}
    </m3e-stepper>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    void this.syncStep();
  }

  private async syncStep(): Promise<void> {
    const stepper = this.querySelector("m3e-stepper") as unknown as
      | { selectedIndex: number; steps: readonly unknown[]; moveTo(i: number): boolean; updateComplete: Promise<unknown> }
      | null;
    if (!stepper) return;
    await stepper.updateComplete;
    // The stepper picks its first step on slotchange, which can land a frame after the first render.
    if (stepper.steps.length === 0) await new Promise((resolve) => requestAnimationFrame(resolve));
    const wanted = typeof this.p.value === "number" ? this.p.value : 0;
    if (wanted < stepper.steps.length && stepper.selectedIndex !== wanted) stepper.moveTo(wanted);
  }
}

/** `Toolbar`: `m3e-toolbar` holding its actions. */
export class M3eA2uiToolbar extends Part {
  static readonly tagName = tagFor("Toolbar");
  static override primary = "m3e-toolbar";

  protected override render() {
    return html`<m3e-toolbar ${bind(this.p)}>${this.kids(this.p.children)}</m3e-toolbar>`;
  }
}

/** `AppBar`: `m3e-app-bar` with a title, subtitle, leading component and trailing actions. */
export class M3eA2uiAppBar extends Part {
  static readonly tagName = tagFor("AppBar");
  static override primary = "m3e-app-bar";

  protected override render() {
    const p = this.p;
    return html`<m3e-app-bar ${bind(p, ["title", "subtitle"])}>
      ${p.leading ? html`<span slot="leading">${this.kid(p.leading)}</span>` : nothing}
      <span slot="title">${p.title}</span>
      ${p.subtitle ? html`<span slot="subtitle">${p.subtitle}</span>` : nothing}
      ${(p.trailing as A2uiChildRef[] | undefined)?.length ? html`<span slot="trailing" class="trailing">${this.kids(p.trailing)}</span>` : nothing}
    </m3e-app-bar>`;
  }
}

/** `SplitPane`: `m3e-split-pane`; `value` is two-way. */
export class M3eA2uiSplitPane extends Part {
  static readonly tagName = tagFor("SplitPane");
  static override primary = "m3e-split-pane";
  static override styles = [partStyles, css`:host { display: block; min-height: 10rem; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-split-pane
      ${bind(p, ["value"])}
      aria-label=${p.label ?? nothing}
      .value=${typeof p.value === "number" ? p.value : 50}
      @change=${(e: Event) => {
        const value = el(e).value;
        if (typeof value === "number") p.setValue?.(value);
      }}
    >
      <div slot="start">${this.kid(p.start)}</div>
      <div slot="end">${this.kid(p.end)}</div>
    </m3e-split-pane>`;
  }
}

/** `Drawer`: `m3e-drawer-container` with optional start and end drawers. */
export class M3eA2uiDrawer extends Part {
  static readonly tagName = tagFor("Drawer");
  static override primary = "m3e-drawer-container";
  // A drawer container is as tall as its content; an overlay drawer needs room to open into.
  static override styles = [partStyles, css`:host { display: block; min-height: 16rem; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-drawer-container
      ${bind(p, ["startOpen", "endOpen"])}
      ?start=${p.startOpen === true}
      ?end=${p.endOpen === true}
      @change=${(e: Event) => {
        const t = el(e);
        if (typeof t.start === "boolean" && t.start !== (p.startOpen === true)) p.setStartOpen?.(t.start);
        if (typeof t.end === "boolean" && t.end !== (p.endOpen === true)) p.setEndOpen?.(t.end);
      }}
    >
      ${p.startDrawer ? html`<div slot="start">${this.kid(p.startDrawer)}</div>` : nothing}
      ${p.endDrawer ? html`<div slot="end">${this.kid(p.endDrawer)}</div>` : nothing}
      ${this.kid(p.child)}
    </m3e-drawer-container>`;
  }
}

/** `ScrollContainer`: `m3e-scroll-container`, a bounded vertical scroll region with scroll dividers. */
export class M3eA2uiScrollContainer extends Part {
  static readonly tagName = tagFor("ScrollContainer");
  static override primary = "m3e-scroll-container";
  static override styles = [partStyles, css`:host { display: block; min-height: 0; } m3e-scroll-container { max-height: 100%; }`];

  protected override render() {
    return html`<m3e-scroll-container ${bind(this.p)}>${this.kid(this.p.child)}</m3e-scroll-container>`;
  }
}

/** `ContentPane`: `m3e-content-pane`. */
export class M3eA2uiContentPane extends Part {
  static readonly tagName = tagFor("ContentPane");
  static override primary = "m3e-content-pane";

  protected override render() {
    return html`<m3e-content-pane>${this.kid(this.p.child)}</m3e-content-pane>`;
  }
}

/** `Carousel`: `m3e-carousel`, one `m3e-carousel-item` per child. */
export class M3eA2uiCarousel extends Part {
  static readonly tagName = tagFor("Carousel");
  static override primary = "m3e-carousel";

  protected override render() {
    const p = this.p;
    return html`<m3e-carousel ${bind(p)}>${this.kids(p.children, (child) => html`<m3e-carousel-item>${child}</m3e-carousel-item>`)}</m3e-carousel>`;
  }
}

/** `CarouselGrid`: `m3e-carousel-grid`, one `m3e-carousel-item` per child. */
export class M3eA2uiCarouselGrid extends Part {
  static readonly tagName = tagFor("CarouselGrid");
  static override primary = "m3e-carousel-grid";

  protected override render() {
    const p = this.p;
    return html`<m3e-carousel-grid ${bind(p)}>${this.kids(p.children, (child) => html`<m3e-carousel-item>${child}</m3e-carousel-item>`)}</m3e-carousel-grid>`;
  }
}

/** `SwipeReveal`: `m3e-swipe-reveal` with leading and trailing action buttons. */
export class M3eA2uiSwipeReveal extends Part {
  static readonly tagName = tagFor("SwipeReveal");
  static override primary = "m3e-swipe-reveal";

  protected override render() {
    const p = this.p;
    const actions = (slot: string, list: unknown) =>
      itemsOf(list).length > 0
        ? html`<div slot=${slot} class="actions">
            ${itemsOf(list).map((a) => html`<m3e-button variant="tonal" @click=${() => a.action?.()}>${icon(a.icon, "icon")}${a.label}</m3e-button>`)}
          </div>`
        : nothing;
    return html`<m3e-swipe-reveal ${bind(p)} @dismissed=${() => p.onDismiss?.()}>
      ${actions("leading", p.leadingActions)}${actions("trailing", p.trailingActions)}${this.kid(p.child)}
    </m3e-swipe-reveal>`;
  }
}

/** `BottomSheet`: the trigger renders in place; clicking it opens `m3e-bottom-sheet`. */
export class M3eA2uiBottomSheet extends Part {
  static readonly tagName = tagFor("BottomSheet");
  static override primary = "m3e-bottom-sheet";

  protected override render() {
    const p = this.p;
    return html`<span
        class="trigger"
        @click=${() => (this.querySelector("m3e-bottom-sheet") as unknown as { show(): void } | null)?.show()}
        >${this.kid(p.trigger)}</span
      >
      <m3e-bottom-sheet ${bind(p)}>${this.kid(p.content)}</m3e-bottom-sheet>`;
  }
}

/** `Snackbar`: `m3e-snackbar`; `open` is two-way and the action fires when its button is pressed. */
export class M3eA2uiSnackbar extends Part {
  static readonly tagName = tagFor("Snackbar");
  static override primary = "m3e-snackbar";
  /** m3e-snackbar slides and fades itself in and out regardless of the user's motion preference. */
  static override styles = [
    partStyles,
    css`
      @media (prefers-reduced-motion: reduce) {
        :host m3e-snackbar {
          transition-duration: 0s !important;
          animation-duration: 0s !important;
        }
      }
    `,
  ];

  protected override render() {
    const p = this.p;
    return html`<m3e-snackbar
      ${bind(p, ["open", "action", "message"])}
      .action=${p.actionLabel ?? ""}
      .open=${p.open === true}
      @toggle=${(e: Event) => {
        const t = el(e);
        if (t.open === true) return;
        if (t.isActionTaken === true) p.action?.();
        if (p.open === true) p.setOpen?.(false);
      }}
      >${p.message}</m3e-snackbar
    >`;
  }
}

export const containerElements = {
  SlideShow: M3eA2uiSlideShow,
  SlideGroup: M3eA2uiSlideGroup,
  Collapsible: M3eA2uiCollapsible,
  Accordion: M3eA2uiAccordion,
  Stepper: M3eA2uiStepper,
  Toolbar: M3eA2uiToolbar,
  AppBar: M3eA2uiAppBar,
  SplitPane: M3eA2uiSplitPane,
  Drawer: M3eA2uiDrawer,
  ScrollContainer: M3eA2uiScrollContainer,
  ContentPane: M3eA2uiContentPane,
  Carousel: M3eA2uiCarousel,
  CarouselGrid: M3eA2uiCarouselGrid,
  SwipeReveal: M3eA2uiSwipeReveal,
  BottomSheet: M3eA2uiBottomSheet,
  Snackbar: M3eA2uiSnackbar,
};
