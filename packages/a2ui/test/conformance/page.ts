/**
 * In-page half of the A2UI adapter conformance run.
 *
 * Ported from upstream's `typescript/renderers/lit/src/tests/adapter_harness.ts` (Apache-2.0, see
 * `test/fixtures/official/NOTICE.md`), with the verification code kept as close to the original as
 * possible so the same fixtures prove the same things. What changed, and only this:
 *  - it runs in real Chromium instead of jsdom, and `node:assert` is replaced by `./assert`;
 *  - the catalog under test is `m3eBasicCatalog` (plus the harness' `incrementCounter` function);
 *  - the operations that *drive* the UI (`user_input`, `user_gesture`) are executed from Node with
 *    real Playwright input, so the in-page code here only prepares, settles and verifies;
 *  - DOM checks that named a stock element's class names (`.a2ui-textfield`, `a2ui-basic-button`,
 *    `input[type=checkbox]`, …) are done against the M3E elements instead (see `verifyDom`).
 */
import "@a2ui/lit";
import "@m3e/web/theme";
import { html } from "lit";
import { z } from "zod";
import {
  Catalog,
  MessageProcessor,
  ResolvedBinding,
  getValue,
  isComponentNode,
  type ComponentNode,
  type FunctionImplementation,
  type ProcessableMessage,
  type SurfaceModel,
} from "@a2ui/web_core";
import { A2uiLitElement } from "@a2ui/web_core/universal";
import { RendererToAgentMessageSchema } from "@a2ui/web_core/v1_0";

import { m3eBasicCatalog, m3eCatalog } from "../../src/index";
import { assert } from "./assert";

type Api = never;
type Json = Record<string, unknown>;

interface Surface extends HTMLElement {
  surface?: SurfaceModel<Api>;
  rootNode?: ComponentNode<Api>;
}

export interface ExpectedViewNode {
  id: string;
  type?: string;
  state?: string;
  occupiesLayout?: boolean;
  text?: string;
  value?: unknown;
  url?: string;
  name?: string;
  axis?: string;
  badgeText?: string;
  isValid?: boolean;
  validationErrors?: string[];
  validationResults?: unknown[];
  hints?: string[];
  children?: ExpectedViewNode[];
}

export interface Step {
  op: "process_messages" | "user_input" | "user_gesture" | "programmatic_invoke" | "unmount_surface";
  messages?: ProcessableMessage[];
  targetNode?: string;
  inputValue?: unknown;
  userActivation?: boolean;
  expectViewTree?: ExpectedViewNode;
  expectDataModel?: Json;
  expectSameViewIdentity?: string[];
  expectNewViewIdentity?: string[];
  expectDisposedNodes?: string[];
  expectSurfaceRemoved?: boolean;
  expectActions?: Array<{ name: string; surfaceId: string; sourceComponentId: string; context?: Json }>;
  expectErrors?: Array<{ code?: string; surfaceId?: string; message?: string }>;
  expectOutbound?: Json[];
  expectThemeAbsent?: boolean;
  expectActiveSubscriptions?: number;
}

export interface SecondaryCatalogSpec {
  catalogId: string;
  protocolVersion?: string;
  components?: Record<string, unknown>;
  functions?: Record<string, unknown>;
}

export interface CaseSpec {
  name: string;
  protocolVersion?: string;
  strictMode?: boolean;
  catalogs?: SecondaryCatalogSpec[];
  /** Run the case against the full M3E catalog instead of the M3E Basic catalog. */
  m3e?: boolean;
}

interface Session {
  processor: MessageProcessor<Api>;
  surface?: SurfaceModel<Api>;
  surfaceEl?: Surface;
  recordedActions: Json[];
  recordedErrors: Array<{ code: string; message: string; surfaceId: string }>;
  recordedOutbound: Json[];
  protocolVersion: string;
  priorIdentities: Map<string, HTMLElement>;
  priorNodes: Map<string, ComponentNode<Api>>;
  lastCallId: string;
}

// ---------------------------------------------------------------------------------------------
// Catalogs

