/**
 * Transport-neutral A2UI wire helpers: the identifiers every binding shares, and pure functions that
 * lift A2UI message lists out of (and into) the carriers the A2A and MCP bindings define.
 *
 * Nothing here touches the DOM, `@a2ui/web_core` or a network, so it is safe in any runtime and is
 * unit-tested against the specification's own example payloads.
 */

/** One A2UI protocol message, untyped on purpose: `MessageProcessor` validates it. */
export type A2uiWireMessage = Readonly<Record<string, unknown>>;

/** Messages recovered from a carrier, plus a human-readable note for every carrier part that was skipped as malformed. */
export interface Extraction {
  readonly messages: readonly A2uiWireMessage[];
  readonly errors: readonly string[];
}

/** Media type of an A2UI message list (A2A DataPart metadata, MCP resources). */
export const A2UI_MIME_TYPE = "application/a2ui+json";
/** Legacy spelling still accepted on input by the official MCP Apps guide. */
export const A2UI_LEGACY_MIME_TYPE = "application/json+a2ui";
/** A2A extension URI for A2UI v1.0. */
export const A2UI_A2A_EXTENSION_URI = "https://a2ui.org/a2a-extension/a2ui/v1.0";
/** MCP `_meta` vendor key that carries A2UI tool-to-resource metadata and UI-only message lists. */
export const A2UI_MCP_META_KEY = "org.a2ui/ui";
/** URI scheme of A2UI MCP resources. */
export const A2UI_URI_SCHEME = "a2ui:";

