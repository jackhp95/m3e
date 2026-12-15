import { css, html, nothing, type TemplateResult } from "lit";
import "@m3e/web/breadcrumb";
import "@m3e/web/list";
import "@m3e/web/nav-bar";
import "@m3e/web/nav-menu";
import "@m3e/web/nav-rail";
import "@m3e/web/paginator";
import "@m3e/web/toc";
import "@m3e/web/tree";

import { asArray, bind, icon, type Item, itemsOf, Part, partStyles, tagFor } from "./kit";
import { controlStyles } from "../control";
import { safeHref } from "../internal/safe";

const el = (e: Event) => e.currentTarget as unknown as Record<string, unknown>;

/** The `value` of the selected `m3e-nav-item` of a nav bar / nav rail, by position in `items`. */
const selectedValue = (e: Event, items: Item[]): string | undefined => {
  const nav = el(e) as { items?: readonly unknown[]; selected?: unknown };
  const index = nav.items?.indexOf(nav.selected) ?? -1;
  return index >= 0 ? String(items[index]?.value) : undefined;
};

/** Shared by `NavBar` and `NavRail`: one `m3e-nav-item` per destination. */
abstract class NavDestinations extends Part {
  protected destinations(tag: "m3e-nav-bar" | "m3e-nav-rail"): TemplateResult {
    const p = this.p;
    const items = itemsOf(p.items);
    const body = items.map(
      (item) => html`<m3e-nav-item ?selected=${item.value === p.value}>${icon(item.icon, "icon")}${item.label}</m3e-nav-item>`,
    );
    const change = (e: Event) => {
      const value = selectedValue(e, items);
      if (value !== undefined && value !== p.value) p.setValue?.(value);
    };
    return tag === "m3e-nav-bar"
      ? html`<m3e-nav-bar ${bind(p, ["value"])} @change=${change}>${body}</m3e-nav-bar>`
      : html`<m3e-nav-rail ${bind(p, ["value"])} @change=${change}>${body}</m3e-nav-rail>`;
  }
}

/** `NavBar`: `m3e-nav-bar`. */
export class M3eA2uiNavBar extends NavDestinations {
  static readonly tagName = tagFor("NavBar");
  static override primary = "m3e-nav-bar";

  protected override render() {
    return this.destinations("m3e-nav-bar");
  }
}

/** `NavRail`: `m3e-nav-rail`. */
export class M3eA2uiNavRail extends NavDestinations {
  static readonly tagName = tagFor("NavRail");
  static override primary = "m3e-nav-rail";

  protected override render() {
    return this.destinations("m3e-nav-rail");
  }
}

/** `NavMenu`: `m3e-nav-menu`; consecutive items with the same `group` sit under one heading. */
export class M3eA2uiNavMenu extends Part {
  static readonly tagName = tagFor("NavMenu");
  static override primary = "m3e-nav-menu";

  protected override render() {
    const p = this.p;
    const items = itemsOf(p.items);
    const row = (item: Item) =>
      html`<m3e-nav-menu-item ?selected=${item.value === p.value} @click=${() => item.value !== p.value && p.setValue?.(String(item.value))}
        >${icon(item.icon, "icon")}<span slot="label">${item.label}</span></m3e-nav-menu-item
      >`;
    const rows: TemplateResult[] = [];
    for (let i = 0; i < items.length; ) {
      const group = items[i].group as string | undefined;
      let j = i + 1;
      while (group && j < items.length && items[j].group === group) j++;
      rows.push(group ? html`<m3e-nav-menu-item-group><span slot="label">${group}</span>${items.slice(i, j).map(row)}</m3e-nav-menu-item-group>` : row(items[i]));
      i = j;
    }
    return html`<m3e-nav-menu ${bind(p, ["value"])}>${rows}</m3e-nav-menu>`;
  }
}

/** `Breadcrumb`: `m3e-breadcrumb`; the last item is the current location. */
export class M3eA2uiBreadcrumb extends Part {
  static readonly tagName = tagFor("Breadcrumb");
  static override primary = "m3e-breadcrumb";

  protected override render() {
    const p = this.p;
    const items = itemsOf(p.items);
    return html`<m3e-breadcrumb ${bind(p)}>
      ${items.map(
        (item, i) => html`<m3e-breadcrumb-item ?current=${i === items.length - 1} @click=${() => item.action?.()}>${icon(item.icon, "icon")}${item.label}</m3e-breadcrumb-item>`,
      )}
    </m3e-breadcrumb>`;
  }
}