const incrementCounter: FunctionImplementation = {
  name: "incrementCounter",
  returnType: "void",
  schema: z.object({
    path: z.string().optional(),
    targetPath: z.string().optional(),
    step: z.any().optional(),
    amount: z.any().optional(),
  }),
  execute: (args: { path?: string; targetPath?: string; step?: number; amount?: number },
    context: { dataModel: { get(path: string): unknown; set(path: string, value: unknown): void } },
  ) => {
    const targetPath = args.path ?? args.targetPath ?? "/counter";
    const delta = args.step ?? args.amount ?? 1;
    context.dataModel.set(targetPath, Number(context.dataModel.get(targetPath) ?? 0) + delta);
  },
} as unknown as FunctionImplementation;

/** The catalog under test: the M3E Basic catalog plus the harness' `incrementCounter`. */
const augmentedCatalog = (m3e = false): Catalog<Api> => {
  const base = (m3e ? m3eCatalog : m3eBasicCatalog) as unknown as Catalog<Api>;
  return new Catalog<Api>(
    base.id,
    base.protocolVersion ?? "1.0",
    Array.from(base.components.values()),
    [...Array.from(base.functions?.values() ?? []), incrementCounter],
    base.themeSchema,
    base.instructions,
  );
};

/** A secondary, custom catalog (the harness' stand-in for "some other vendor's components"). */
const secondaryCatalog = (spec: SecondaryCatalogSpec): Catalog<Api> => {
  const badgeSchema = z.object({ badgeText: z.string().optional() });
  const components = Object.keys(spec.components ?? {}).map((name) => {
    const tagName = `a2ui-conformance-${name.toLowerCase()}`;
    let element = customElements.get(tagName);
    if (!element) {
      class CustomBadge extends A2uiLitElement<Api> {
        override createRenderRoot() {
          return this;
        }
        protected override render() {
          const props = this.controller?.props as Json | undefined;
          return html`<span class="a2ui-custom-badge">${String(props?.badgeText ?? "")}</span>`;
        }
      }
      customElements.define(tagName, CustomBadge);
      element = CustomBadge;
    }
    return { name, tagName, element, schema: badgeSchema };
  });
  const functions = Object.entries(spec.functions ?? {}).map(([name, def]) => {
    const record = def as Json;
    return {
      name,
      returnType: record["returnType"] ?? "any",
      schema: z.object({}).passthrough(),
      allowedCallers: record["allowedCallers"],
      requiresUserActivation: record["requiresUserActivation"],
    } as unknown as FunctionImplementation;
  });
  return new Catalog<Api>(spec.catalogId, (spec.protocolVersion ?? "v1.0") as "v1.0", components as never, functions);
};

// ---------------------------------------------------------------------------------------------
// DOM / node lookups (unchanged from upstream: they only rely on `A2uiLitElement`'s public state)

const findDomElementByComponentId = (container: HTMLElement, componentId: string): HTMLElement | undefined => {
  for (const el of Array.from(container.querySelectorAll("*"))) {
    if ((el as unknown as A2uiLitElement<Api>).context?.componentModel.id === componentId) return el as HTMLElement;
  }
  return undefined;
};

const findDomElementForNode = (container: HTMLElement, target: ComponentNode<Api>): HTMLElement | undefined => {
  for (const el of Array.from(container.querySelectorAll("*"))) {
    const a2uiEl = el as unknown as {
      node?: ComponentNode<Api>;
      context?: { componentModel: { id: string }; dataContext: { path: string } };
    };
    if (a2uiEl.node === target) return el as HTMLElement;
    if (
      a2uiEl.node === undefined &&
      a2uiEl.context?.componentModel.id === target.componentId &&
      a2uiEl.context?.dataContext.path === target.dataPath
    ) {
      return el as HTMLElement;
    }
  }
  return undefined;
};

/**
 * Child nodes in the declared view tree. Tabs expose the active tab's child and Modal its trigger
 * (plus its content while open). Upstream read `activeIndex`/`isOpen` off its stock elements; ours
 * expose the same two facts as `activeIndex` / `isOpen` properties on the host (see `container.ts`).
 */
