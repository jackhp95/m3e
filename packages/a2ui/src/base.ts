import { A2uiLitElement, type WebComponentImplementation } from "@a2ui/web_core/universal";
import type { ComponentApi } from "@a2ui/web_core";
import type { PropertyValues } from "lit";

/** A catalog entry: an official component schema paired with its element. */
export type CatalogComponent = WebComponentImplementation;

/** Constructor shape of a catalog element: a custom element carrying its own tag name. */
export type CatalogElementClass = CustomElementConstructor & { readonly tagName: string };

/**
 * Base class of every `@m3e/a2ui` catalog element.
 *
 * Renders into light DOM (inherited from `A2uiLitElement`) so `m3e-theme` tokens cascade, marks the
 * host with `.m3e-a2ui` for host-app styling hooks, and applies the A2UI `weight` as flex-grow.
 */
export abstract class M3eA2uiElement<Api extends ComponentApi = ComponentApi> extends A2uiLitElement<Api> {
  override connectedCallback(): void {
    super.connectedCallback();
    this.classList.add("m3e-a2ui");
  }

  /**
   * After web_core has applied the agent's `accessibility` attributes, name the control from its
   * visible label (`#<domId>-label`) unless the agent supplied an explicit `aria-label`: per ARIA
   * `aria-labelledby` outranks `aria-label`, so leaving both would silently drop the explicit one.
   */
  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const target = this.accessibilityTarget();
    const labelId = `${this.domId}-label`;
    if (!target) return;
    const label = this.querySelector(`[id="${labelId}"]`);
    // An empty label element names nothing: `label: ""` must not leave the control unnamed, so it falls back.
    const named = label !== null && (label.textContent ?? "").trim() !== "";
    if (target.hasAttribute("aria-label") || !named) target.removeAttribute("aria-labelledby");
    else target.setAttribute("aria-labelledby", labelId);
    if (!target.hasAttribute("aria-label") && !named) {
      const fallback = this.fallbackName();
      if (fallback) target.setAttribute("aria-label", fallback);
    }
  }

  /**
   * The accessible name for a control whose agent supplied neither `label` nor an `accessibility` label
   * (an unnamed control fails WCAG 4.1.2). `undefined`: the control is named by its own content.
   */
  protected fallbackName(): string | undefined {
    return undefined;
  }

  /**
   * Re-runs the update once `field` (an M3E form control that renders its native control inside its
   * own shadow root) has rendered, so `accessibilityTarget()` can reach the inner element.
   */
  protected retargetWhenRendered(field: (Element & { updateComplete?: Promise<unknown> }) | null, target: Element | null): void {
    if (!field || target || this.retargeted === field) return;
    this.retargeted = field; // once per field element, so a field that never exposes its control cannot loop
    void field.updateComplete?.then(() => this.requestUpdate());
  }

  private retargeted: Element | null = null;

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const weight = (this.controller?.props as { weight?: unknown } | undefined)?.weight;
    if (typeof weight === "number") this.style.flex = String(weight);
    else this.style.removeProperty("flex");
  }
}

/** Pairs an official component schema with the element that draws it, as a catalog entry. */
export const implement = <Api extends ComponentApi>(api: Api, element: CatalogElementClass): CatalogComponent =>
  ({ ...api, tagName: element.tagName, element }) as unknown as WebComponentImplementation;