/** `Toc`: `m3e-toc`, one linked `m3e-toc-item` per entry, indented by `depth`. */
export class M3eA2uiToc extends Part {
  static readonly tagName = tagFor("Toc");
  static override primary = "m3e-toc";
  // WCAG 2.5.8: a link is at least 24 CSS px tall.
  static override styles = [partStyles, css`:host m3e-toc-item, :host m3e-toc-item a { display: flex; align-items: center; min-height: 24px; min-width: 24px; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-toc ${bind(p, ["title"])}>
      ${p.title ? html`<span slot="title">${p.title}</span>` : nothing}
      ${itemsOf(p.items).map(
        (item) => {
          const depth = Number(item.depth ?? 1);
          const indent = Number.isFinite(depth) ? Math.min(6, Math.max(0, Math.trunc(depth) - 1)) : 0;
          const href = safeHref(item.href);
          return html`<m3e-toc-item style=${`padding-inline-start:${indent}rem`}>${href === undefined ? html`<span>${item.label}</span>` : html`<a href=${href}>${item.label}</a>`}</m3e-toc-item>`;
        },
      )}
    </m3e-toc>`;
  }
}

/** Nests a flat, depth-ordered node list: a node's children are the following nodes of greater depth. */
interface TreeNode {
  readonly item: Item;
  readonly children: TreeNode[];
}
const nest = (items: Item[]): TreeNode[] => {
  const roots: TreeNode[] = [];
  const stack: Array<{ depth: number; node: TreeNode }> = [];
  for (const item of items) {
    const depth = typeof item.depth === "number" ? item.depth : 0;
    const node: TreeNode = { item, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].depth >= depth) stack.pop();
    (stack.length > 0 ? stack[stack.length - 1].node.children : roots).push(node);
    stack.push({ depth, node });
  }
  return roots;
};

/** `Tree`: `m3e-tree` nested from the flat `items` list. */
export class M3eA2uiTree extends Part {
  static readonly tagName = tagFor("Tree");
  static override primary = "m3e-tree";
  static override fallback = "Tree";
  static override styles = [partStyles, controlStyles];

  private treeNode = (n: TreeNode, selected: string[]): TemplateResult =>
    html`<m3e-tree-item data-value=${String(n.item.value)} ?selected=${selected.includes(String(n.item.value))}>
      ${icon(n.item.icon, "icon")}<span slot="label">${n.item.label}</span>${n.children.map((c) => this.treeNode(c, selected))}
    </m3e-tree-item>`;

  protected override render() {
    const p = this.p;
    const selected = asArray(p.value);
    return html`<m3e-tree
        ${bind(p, ["value", "label"])}
        aria-label=${p.label ?? nothing}
        ?multi=${p.multiple === true}
        @change=${(e: Event) => {
          this.touch();
          const chosen = ((el(e).selected as HTMLElement[] | undefined) ?? []).map((i) => i.dataset.value ?? "");
          p.setValue?.(chosen);
        }}
        >${nest(itemsOf(p.items)).map((n) => this.treeNode(n, selected))}</m3e-tree
      >${this.renderErrors(p)}`;
  }
}

/** The text slots shared by the list-item family. */
const rowSlots = (item: Item, leading?: unknown) => html`${icon(leading ?? item.icon, "leading")}${item.overline ? html`<span slot="overline">${item.overline}</span>` : nothing}${item.headline ?? item.label}${item.supportingText ? html`<span slot="supporting-text">${item.supportingText}</span>` : nothing}`;

/**
 * A list item is a `listitem`, which must sit inside a `list`. Inside an M3E list (or any list role) it
 * stands alone; anywhere else (a lone row in a Column, say) it gets a list of its own.
 */
const inList = (host: Element): boolean => host.parentElement?.closest("m3e-list, m3e-action-list, m3e-selection-list, [role='list']") != null;
const listed = (host: Element, row: TemplateResult): TemplateResult => (inList(host) ? row : html`<m3e-list>${row}</m3e-list>`);

/** `ListItem`: `m3e-list-item`, or `m3e-list-action` when it has an `action`. */
export class M3eA2uiListItem extends Part {
  static readonly tagName = tagFor("ListItem");
  static override primary = "m3e-list-item, m3e-list-action";

