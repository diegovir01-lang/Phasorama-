import type { CanvasLineCap, CanvasLineJoin, CanvasTextAlign, CanvasTextBaseline, Ctx2D } from "../contract";
import { DigestWriter } from "../digest";

export type CallArg = number | string | boolean | readonly number[];
export type Call = readonly [op: string, ...args: CallArg[]];

interface State {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineDashOffset: number;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
}

const INITIAL: State = {
  fillStyle: "#000000",
  strokeStyle: "#000000",
  lineWidth: 1,
  lineCap: "butt",
  lineJoin: "miter",
  lineDashOffset: 0,
  globalAlpha: 1,
  font: "10px sans-serif",
  textAlign: "start",
  textBaseline: "alphabetic",
};

function color(v: string | object): string {
  if (typeof v !== "string") throw new TypeError("draw may only use CSS color strings for fill and stroke styles");
  return v;
}

/**
 * A Ctx2D that draws nothing and records every call and style change. Tests hash the stream to prove that
 * draw is deterministic: same run, frame, view and theme → same calls, in the same order, with the same bits.
 */
export class RecordingCtx implements Ctx2D {
  readonly calls: Call[] = [];
  private s: State = { ...INITIAL };
  private readonly stack: State[] = [];

  private rec(op: string, ...args: CallArg[]): void {
    this.calls.push([op, ...args]);
  }

  save(): void {
    this.stack.push({ ...this.s });
    this.rec("save");
  }
  restore(): void {
    const prev = this.stack.pop();
    if (prev) this.s = prev;
    this.rec("restore");
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.rec("setTransform", a, b, c, d, e, f);
  }
  translate(x: number, y: number): void {
    this.rec("translate", x, y);
  }
  scale(x: number, y: number): void {
    this.rec("scale", x, y);
  }
  beginPath(): void {
    this.rec("beginPath");
  }
  closePath(): void {
    this.rec("closePath");
  }
  moveTo(x: number, y: number): void {
    this.rec("moveTo", x, y);
  }
  lineTo(x: number, y: number): void {
    this.rec("lineTo", x, y);
  }
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
    this.rec("quadraticCurveTo", cpx, cpy, x, y);
  }
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void {
    this.rec("bezierCurveTo", cp1x, cp1y, cp2x, cp2y, x, y);
  }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw = false): void {
    this.rec("arc", x, y, r, a0, a1, ccw);
  }
  rect(x: number, y: number, w: number, h: number): void {
    this.rec("rect", x, y, w, h);
  }
  fill(): void {
    this.rec("fill");
  }
  stroke(): void {
    this.rec("stroke");
  }
  clip(): void {
    this.rec("clip");
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    this.rec("fillRect", x, y, w, h);
  }
  strokeRect(x: number, y: number, w: number, h: number): void {
    this.rec("strokeRect", x, y, w, h);
  }
  clearRect(x: number, y: number, w: number, h: number): void {
    this.rec("clearRect", x, y, w, h);
  }
  fillText(text: string, x: number, y: number): void {
    this.rec("fillText", text, x, y);
  }
  strokeText(text: string, x: number, y: number): void {
    this.rec("strokeText", text, x, y);
  }
  setLineDash(segments: number[]): void {
    this.rec("setLineDash", [...segments]);
  }

  get fillStyle(): string {
    return this.s.fillStyle;
  }
  set fillStyle(v: string | object) {
    this.s.fillStyle = color(v);
    this.rec("set:fillStyle", this.s.fillStyle);
  }
  get strokeStyle(): string {
    return this.s.strokeStyle;
  }
  set strokeStyle(v: string | object) {
    this.s.strokeStyle = color(v);
    this.rec("set:strokeStyle", this.s.strokeStyle);
  }
  get lineWidth(): number {
    return this.s.lineWidth;
  }
  set lineWidth(v: number) {
    this.s.lineWidth = v;
    this.rec("set:lineWidth", v);
  }
  get lineCap(): CanvasLineCap {
    return this.s.lineCap;
  }
  set lineCap(v: CanvasLineCap) {
    this.s.lineCap = v;
    this.rec("set:lineCap", v);
  }
  get lineJoin(): CanvasLineJoin {
    return this.s.lineJoin;
  }
  set lineJoin(v: CanvasLineJoin) {
    this.s.lineJoin = v;
    this.rec("set:lineJoin", v);
  }
  get lineDashOffset(): number {
    return this.s.lineDashOffset;
  }
  set lineDashOffset(v: number) {
    this.s.lineDashOffset = v;
    this.rec("set:lineDashOffset", v);
  }
  get globalAlpha(): number {
    return this.s.globalAlpha;
  }
  set globalAlpha(v: number) {
    this.s.globalAlpha = v;
    this.rec("set:globalAlpha", v);
  }
  get font(): string {
    return this.s.font;
  }
  set font(v: string) {
    this.s.font = v;
    this.rec("set:font", v);
  }
  get textAlign(): CanvasTextAlign {
    return this.s.textAlign;
  }
  set textAlign(v: CanvasTextAlign) {
    this.s.textAlign = v;
    this.rec("set:textAlign", v);
  }
  get textBaseline(): CanvasTextBaseline {
    return this.s.textBaseline;
  }
  set textBaseline(v: CanvasTextBaseline) {
    this.s.textBaseline = v;
    this.rec("set:textBaseline", v);
  }

  /** SHA-256 of the call stream; numbers are hashed by their exact bits. */
  digest(): string {
    const w = new DigestWriter().str("phasorama/draw-calls/v1").u32(this.calls.length);
    for (const [op, ...args] of this.calls) {
      w.str(op).u32(args.length);
      for (const a of args) {
        if (typeof a === "number") w.u32(1).f64(a);
        else if (typeof a === "string") w.u32(2).str(a);
        else if (typeof a === "boolean") w.u32(3).u32(a ? 1 : 0);
        else w.u32(4).u32(a.length).f64s(a);
      }
    }
    return w.hex();
  }
}
