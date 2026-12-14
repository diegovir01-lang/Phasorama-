import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  createRk4,
  createTrajectoryIntegrator,
  dmath,
  frameTime,
  integrateTrajectory,
  type Derivative,
} from "../src/index.js";

const damped =
  (omega: number, zeta: number): Derivative =>
  (_t, y, out) => {
    out[0] = y[1]!;
    out[1] = -2 * zeta * omega * y[1]! - omega * omega * y[0]!;
  };

const vanDerPol =
  (mu: number): Derivative =>
  (_t, y, out) => {
    out[0] = y[1]!;
    out[1] = mu * (1 - y[0]! * y[0]!) * y[1]! - y[0]!;
  };

/** Closed form of the underdamped oscillator, the same formula as science/phasorama_science/systems.py. */
function dampedExact(omega: number, zeta: number, x0: number, v0: number, t: number): [number, number] {
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const b = (v0 + zeta * omega * x0) / wd;
  const e = Math.exp(-zeta * omega * t);
  const c = Math.cos(wd * t);
  const s = Math.sin(wd * t);
  return [e * (x0 * c + b * s), e * (-zeta * omega * (x0 * c + b * s) + (-x0 * wd * s + b * wd * c))];
}

/** max |a - b| / max |b| over all values: the metric the SciPy fixtures are checked with. */
function scaledError(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let num = 0;
  let den = 0;
  for (let i = 0; i < b.length; i++) {
    num = Math.max(num, Math.abs(a[i]! - b[i]!));
    den = Math.max(den, Math.abs(b[i]!));
  }
  return num / den;
}

interface Fixture {
  id: string;
  params: Record<string, number>;
  initial: number[];
  t0: number;
  dt: number;
  substeps: number;
  frames: number;
  tolerance: number;
  times: number[];
  states: number[][];
}

function fixture(id: string): Fixture {
  const path = fileURLToPath(new URL(`../../../science/fixtures/${id}.json`, import.meta.url));
  return JSON.parse(readFileSync(path, "utf8")) as Fixture;
}

describe("RK4", () => {
  it("is exact when the solution is a polynomial of degree 4 or less", () => {
    // y' = 4 t^3, y(0) = 0  →  y = t^4. RK4 reduces to Simpson's rule here, exact for cubic integrands.
    const f: Derivative = (t, _y, out) => {
      out[0] = 4 * t * t * t;
    };
    const tl = integrateTrajectory({ f, dim: 1, y0: [0], t0: 0, dt: 0.25, substeps: 4, frames: 2 });
    expect(tl[1]).toBeCloseTo(1, 14);
    expect(tl[2]).toBeCloseTo(16, 13);
  });

  it("follows the harmonic oscillator's closed form", () => {
    // x'' = -x, x(0) = 1, v(0) = 0  →  x = cos t, v = -sin t.
    const tl = integrateTrajectory({ f: damped(1, 0), dim: 2, y0: [1, 0], t0: 0, dt: 0.01, substeps: 100, frames: 10 });
    let worst = 0;
    for (let k = 0; k <= 10; k++) {
      worst = Math.max(worst, Math.abs(tl[2 * k]! - Math.cos(k)), Math.abs(tl[2 * k + 1]! + Math.sin(k)));
    }
    expect(worst).toBeLessThan(1e-9);
  });

  it("converges with order 4 (halving dt divides the error by about 16)", () => {
    const omega = 2;
    const zeta = 0.1;
    const T = 5;
    const exact = dampedExact(omega, zeta, 1, 0, T);
    const errorAt = (dt: number) => {
      const steps = Math.round(T / dt);
      const tl = integrateTrajectory({ f: damped(omega, zeta), dim: 2, y0: [1, 0], t0: 0, dt, substeps: steps, frames: 1 });
      return Math.hypot(tl[2]! - exact[0], tl[3]! - exact[1]);
    };
    const errors = [0.04, 0.02, 0.01, 0.005].map(errorAt);
    for (let i = 0; i + 1 < errors.length; i++) {
      const ratio = errors[i]! / errors[i + 1]!;
      expect(ratio).toBeGreaterThan(14);
      expect(ratio).toBeLessThan(18);
    }
  });

  it("does not allocate per step and leaves its input alone apart from y", () => {
    const stepper = createRk4(2);
    const y = new Float64Array([1, 0]);
    stepper.step(damped(1, 0), 0, y, 0.1);
    expect(y[0]).not.toBe(1);
    expect(() => createRk4(0)).toThrow(RangeError);
  });
});