  protected override render() {
    const p = this.p;
    const trailing = p.trailingText ? html`<span slot="trailing">${p.trailingText}</span>` : nothing;
    const off = p.disabled === true || p.isValid === false;
    return listed(
      this,
      p.action
        ? html`<m3e-list-action ?disabled=${off} @click=${() => !off && p.action?.()}>${rowSlots(p, p.leadingIcon)}${trailing}</m3e-list-action>`
        : html`<m3e-list-item>${rowSlots(p, p.leadingIcon)}${trailing}</m3e-list-item>`,
    );
  }
}

/** `ActionList`: `m3e-action-list` of rows that each run an action. */
export class M3eA2uiActionList extends Part {
  static readonly tagName = tagFor("ActionList");
  static override primary = "m3e-action-list";

  protected override render() {
    const p = this.p;
    return html`<m3e-action-list ${bind(p)}>
      ${itemsOf(p.items).map((item) => html`<m3e-list-action ?disabled=${item.disabled === true} @click=${() => item.action?.()}>${rowSlots(item)}</m3e-list-action>`)}
    </m3e-action-list>`;
  }
}

/** `SelectionList`: `m3e-selection-list` of `m3e-list-option`s. */
export class M3eA2uiSelectionList extends Part {
  static readonly tagName = tagFor("SelectionList");
  static override primary = "m3e-selection-list";
  static override fallback = "Options";
  static override styles = [partStyles, controlStyles];

  protected override render() {
    const p = this.p;
    const selected = asArray(p.value);
    return html`<m3e-selection-list
        ${bind(p, ["value", "label"])}
        aria-label=${p.label ?? nothing}
        ?multi=${p.multiple === true}
        @change=${(e: Event) => {
          this.touch();
          const chosen = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement & { selected: boolean; value: string }>("m3e-list-option")]
            .filter((o) => o.selected)
            .map((o) => o.value);
          p.setValue?.(chosen);
        }}
      >
        ${itemsOf(p.options).map(
          (o) => html`<m3e-list-option .value=${o.value} ?selected=${selected.includes(String(o.value))}>${rowSlots(o)}</m3e-list-option>`,
        )}
      </m3e-selection-list>
      ${this.renderErrors(p)}`;
  }
}

/** `ExpandableListItem`: `m3e-expandable-list-item` owning nested rows; `open` is two-way. */
export class M3eA2uiExpandableListItem extends Part {
  static readonly tagName = tagFor("ExpandableListItem");
  static override primary = "m3e-expandable-list-item";

  protected override render() {
    const p = this.p;
    return listed(
      this,
      html`<m3e-expandable-list-item
        ${bind(p, ["open"])}
        .open=${p.open === true}
        @opened=${(e: Event) => p.setOpen?.(el(e).open === true)}
        @closed=${(e: Event) => p.setOpen?.(el(e).open === true)}
      >
        ${rowSlots(p)}
        <span slot="items">${this.kids(p.children, (child) => html`<div role="listitem">${child}</div>`)}</span>
      </m3e-expandable-list-item>`,
    );
  }
}

/** `Paginator`: `m3e-paginator`; `pageIndex` and `pageSize` are two-way. */
export class M3eA2uiPaginator extends Part {
  static readonly tagName = tagFor("Paginator");
  static override primary = "m3e-paginator";
  static override styles = [partStyles, css`:host { display: block; }`];

  protected override render() {
    const p = this.p;
    return html`<m3e-paginator
      ${bind(p, ["length", "pageIndex", "pageSize"])}
      .length=${typeof p.length === "number" ? p.length : 0}
      .pageIndex=${typeof p.pageIndex === "number" ? p.pageIndex : 0}
      .pageSize=${typeof p.pageSize === "number" ? p.pageSize : 10}
      @page=${(e: Event) => {
        const t = el(e);
        if (typeof t.pageIndex === "number" && t.pageIndex !== p.pageIndex) p.setPageIndex?.(t.pageIndex);
        if (typeof t.pageSize === "number" && t.pageSize !== p.pageSize) p.setPageSize?.(t.pageSize);
        p.action?.();
      }}
    ></m3e-paginator>`;
  }
}

export const navigationElements = {
  NavBar: M3eA2uiNavBar,
  NavRail: M3eA2uiNavRail,
  NavMenu: M3eA2uiNavMenu,
  Breadcrumb: M3eA2uiBreadcrumb,
  Toc: M3eA2uiToc,
  Tree: M3eA2uiTree,
  ListItem: M3eA2uiListItem,
  ActionList: M3eA2uiActionList,
  SelectionList: M3eA2uiSelectionList,
  ExpandableListItem: M3eA2uiExpandableListItem,
  Paginator: M3eA2uiPaginator,
};