const getDirectChildNodes = (node: ComponentNode<Api>, surfaceEl?: Surface): Array<ComponentNode<Api>> => {
  const props = getValue(node.props) as Json;
  if (Array.isArray(props.children)) return props.children.filter(isComponentNode) as Array<ComponentNode<Api>>;
  if (isComponentNode(props.child)) return [props.child as ComponentNode<Api>];
  if (Array.isArray(props.tabs)) {
    const domEl = surfaceEl ? findDomElementForNode(surfaceEl, node) : undefined;
    const activeIndex = (domEl as unknown as { activeIndex?: number })?.activeIndex ?? 0;
    const active = (props.tabs as Array<{ child?: unknown }>)[activeIndex];
    return active && isComponentNode(active.child) ? [active.child as ComponentNode<Api>] : [];
  }
  if (isComponentNode(props.trigger)) {
    const children = [props.trigger as ComponentNode<Api>];
    const domEl = surfaceEl ? findDomElementForNode(surfaceEl, node) : undefined;
    const isOpen = (domEl as unknown as { isOpen?: boolean })?.isOpen === true;
    if (isOpen && isComponentNode(props.content)) children.push(props.content as ComponentNode<Api>);
    return children;
  }
  return [];
};

const resolveIdentityElement = (surfaceEl: Surface, identityPath: string): HTMLElement | undefined => {
  if (identityPath === "root") return findDomElementByComponentId(surfaceEl, "root");
  const match = /^root\/children\/(\d+)$/.exec(identityPath);
  if (match && surfaceEl.rootNode) {
    const target = getDirectChildNodes(surfaceEl.rootNode)[Number(match[1])];
    return target ? findDomElementForNode(surfaceEl, target) : undefined;
  }
  return findDomElementByComponentId(surfaceEl, identityPath);
};

const snapshotViewIdentities = (surfaceEl: Surface | undefined): Map<string, HTMLElement> => {
  const map = new Map<string, HTMLElement>();
  if (!surfaceEl?.rootNode) return map;
  const rootEl = resolveIdentityElement(surfaceEl, "root");
  if (rootEl) map.set("root", rootEl);
  getDirectChildNodes(surfaceEl.rootNode).forEach((child, index) => {
    const el = findDomElementForNode(surfaceEl, child);
    if (el) map.set(`root/children/${index}`, el);
  });
  return map;
};

const snapshotNodes = (surfaceEl: Surface | undefined): Map<string, ComponentNode<Api>> => {
  const map = new Map<string, ComponentNode<Api>>();
  if (!surfaceEl?.rootNode) return map;
  const visit = (node: ComponentNode<Api>, path: string): void => {
    map.set(path, node);
    map.set(node.componentId, node);
    getDirectChildNodes(node).forEach((child, idx) => visit(child, `${path}/children/${idx}`));
  };
  visit(surfaceEl.rootNode, "root");
  return map;
};

// ---------------------------------------------------------------------------------------------
// Verification

const unwrapProp = (val: unknown): unknown => (val instanceof ResolvedBinding ? val.value : val);

const assertNodeScalarProps = (surfaceEl: Surface | undefined, actual: ComponentNode<Api>, expected: ExpectedViewNode): void => {
  const props = getValue(actual.props) as Json;
  const host = () => (surfaceEl ? findDomElementForNode(surfaceEl, actual) : undefined);
  if (expected.text !== undefined) {
    assert.equal(unwrapProp(props.text), expected.text);
    if (surfaceEl) assert.ok(host()?.textContent?.includes(expected.text), `rendered text of "${actual.componentId}" lacks "${expected.text}"`);
  }
  if (expected.value !== undefined) assert.deepEqual(unwrapProp(props.value), expected.value);
  if (expected.url !== undefined) {
    assert.equal(unwrapProp(props.url), expected.url);
    const media = host()?.querySelector("img, video, audio");
    if (media) assert.equal(media.getAttribute("src"), expected.url);
  }
  if (expected.name !== undefined) assert.equal(unwrapProp(props.name), expected.name);
  if (expected.axis !== undefined) assert.equal(unwrapProp(props.axis), expected.axis);
  if (expected.badgeText !== undefined) {
    assert.equal(unwrapProp(props.badgeText), expected.badgeText);
    if (surfaceEl) assert.ok(host()?.textContent?.includes(expected.badgeText));
  }
  if (expected.isValid !== undefined) assert.equal(props.isValid, expected.isValid);
  if (expected.validationErrors !== undefined) assert.deepEqual(props.validationErrors, expected.validationErrors);
  if (expected.validationResults !== undefined) assert.deepEqual(props.validationResults, expected.validationResults);
  if (expected.hints !== undefined && surfaceEl) {
    for (const hint of expected.hints) assert.ok(host()?.textContent?.includes(hint), `hint "${hint}" not rendered`);
  }
};

