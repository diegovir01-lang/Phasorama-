// Compiled with the DOM lib only (tsconfig.dom.json): real canvases must satisfy the Ctx2D subset.
import type { Ctx2D } from "../../src/contract.js";

declare const onscreen: CanvasRenderingContext2D;
declare const offscreen: OffscreenCanvasRenderingContext2D;

export const a: Ctx2D = onscreen;
export const b: Ctx2D = offscreen;
