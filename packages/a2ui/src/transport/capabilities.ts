/**
 * `a2uiRendererCapabilities`: how a renderer tells an agent which catalogs it can draw.
 *
 * Source: A2UI A2A extension spec v1.0, "`a2uiRendererCapabilities`" and
 * `specification/v1_0/json/renderer_capabilities.json` (version-keyed; `supportedCatalogIds` required).
 * https://github.com/a2ui-project/a2ui/blob/c6a297ae46567cdb1f3b5b8cf534a2bd0afccb2d/specification/v1_0/extensions/a2a/docs/a2ui_extension_specification.md
 */

/** The spec's version key for the v1.0 capabilities object. */
export const A2UI_CAPABILITIES_VERSION = "1.0";
/** The metadata key the A2A binding (and, by this package's choice, the AG-UI binding) carries them under. */
export const A2UI_RENDERER_CAPABILITIES_KEY = "a2uiRendererCapabilities";

/** Anything with a catalog id: a web_core `Catalog`, or `{ catalogId }`. */
export interface CatalogIdentity {
  readonly id?: string;
  readonly catalogId?: string;
}

export interface RendererCapabilities {
  readonly "1.0": {
    readonly supportedCatalogIds: readonly string[];
    readonly inlineCatalogs?: readonly Readonly<Record<string, unknown>>[];
  };
}

export interface CapabilityOptions {
  /** Full catalog definitions, only for agents that declared `acceptsInlineCatalogs: true`. */
  readonly inlineCatalogs?: readonly Readonly<Record<string, unknown>>[];
}

const idOf = (catalog: CatalogIdentity | string): string | undefined =>
  typeof catalog === "string" ? catalog : (catalog.catalogId ?? catalog.id);

/** The version-keyed capabilities object for `catalogs`: ids in order, de-duplicated, anything without an id dropped. */
export const rendererCapabilities = (
  catalogs: readonly (CatalogIdentity | string)[],
  options: CapabilityOptions = {},
): RendererCapabilities => ({
  "1.0": {
    supportedCatalogIds: [...new Set(catalogs.map(idOf).filter((id): id is string => typeof id === "string" && id !== ""))],
    ...(options.inlineCatalogs ? { inlineCatalogs: options.inlineCatalogs } : {}),
  },
});

/** `{ a2uiRendererCapabilities: ... }`: ready to spread into A2A `message.metadata` or an AG-UI run's `forwardedProps`. */
export const rendererCapabilitiesMetadata = (
  catalogs: readonly (CatalogIdentity | string)[],
  options: CapabilityOptions = {},
): { readonly a2uiRendererCapabilities: RendererCapabilities } => ({
  [A2UI_RENDERER_CAPABILITIES_KEY]: rendererCapabilities(catalogs, options),
});