const assertViewTree = (actual: ComponentNode<Api> | undefined, expected: ExpectedViewNode, surfaceEl: Surface | undefined): void => {
  assert.ok(actual, `Expected view node for "${expected.id}"`);
  assert.equal(actual.componentId, expected.id);
  if (expected.type !== undefined) assert.equal(actual.type, expected.type);
  if (expected.state !== undefined) assert.equal(actual.state, expected.state);
  if (expected.occupiesLayout !== undefined && surfaceEl) {
    const domEl = findDomElementForNode(surfaceEl, actual);
    const occupies = domEl !== undefined && !domEl.hidden && getComputedStyle(domEl).display !== "none";
    assert.equal(occupies, expected.occupiesLayout);
  }
  if (actual.state === "resolved" && surfaceEl) {
    assert.ok(findDomElementForNode(surfaceEl, actual), `Expected mounted DOM element for "${actual.componentId}"`);
  }
  assertNodeScalarProps(surfaceEl, actual, expected);
  if (expected.children !== undefined) {
    const children = getDirectChildNodes(actual, surfaceEl);
    assert.equal(children.length, expected.children.length, `Child count mismatch on "${actual.componentId}"`);
    expected.children.forEach((child, i) => assertViewTree(children[i], child, surfaceEl));
  }
};

const isMatchAny = (v: unknown): boolean =>
  typeof v === "object" && v !== null && !Array.isArray(v) && Object.keys(v).length === 1 && (v as Json)["$match"] === "any";

const assertMatchesExpectedOutbound = (actual: unknown, expected: unknown, where: string): void => {
  if (isMatchAny(expected)) {
    assert.ok(actual !== undefined && actual !== null, `${where}: expected defined non-null value for {$match: "any"}`);
    return;
  }
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), `${where}: expected array`);
    assert.equal(actual.length, expected.length, `${where}: array length mismatch`);
    expected.forEach((item, i) => assertMatchesExpectedOutbound(actual[i], item, `${where}[${i}]`));
    return;
  }
  if (typeof expected === "object" && expected !== null) {
    assert.ok(typeof actual === "object" && actual !== null && !Array.isArray(actual), `${where}: expected object`);
    const a = actual as Json;
    const e = expected as Json;
    assert.deepEqual(Object.keys(a).sort(), Object.keys(e).sort(), `${where}: object keys mismatch`);
    for (const key of Object.keys(e)) assertMatchesExpectedOutbound(a[key], e[key], `${where}.${key}`);
    return;
  }
  assert.equal(actual, expected, `${where}: value mismatch`);
};

const validateOutboundEnvelopes = (envelopes: Json[]): void => {
  envelopes.forEach((env, i) => {
    const parsed = RendererToAgentMessageSchema.safeParse(env);
    assert.ok(parsed.success, `recordedOutbound[${i}] failed protocol schema validation: ${parsed.success ? "" : JSON.stringify(parsed.error.issues)}`);
  });
};

const countActiveSurfaceSubscriptions = (surface: SurfaceModel<Api>): number => {
  const listeners = (source: unknown) => (source as { listeners: Set<unknown> }).listeners.size;
  const created = listeners(surface.componentsModel.onCreated);
  const deleted = listeners(surface.componentsModel.onDeleted);
  const data = (surface.dataModel as unknown as { subscriptions: Map<string, Set<unknown>> }).subscriptions.size;
  return created + deleted + data;
};

