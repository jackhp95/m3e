import { css, html, nothing, type CSSResult, type PropertyValues, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ColumnApi, ListApi, RowApi } from "@a2ui/web_core/catalogs/basic/v1";
import type { A2uiChildRef } from "@a2ui/web_core/universal";
import "@m3e/web/list";

import { implement, type CatalogComponent, M3eA2uiElement } from "../base";

const JUSTIFY: Readonly<Record<string, string>> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  spaceBetween: "space-between",
  spaceAround: "space-around",
  spaceEvenly: "space-evenly",
  stretch: "stretch",
};

const ALIGN: Readonly<Record<string, string>> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
};

const childKey = (child: A2uiChildRef): string =>
  typeof child === "object" ? `${child.basePath}/${child.id}` : String(child);

const flexStyles = (direction: "row" | "column"): CSSResult => css`
  :host {
    display: flex;
    flex-direction: ${direction === "row" ? css`row` : css`column`};
    gap: 0.5rem;
    min-width: 0;
    box-sizing: border-box;
  }
  :host > * {
    min-width: 0;
  }
`;

interface FlexProps {
  children?: A2uiChildRef[];
  justify?: string;
  align?: string;
}

/** Writes the flex alignment onto the host; called from `willUpdate`, never from `render`. */
const applyFlex = (el: HTMLElement, props: FlexProps | undefined): void => {
  el.style.justifyContent = JUSTIFY[props?.justify ?? "start"] ?? "flex-start";
  el.style.alignItems = ALIGN[props?.align ?? "stretch"] ?? "stretch";
};

const renderFlex = (props: FlexProps, render: (c: A2uiChildRef) => unknown): TemplateResult =>
  html`${repeat(props.children ?? [], childKey, (child) => render(child))}`;

/** A2UI `Row`: M3E ships no layout primitive, so this is scoped flex CSS. */
export class M3eA2uiRow extends M3eA2uiElement<typeof RowApi> {
  static readonly tagName = "m3e-a2ui-row";
  static override styles = flexStyles("row");

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    applyFlex(this, this.controller.props as FlexProps | undefined);
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return renderFlex(props as FlexProps, (c) => this.renderNode(c));
  }
}

/** A2UI `Column`: scoped flex CSS. */
export class M3eA2uiColumn extends M3eA2uiElement<typeof ColumnApi> {
  static readonly tagName = "m3e-a2ui-column";
  static override styles = flexStyles("column");

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    applyFlex(this, this.controller.props as FlexProps | undefined);
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    return renderFlex(props as FlexProps, (c) => this.renderNode(c));
  }
}

/**
 * A2UI `List`. Vertical lists are an `m3e-list` with one `m3e-list-item` per child; horizontal lists
 * scroll. A child that has not arrived yet leaves no empty row behind.
 */
export class M3eA2uiList extends M3eA2uiElement<typeof ListApi> {
  static readonly tagName = "m3e-a2ui-list";

  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }
    :host([direction="horizontal"]) .items {
      display: flex;
      flex-direction: row;
      gap: 0.5rem;
      overflow-x: auto;
    }
    :host([direction="horizontal"]) .item {
      flex: none;
    }
    :host m3e-list-item {
      --m3e-list-item-padding-block: 0.25rem;
    }
  `;

  override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const props = this.controller.props;
    this.setAttribute("direction", props?.direction ?? "vertical");
    this.style.alignItems = ALIGN[props?.align ?? ""] ?? "";
  }

  protected override render() {
    const props = this.controller.props;
    if (!props) return nothing;
    const direction = props.direction ?? "vertical";
    const children = ((props.children ?? []) as A2uiChildRef[]).filter((c) => this.isChildResolved(c));
    return direction === "horizontal"
      ? html`<div class="items" role="list">
          ${repeat(children, childKey, (c) => html`<div class="item" role="listitem">${this.renderNode(c)}</div>`)}
        </div>`
      : html`<m3e-list>
          ${repeat(children, childKey, (c) => html`<m3e-list-item>${this.renderNode(c)}</m3e-list-item>`)}
        </m3e-list>`;
  }
}

export const Row: CatalogComponent = implement(RowApi, M3eA2uiRow);
export const Column: CatalogComponent = implement(ColumnApi, M3eA2uiColumn);
export const List: CatalogComponent = implement(ListApi, M3eA2uiList);
