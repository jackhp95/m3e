import { css, html, nothing, noChange, type TemplateResult } from "lit";
import { Directive, directive, PartType, type ElementPart, type PartInfo } from "lit/directive.js";
import { repeat } from "lit/directives/repeat.js";
import type { A2uiChildRef } from "@a2ui/web_core/universal";
import "@m3e/web/icon";

import { M3eA2uiControl } from "../control";
import { symbolFor } from "../internal/icons";

/** Resolved props of a catalog component: web_core has already turned every Dynamic value into plain data. */
export type P = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** One entry of a structured `items` / `options` / `actions` array, after resolution. */
export type Item = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** `m3e-a2ui-` + the kebab-case component name: `FabMenu` → `m3e-a2ui-fab-menu`. */
export const tagFor = (name: string): string => `m3e-a2ui-${name.replace(/[A-Z]/g, (c, i: number) => (i ? "-" : "") + c.toLowerCase())}`;

/** Props that never reach an m3e element: envelope, accessibility and `@checks` plumbing. */
const PLUMBING = new Set(["component", "id", "weight", "accessibility", "isValid", "validationErrors"]);

/**
 * Element directive: assigns every *scalar* resolved prop that the element has as a member
 * (`variant`, `disabled`, `size`, ...) — the properties generated from the manifest. Props the
 * component handles itself are named in `skip`. Read-only members and unset props are left alone.
 */
class BindProps extends Directive {
  constructor(info: PartInfo) {
    super(info);
    if (info.type !== PartType.ELEMENT) throw new Error("bind() is an element directive");
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  render(_props: P, _skip?: readonly string[]) {
    return noChange;
  }
  override update(part: ElementPart, [props, skip]: [P, (readonly string[])?]) {
    const el = part.element as unknown as P;
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || typeof value === "object" || typeof value === "function") continue;
      if (PLUMBING.has(key) || skip?.includes(key) || !(key in el)) continue;
      try {
        if (el[key] !== value) el[key] = value;
      } catch {
        /* a read-only member of this element: not ours to set */
      }
    }
    return noChange;
  }
}
export const bind = directive(BindProps);

/** An `m3e-icon` from a Material Symbols name (A2UI camelCase is accepted), optionally slotted. */
export const icon = (name: unknown, slot?: string): TemplateResult | typeof nothing => {
  if (typeof name !== "string" || name === "") return nothing;
  const symbol = symbolFor(name);
  return html`<m3e-icon slot=${slot ?? nothing} aria-hidden="true" name=${symbol.name} ?filled=${symbol.filled}></m3e-icon>`;
};

/** A stable `repeat` key for a child reference. */
export const childKey = (child: A2uiChildRef): string => (typeof child === "string" ? child : `${child.id}:${child.basePath}`);

/** The structured entries of an array prop, or none. */
export const itemsOf = (value: unknown): Item[] => (Array.isArray(value) ? (value as Item[]) : []);

/** Strings from a string, a string array or nothing. */
export const asArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : typeof value === "string" && value !== "" ? [value] : [];

/** Shared by every `Part`: the host is a block unless the component says otherwise. */
export const partStyles = css`
  :host {
    display: block;
  }
  :host(.inline) {
    display: inline-block;
  }
`;

/**
 * Base of the m3e catalog elements. `primary` names the m3e element that carries the control, so
 * `accessibility` attributes from the agent land on it.
 */
export abstract class Part extends M3eA2uiControl {
  static primary = "";
  /** Accessible name of last resort for a control that has neither a visible `label` nor an `accessibility` label. */
  static fallback = "";
  static override styles = [partStyles];

  /** The component's resolved props (empty before the first resolution). */
  protected get p(): P {
    return (this.controller.props ?? {}) as P;
  }

  /** Renders every resolved child of a `ChildList` prop. */
  protected kids(list: unknown, wrap?: (child: TemplateResult, ref: A2uiChildRef) => TemplateResult): TemplateResult {
    const refs = ((list ?? []) as A2uiChildRef[]).filter((c) => this.isChildResolved(c));
    return html`${repeat(refs, childKey, (c) => (wrap ? wrap(html`${this.renderNode(c)}`, c) : html`${this.renderNode(c)}`))}`;
  }

  /** Renders one `Child` prop, or nothing. */
  protected kid(ref: unknown): TemplateResult | typeof nothing {
    return ref ? html`${this.renderNode(ref as A2uiChildRef)}` : nothing;
  }

  /** A form-field-less label above a control. */
  protected labelled(text: unknown) {
    return text ? html`<span class="label" id="${this.domId}-label">${text}</span>` : nothing;
  }

  protected override fallbackName(): string | undefined {
    return (this.constructor as typeof Part).fallback || undefined;
  }

  protected override accessibilityTarget(): Element | null {
    const selector = (this.constructor as typeof Part).primary;
    return selector ? this.querySelector(selector) : null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.classList.add("m3e-a2ui-part");
  }
}

export type PartClass = typeof Part & { readonly tagName: string };
