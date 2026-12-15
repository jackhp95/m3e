import type { MessageProcessor, SurfaceModel } from "@a2ui/web_core";

/** Anything that can hand out surface-created / surface-deleted events, i.e. a `MessageProcessor`. */
type SurfaceEvents = Pick<MessageProcessor<never>, "onSurfaceCreated" | "onSurfaceDeleted">;

/**
 * Renders every surface the processor creates as an `<a2ui-surface>` appended to `host`, and removes
 * it again when the surface is deleted. The page must have imported `@a2ui/lit` (registers the element)
 * and should put `host` under an `m3e-theme` element. Returns a function that stops mounting and removes
 * the surfaces it added.
 */
export const mountSurfaces = (processor: SurfaceEvents, host: Element): (() => void) => {
  const mounted = new Map<string, Element>();
  const created = processor.onSurfaceCreated((surface: SurfaceModel<never>) => {
    const el = document.createElement("a2ui-surface") as HTMLElement & { surface: unknown };
    el.dataset.surfaceId = surface.id;
    el.surface = surface;
    mounted.get(surface.id)?.remove();
    host.append(el);
    mounted.set(surface.id, el);
  });
  const deleted = processor.onSurfaceDeleted((id: string) => {
    mounted.get(id)?.remove();
    mounted.delete(id);
  });
  return () => {
    created.unsubscribe();
    deleted.unsubscribe();
    mounted.forEach((el) => el.remove());
    mounted.clear();
  };
};
