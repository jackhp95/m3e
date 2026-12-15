import { Catalog } from "@a2ui/web_core";

import { implement, type CatalogComponent, type CatalogElementClass } from "../base";
import { m3eBasicComponents } from "../basic";
import { actionElements } from "./actions";
import { catalogDocument } from "./catalog-document";
import { containerElements } from "./containers";
import { displayElements } from "./display";
import { inputElements } from "./inputs";
import { navigationElements } from "./navigation";

/** Every component this catalog adds to the Basic ones, by catalog name. */
export const m3eExtraElements: Readonly<Record<string, CatalogElementClass>> = {
  ...inputElements,
  ...actionElements,
  ...displayElements,
  ...containerElements,
  ...navigationElements,
};

const document = Catalog.fromJson(catalogDocument);
const basic = new Map(m3eBasicComponents.map((c) => [c.name, c]));

/** The 77 catalog components in document order: the Basic ones drawn with M3E, then each new one with its element. */
export const m3eComponents: readonly CatalogComponent[] = [...document.components.values()].map((api) => {
  const basicOne = basic.get(api.name);
  if (basicOne) return basicOne;
  const element = m3eExtraElements[api.name];
  if (!element) throw new Error(`@m3e/a2ui: catalog component ${api.name} has no element`);
  return implement(api, element);
});

/**
 * The full M3E catalog (`https://jackhp95.github.io/m3e/a2ui/catalog.json`): the 18 Basic
 * components plus 59 Material 3 Expressive ones, all drawn with `@m3e/web`.
 */
export const m3eCatalog: Catalog<CatalogComponent> = document.copyWith({ components: m3eComponents });
