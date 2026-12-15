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