const frameActionEnvelope = (action: Json, version: string): Json => ({
  version,
  action: {
    name: action.name,
    surfaceId: action.surfaceId,
    sourceComponentId: action.sourceComponentId,
    timestamp: action.timestamp,
    context: action.context ?? {},
    ...(action.userMessage !== undefined ? { userMessage: action.userMessage } : {}),
    ...(action.metadata !== undefined ? { metadata: action.metadata } : {}),
  },
});

const frameErrorEnvelope = (err: Json, surfaceId: string, version: string): Json => ({
  version,
  error: {
    code: err.code,
    message: err.message,
    ...(typeof err.functionCallId === "string"
      ? { functionCallId: err.functionCallId }
      : { surfaceId: typeof err.surfaceId === "string" ? err.surfaceId : surfaceId }),
    ...(typeof err.path === "string" ? { path: err.path } : {}),
  },
});

const verifyStep = (session: Session, step: Step): void => {
  if (step.expectViewTree) assertViewTree(session.surfaceEl?.rootNode, step.expectViewTree, session.surfaceEl);
  if (step.expectDataModel && session.surface) assert.deepEqual(session.surface.dataModel.get("/"), step.expectDataModel);
  if (step.expectSameViewIdentity) {
    for (const path of step.expectSameViewIdentity) {
      const before = session.priorIdentities.get(path);
      const after = session.surfaceEl && resolveIdentityElement(session.surfaceEl, path);
      assert.ok(before && after, `Missing view identity for "${path}"`);
      assert.equal(after, before, `Expected view identity to be preserved for "${path}"`);
    }
  }
  if (step.expectNewViewIdentity) {
    for (const path of step.expectNewViewIdentity) {
      const before = session.priorIdentities.get(path);
      const after = session.surfaceEl && resolveIdentityElement(session.surfaceEl, path);
      assert.ok(before && after, `Missing view identity for "${path}"`);
      assert.notEqual(after, before, `Expected new view identity for "${path}"`);
    }
  }
  if (step.expectDisposedNodes) {
    for (const id of step.expectDisposedNodes) {
      const prev = session.priorNodes.get(id);
      assert.ok(prev, `Expected prior node "${id}"`);
      assert.equal(prev.disposed, true, `Expected node "${id}" to be disposed`);
      if (session.surfaceEl) assert.equal(findDomElementByComponentId(session.surfaceEl, id), undefined, `Expected node "${id}" DOM element to be unmounted`);
    }
  }
  if (step.expectSurfaceRemoved) {
    assert.ok(session.surface, "Expected prior surface for expectSurfaceRemoved");
    assert.equal(session.processor.model.getSurface(session.surface.id), undefined);
    const surface = session.surface as unknown as { isDisposed?: boolean; disposed?: boolean };
    assert.equal(Boolean(surface.isDisposed ?? surface.disposed), true);
    assert.ok(!session.surfaceEl?.isConnected || session.surfaceEl.children.length === 0);
  }
  if (step.expectActions !== undefined) assert.deepEqual(session.recordedActions, step.expectActions);
  if (step.expectErrors !== undefined) {
    assert.equal(session.recordedErrors.length, step.expectErrors.length, "recorded error count");
    step.expectErrors.forEach((exp, i) => {
      const act = session.recordedErrors[i];
      if (exp.code !== undefined) assert.equal(act.code, exp.code);
      if (exp.surfaceId !== undefined) assert.equal(act.surfaceId, exp.surfaceId);
      if (exp.message !== undefined) assert.ok(act.message.includes(exp.message), `error message "${act.message}" lacks "${exp.message}"`);
    });
  }
  validateOutboundEnvelopes(session.recordedOutbound);
  if (step.expectOutbound !== undefined) {
    assert.equal(session.recordedOutbound.length, step.expectOutbound.length, `expectOutbound length mismatch: actual=${session.recordedOutbound.length}`);
    step.expectOutbound.forEach((exp, i) => assertMatchesExpectedOutbound(session.recordedOutbound[i], exp, `expectOutbound[${i}]`));
  }
  if (step.expectThemeAbsent && session.surface && session.surfaceEl) {
    assert.deepEqual(session.surface.theme ?? {}, {});
    for (const el of Array.from(session.surfaceEl.querySelectorAll("*"))) {
      const htmlEl = el as HTMLElement;
      assert.equal(htmlEl.style.getPropertyValue("--a2ui-color-primary"), "");
      const inline = (htmlEl.getAttribute("style") ?? "").toLowerCase();
      assert.ok(!inline.includes("#ff00aa") && !inline.includes("255, 0, 170"));
    }
  }
  if (step.expectActiveSubscriptions !== undefined && session.surface) {
    assert.equal(countActiveSurfaceSubscriptions(session.surface), step.expectActiveSubscriptions);
  }
};

