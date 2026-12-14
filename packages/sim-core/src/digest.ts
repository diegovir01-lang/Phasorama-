/**
 * Content digests used by golden tests: SHA-256 over an explicit little-endian encoding, so the result does
 * not depend on the platform's byte order.
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import type { Run } from "./contract.js";

type Hasher = ReturnType<typeof sha256.create>;

/** Writes values into a hasher with a stable binary encoding. */
export class DigestWriter {
  private readonly h: Hasher = sha256.create();
  private readonly buf = new DataView(new ArrayBuffer(8));
  private readonly bytes = new Uint8Array(this.buf.buffer);

  u32(v: number): this {
    this.buf.setUint32(0, v >>> 0, true);
    this.h.update(this.bytes.subarray(0, 4));
    return this;
  }

  f64(v: number): this {
    this.buf.setFloat64(0, v, true);
    this.h.update(this.bytes);
    return this;
  }

  f64s(values: ArrayLike<number>): this {
    const out = new Uint8Array(values.length * 8);
    const view = new DataView(out.buffer);
    for (let i = 0; i < values.length; i++) view.setFloat64(i * 8, values[i]!, true);
    this.h.update(out);
    return this;
  }

  str(s: string): this {
    const b = utf8ToBytes(s);
    this.u32(b.length);
    this.h.update(b);
    return this;
  }

  hex(): string {
    return bytesToHex(this.h.digest());
  }
}

/** SHA-256 of a run's numbers: dimension, frame count, trajectory count, then every timeline value. */
export function timelineDigest(run: Pick<Run<unknown>, "dim" | "frameCount" | "timeline">): string {
  const w = new DigestWriter().str("phasorama/timeline/v1").u32(run.dim).u32(run.frameCount).u32(run.timeline.length);
  for (const tl of run.timeline) w.u32(tl.length).f64s(tl);
  return w.hex();
}