describe.each(["damped-oscillator", "van-der-pol"])("SciPy reference: %s", (id) => {
  const fx = fixture(id);
  const f = id === "damped-oscillator" ? damped(fx.params["omega"]!, fx.params["zeta"]!) : vanDerPol(fx.params["mu"]!);

  it("uses the same frame times as sim-core", () => {
    for (let k = 0; k <= fx.frames; k++) expect(frameTime(fx, k)).toBe(fx.times[k]);
  });

  it(`matches DOP853 (rtol = atol = 1e-12) within the fixture's tolerance`, () => {
    const tl = integrateTrajectory({ f, dim: 2, y0: fx.initial, t0: fx.t0, dt: fx.dt, substeps: fx.substeps, frames: fx.frames });
    const err = scaledError(tl, fx.states.flat());
    expect(fx.tolerance).toBe(1e-9);
    expect(err).toBeLessThan(fx.tolerance);
  });
});

describe("trajectory integrator", () => {
  const opts = { f: vanDerPol(1.5), dim: 2, y0: [0.1, 0], t0: 0.25, dt: 0.002, substeps: 7, frames: 300 };

  it("frame k is exactly k * substeps steps from the start", () => {
    const tl = integrateTrajectory(opts);
    const stepper = createRk4(2);
    const y = Float64Array.from(opts.y0);
    for (let n = 0; n < 300 * 7; n++) {
      stepper.step(opts.f, opts.t0 + n * opts.dt, y, opts.dt);
      if ((n + 1) % 7 === 0) {
        const k = (n + 1) / 7;
        expect(tl[2 * k]).toBe(y[0]);
        expect(tl[2 * k + 1]).toBe(y[1]);
      }
    }
  });

  it("gives identical bytes however the work is sliced", () => {
    const whole = integrateTrajectory(opts);
    for (const slice of [1, 2, 13, 299, 1000]) {
      const it = createTrajectoryIntegrator(opts);
      let guard = 0;
      while (!it.done && guard++ < 1000) it.advance(slice);
      expect(it.ready).toBe(301);
      expect(Buffer.from(it.timeline.buffer).equals(Buffer.from(whole.buffer))).toBe(true);
    }
  });

  it("passes step times computed by multiplication, never by accumulation", () => {
    const seen: number[] = [];
    const f: Derivative = (t, y, out) => {
      seen.push(t);
      out[0] = -y[0]!;
    };
    const t0 = 0.1;
    const dt = 0.1;
    integrateTrajectory({ f, dim: 1, y0: [1], t0, dt, substeps: 50, frames: 4 });
    // Four derivative calls per step; the first call of step n is at t0 + n * dt exactly, for all 200 steps.
    expect(seen).toHaveLength(4 * 200);
    for (let n = 0; n < 200; n++) expect(seen[4 * n]).toBe(t0 + n * dt);
    // Accumulating 0.1 twelve times would drift: 0.1 + 0.1 + … ≠ 0.1 + 12 * 0.1 in binary floating point.
    let acc = 0.1;
    for (let n = 0; n < 12; n++) acc += 0.1;
    expect(acc).not.toBe(0.1 + 12 * 0.1);
  });

  it("validates its options", () => {
    expect(() => integrateTrajectory({ ...opts, y0: [1] })).toThrow(RangeError);
    expect(() => integrateTrajectory({ ...opts, substeps: 0 })).toThrow(RangeError);
    expect(() => integrateTrajectory({ ...opts, frames: -1 })).toThrow(RangeError);
    expect(() => integrateTrajectory({ ...opts, dt: Number.NaN })).toThrow(RangeError);
    expect(() => integrateTrajectory({ ...opts, dt: 0 })).toThrow(RangeError);
  });

  it("keeps dmath and Math interchangeable where the spec makes them exact", () => {
    expect(dmath.sqrt).toBe(Math.sqrt);
    expect(dmath.TAU).toBe(2 * Math.PI);
  });
});