// ---------------------------------------------------------------------------------------------
// Session

let session: Session | undefined;
const current = (): Session => {
  assert.ok(session, "no conformance session started");
  return session;
};

const settle = async (root: HTMLElement | undefined): Promise<void> => {
  if (!root) return;
  for (let pass = 0; pass < 3; pass++) {
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
    for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
      const lit = el as unknown as { updateComplete?: Promise<boolean> };
      if (lit.updateComplete) await lit.updateComplete;
    }
  }
  // Markdown renders asynchronously; wait for every Text to land before judging its content.
  while (root.querySelector(".no-markdown-renderer")) await new Promise<void>((r) => requestAnimationFrame(() => r()));
};

const mountSurface = (): void => {
  const s = current();
  if (s.surfaceEl) return;
  const surface =
    s.processor.model.getSurface("adapter_surface") ?? s.processor.model.surfacesMap.values().next().value;
  assert.ok(surface, "Expected surface to exist in MessageProcessor");
  s.surface = surface as SurfaceModel<Api>;
  surface.onAction.subscribe((action) => {
    const record = action as unknown as Json;
    s.recordedActions.push({
      name: record.name,
      surfaceId: record.surfaceId,
      sourceComponentId: record.sourceComponentId,
      context: record.context,
    });
    s.recordedOutbound.push(frameActionEnvelope(record, s.protocolVersion));
  });
  surface.onError.subscribe((err) => {
    const record = err as unknown as Json;
    s.recordedErrors.push({ code: String(record.code), message: String(record.message), surfaceId: surface.id });
    s.recordedOutbound.push(frameErrorEnvelope(record, surface.id, s.protocolVersion));
  });
  const el = document.createElement("a2ui-surface") as Surface;
  document.querySelector("m3e-theme")!.append(el);
  el.surface = surface as SurfaceModel<Api>;
  s.surfaceEl = el;
};

const substituteLastCallId = (value: unknown, lastCallId: string): unknown => {
  if (Array.isArray(value)) return value.map((item) => substituteLastCallId(item, lastCallId));
  if (value && typeof value === "object") {
    const rec = value as Json;
    if (rec["$ref"] === "lastCallId" && Object.keys(rec).length === 1) return lastCallId;
    return Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, substituteLastCallId(v, lastCallId)]));
  }
  return value;
};

/** Clicks and typing happen in Node; this lists what it needs to know about the target. */
const describeTarget = (componentId: string) => {
  const s = current();
  assert.ok(s.surfaceEl, "no surface mounted");
  const host = findDomElementByComponentId(s.surfaceEl, componentId);
  assert.ok(host, `Expected host element for "${componentId}"`);
  s.surfaceEl.querySelectorAll("[data-conformance-target]").forEach((el) => el.removeAttribute("data-conformance-target"));
  host.setAttribute("data-conformance-target", "");
  const model = (host as unknown as A2uiLitElement<Api>).context!.componentModel;
  return { tag: host.tagName.toLowerCase(), type: model.type as string, properties: JSON.parse(JSON.stringify(model.properties)) as Json };
};

