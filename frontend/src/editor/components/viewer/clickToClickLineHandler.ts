import type { HandlerFactory } from "@embedpdf/plugin-annotation";
import type { PdfAnnotationObject, Position } from "@embedpdf/models";

const CLICK_DISTANCE = 5;

const wrapped = new WeakSet<object>();

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);

export function clickToClickLineHandler<
  A extends PdfAnnotationObject,
  TId extends string,
>(base: HandlerFactory<A, TId>): HandlerFactory<A, TId> {
  if (wrapped.has(base)) return base;
  const factory: HandlerFactory<A, TId> = {
    annotationType: base.annotationType,
    create(context) {
      const inner = base.create(context);
      let start: Position | null = null;
      let awaitingEnd = false;
      const reset = () => {
        start = null;
        awaitingEnd = false;
      };
      return {
        ...inner,
        onPointerDown(pos, evt, modeId) {
          
          if (awaitingEnd) return;
          start = pos;
          inner.onPointerDown?.(pos, evt, modeId);
        },
        onPointerUp(pos, evt, modeId) {
          if (!start) return;
          if (distance(pos, start) < CLICK_DISTANCE) {
            awaitingEnd = true;
            return;
          }
          reset();
          inner.onPointerUp?.(pos, evt, modeId);
        },
        onPointerCancel(pos, evt, modeId) {
          reset();
          inner.onPointerCancel?.(pos, evt, modeId);
        },
        onHandlerActiveStart(modeId) {
          reset();
          inner.onHandlerActiveStart?.(modeId);
        },
        onHandlerActiveEnd(modeId) {
          reset();
          inner.onHandlerActiveEnd?.(modeId);
        },
      };
    },
  };
  wrapped.add(factory);
  return factory;
}