const EMPTY: Extraction = { messages: [], errors: [] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** True for the A2UI media type (and its legacy spelling), ignoring case and parameters. */
export const isA2uiMimeType = (mimeType: unknown): boolean => {
  if (typeof mimeType !== "string") return false;
  const bare = mimeType.split(";")[0].trim().toLowerCase();
  return bare === A2UI_MIME_TYPE || bare === A2UI_LEGACY_MIME_TYPE;
};

const merge = (parts: readonly Extraction[]): Extraction => ({
  messages: parts.flatMap((p) => p.messages),
  errors: parts.flatMap((p) => p.errors),
});

const failure = (error: string): Extraction => ({ messages: [], errors: [error] });

/** Reads a message list from an already-parsed value: an array, a `{ messages: [...] }` wrapper, or one message. */
export const messagesFromValue = (value: unknown, source = "value"): Extraction => {
  if (Array.isArray(value)) {
    const bad = value.findIndex((m) => !isRecord(m));
    return bad >= 0 ? failure(`${source}: item ${bad} is not an object`) : { messages: value as A2uiWireMessage[], errors: [] };
  }
  if (isRecord(value) && Array.isArray(value.messages)) return messagesFromValue(value.messages, source);
  if (isRecord(value)) return { messages: [value], errors: [] };
  return failure(`${source}: expected an array of A2UI messages`);
};

/** Parses a JSON text that holds an A2UI message list. Malformed JSON is reported, never thrown. */
export const messagesFromJsonText = (text: string, source = "text"): Extraction => {
  try {
    return messagesFromValue(JSON.parse(text), source);
  } catch (error) {
    return failure(`${source}: invalid JSON (${error instanceof Error ? error.message : String(error)})`);
  }
};

// ---- A2A ---------------------------------------------------------------------------------------

/** The slice of an A2A `Part` this package reads. */
export interface A2aPartLike {
  readonly kind?: string;
  readonly data?: unknown;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * The A2UI messages in the A2A `DataPart`s of `parts`.
 *
 * Source: A2UI A2A extension spec v1.0, "Data encoding" (a `DataPart` whose
 * `metadata["mimeType"] === "application/a2ui+json"` carries an array of A2UI messages in `data`).
 * https://github.com/a2ui-project/a2ui/blob/c6a297ae46567cdb1f3b5b8cf534a2bd0afccb2d/specification/v1_0/extensions/a2a/docs/a2ui_extension_specification.md
 * Parts that are not A2UI DataParts are ignored; the list is processed in order and a malformed part
 * does not stop later ones ("Processing Rules").
 */
export const messagesFromA2aParts = (parts: readonly A2aPartLike[] | undefined): Extraction =>
  merge(
    (parts ?? []).map((part, index) => {
      if (!isRecord(part) || (part.kind !== undefined && part.kind !== "data")) return EMPTY;
      const meta: unknown = part.metadata;
      if (!isA2uiMimeType(isRecord(meta) ? meta.mimeType : undefined)) return EMPTY;
      const data = part.data;
      return Array.isArray(data) ? messagesFromValue(data, `a2a part ${index}`) : failure(`a2a part ${index}: DataPart.data must be an array`);
    }),
  );

/** Wraps messages in the A2A `DataPart` the extension spec defines (renderer-to-agent or agent-to-renderer). */
export const a2aDataPart = (messages: readonly A2uiWireMessage[]) => ({
  data: messages,
  kind: "data" as const,
  metadata: { mimeType: A2UI_MIME_TYPE },
});

// ---- MCP ---------------------------------------------------------------------------------------

/** The slice of MCP `TextResourceContents` / `BlobResourceContents` this package reads. */
export interface McpResourceContentsLike {
  readonly uri?: string;
  readonly mimeType?: string;
  readonly text?: string;
  readonly blob?: string;
}

const isA2uiResource = (contents: McpResourceContentsLike): boolean =>
  isA2uiMimeType(contents.mimeType) || (typeof contents.uri === "string" && contents.uri.startsWith(`${A2UI_URI_SCHEME}//`));

const decodeBlob = (blob: string): string => {
  const binary = atob(blob);
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
};

/**
 * The A2UI messages in MCP resource contents (a `resources/read` result's `contents`, or the
 * `resource` of an `EmbeddedResource`).
 *
 * Source: A2UI MCP extension spec v1.0, "Reading Layout Templates" (`a2ui://` URI,
 * `mimeType: "application/a2ui+json"`, `text` = JSON array; a base64 `blob` MAY also be decoded).
 * https://github.com/a2ui-project/a2ui/blob/c6a297ae46567cdb1f3b5b8cf534a2bd0afccb2d/specification/v1_0/extensions/mcp/docs/a2ui_extension_specification.md
 */
export const messagesFromMcpResourceContents = (contents: readonly McpResourceContentsLike[] | undefined): Extraction =>
  merge(
    (contents ?? []).map((item, index) => {
      if (!isRecord(item) || !isA2uiResource(item)) return EMPTY;
      const source = `mcp resource ${item.uri ?? index}`;
      if (typeof item.text === "string") return messagesFromJsonText(item.text, source);
      if (typeof item.blob === "string") {
        try {
          return messagesFromJsonText(decodeBlob(item.blob), source);
        } catch {
          return failure(`${source}: blob is not valid base64`);
        }
      }
      return failure(`${source}: has neither text nor blob`);
    }),
  );

/** The slice of an MCP `CallToolResult` this package reads. */
export interface McpToolResultLike {
  readonly content?: readonly { readonly type?: string; readonly resource?: McpResourceContentsLike }[];
  readonly isError?: boolean;
  readonly _meta?: Readonly<Record<string, unknown>>;
}

/**
 * The A2UI messages in an MCP tool result, in the spec's processing order: first
 * `_meta["org.a2ui/ui"].messages`, then each A2UI `EmbeddedResource` in `content` order.
 *
 * Source: A2UI MCP extension spec v1.0, "Tool Result Encoding" (same SHA as above). A result with
 * `isError: true` yields nothing: the spec forbids applying messages from a failed call.
 * `structuredContent` binding is not interpreted here.
 */
export const messagesFromMcpToolResult = (result: McpToolResultLike | undefined): Extraction => {
  if (!result) return EMPTY;
  if (result.isError === true) return failure("tool result has isError: true; A2UI messages in it were not applied");
  const meta = result._meta?.[A2UI_MCP_META_KEY];
  const fromMeta = isRecord(meta) && meta.messages !== undefined ? messagesFromValue(meta.messages, `_meta["${A2UI_MCP_META_KEY}"].messages`) : EMPTY;
  const embedded = (result.content ?? []).flatMap((block) => (block?.type === "resource" && block.resource ? [block.resource] : []));
  return merge([fromMeta, messagesFromMcpResourceContents(embedded)]);
};

/** Builds the `EmbeddedResource` content block a server tool returns to carry `messages` (spec "Inline `EmbeddedResource` Payloads"). */
export const mcpEmbeddedResource = (uri: string, messages: readonly A2uiWireMessage[]) => ({
  type: "resource" as const,
  resource: { uri, mimeType: A2UI_MIME_TYPE, text: JSON.stringify(messages) },
});