const harness = {
  /** Starts a fresh session for one case. */
  begin(spec: CaseSpec): void {
    document.body.replaceChildren();
    const theme = document.createElement("m3e-theme");
    theme.setAttribute("color", "#6750a4");
    document.body.append(theme);
    const protocolVersion = spec.protocolVersion ?? "1.0";
    const catalogs = [augmentedCatalog(spec.m3e === true), ...(spec.catalogs ?? []).map(secondaryCatalog)];
    const validationConfig =
      spec.strictMode === true
        ? { allowOrphanComponents: false, allowDanglingReferences: false, allowMissingRoot: false, allowUnknownElements: false }
        : spec.strictMode === false
          ? { allowOrphanComponents: true, allowDanglingReferences: true, allowMissingRoot: true, allowUnknownElements: true }
          : undefined;
    const recordedOutbound: Json[] = [];
    const processor = new MessageProcessor<Api>(catalogs as never, undefined, {
      validationConfig,
      outboundListener: (msg: unknown) => {
        recordedOutbound.push(structuredClone(msg) as Json);
        const call = (msg as Json)?.["callAgentFunction"] as Json | undefined;
        if (call && typeof call["functionCallId"] === "string") current().lastCallId = call["functionCallId"];
      },
    } as never);
    session = {
      processor,
      recordedActions: [],
      recordedErrors: [],
      recordedOutbound,
      protocolVersion,
      priorIdentities: new Map(),
      priorNodes: new Map(),
      lastCallId: "",
    };
    processor.model.onSurfaceDeleted.subscribe((id: string) => {
      if (session?.surface?.id === id) session.surfaceEl?.remove();
    });
    (window as unknown as { openCalls: unknown[] }).openCalls = [];
    window.open = (...args: unknown[]) => {
      (window as unknown as { openCalls: unknown[] }).openCalls.push(args);
      return null;
    };
  },

  /** Resets the per-step recordings and takes the "before" snapshots the identity checks compare to. */
  prepare(): void {
    const s = current();
    s.recordedActions = [];
    s.recordedErrors = [];
    s.recordedOutbound.length = 0;
    s.priorIdentities = snapshotViewIdentities(s.surfaceEl);
    s.priorNodes = snapshotNodes(s.surfaceEl);
  },

  /** `process_messages`: the first `createSurface` mounts an `<a2ui-surface>` for it. */
  processMessages(messages: ProcessableMessage[]): void {
    const s = current();
    const resolved = substituteLastCallId(messages, s.lastCallId) as ProcessableMessage[];
    if (s.surfaceEl) return void s.processor.processMessages(resolved);
    for (const msg of resolved) {
      s.processor.processMessages([msg]);
      if ("createSurface" in (msg as Json)) mountSurface();
    }
  },

  unmountSurface(): void {
    current().surfaceEl?.remove();
  },

  /** `programmatic_invoke`: resolves the node's action without any user gesture. */
  programmaticInvoke(componentId: string, userActivation: boolean): void {
    const s = current();
    const host = s.surfaceEl && (findDomElementByComponentId(s.surfaceEl, componentId) as unknown as A2uiLitElement<Api> | undefined);
    const rawAction = host?.context?.componentModel.properties.action as Json | undefined;
    assert.ok(rawAction && host?.context, `Expected action on "${componentId}"`);
    (host.context.dataContext as unknown as { resolveAction(a: Json, o: Json): void }).resolveAction(rawAction, { userActivation });
  },

  describeTarget,
  settle: () => settle(current().surfaceEl),
  verify: (step: Step): void => verifyStep(current(), step),
  openCalls: (): number => (window as unknown as { openCalls: unknown[] }).openCalls.length,
  /** Component ids of the rendered `A2uiLitElement`s, for the accessibility checks. */
  attribute: (componentId: string, name: string): string | null => {
    const el = current().surfaceEl && findDomElementByComponentId(current().surfaceEl!, componentId);
    assert.ok(el, `Expected DOM element for component "${componentId}"`);
    return el.getAttribute(name);
  },
};

declare global {
  interface Window {
    conformance: typeof harness;
    conformanceReady: true;
  }
}

window.conformance = harness;
window.conformanceReady = true;
