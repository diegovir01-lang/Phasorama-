import { ellipticK } from "@phasorama/sim-core";
import { energy, lorenzDerivative, lorenzJacobian, swingPeriod } from "@phasorama/sims";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FIGURE_IDS } from "../src/components/learn/figure-ids";
import { FIGURES } from "../src/components/learn/figures";
import { COVER_UNITS, UnitCover } from "../src/components/learn/figures/covers";
import {
  cycleSnapshots,
  EARTH,
  ellipticIntegrand,
  energyExchange,
  linearPortrait,
  portrait,
  quarterIntegrand,
  separatrixSpeed,
  speedAt,
  swing,
  tensionFromState,
  tensionRatio,
} from "../src/components/learn/figures/pendulum-data";
import {
  branches,
  CLASSIC,
  cEigenvalues,
  cloud,
  cubic,
  LINEAR_CASES,
  linear2,
  mirror,
  orbit,
  originEigenvalues,
  positiveStretch,
  projectedCrossing,
  RHO_H,
  separationFit,
  spread,
  transient,
} from "../src/components/learn/figures/lorenz-data";
import { UNIT_VALUES } from "../src/content/learn/values";
import { LOCALES } from "../src/lib/learn/model";

/**
 * The lessons' figures (ADR-033). Every figure renders in both languages with a text alternative, and the
 * numbers each one draws agree with the equations its lesson prints: a figure is never just a picture.
 */

const DECIMAL = { en: ".", es: "," } as const;
const RAD = Math.PI / 180;

/** Simpson's rule on [a, b] with n (even) intervals. */
function simpson(f: (x: number) => number, a: number, b: number, n = 2000) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
}

/** The midpoint rule, for an integrand that is finite inside [a, b] but only has a limit at b. */
function midpoint(f: (x: number) => number, a: number, b: number, n = 20000) {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h);
  return s * h;
}

describe("the figure registry", () => {
  it("lists exactly the figures it can draw", () => {
    expect(Object.keys(FIGURES).sort()).toEqual([...FIGURE_IDS].sort());
  });

  for (const locale of LOCALES) {
    it(`${locale}: draws every figure, each with a text alternative and only finite numbers`, () => {
      const numbers = {
        ...UNIT_VALUES["simple-pendulum"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["lorenz-attractor"]!(DECIMAL[locale]).numbers,
        ...UNIT_VALUES["taylor-polynomials"]!(DECIMAL[locale]).numbers,
      };
      for (const id of FIGURE_IDS) {
        const html = renderToStaticMarkup(createElement(FIGURES[id], { locale, numbers }));
        expect(html, id).toMatch(/<svg/);
        // A picture names what it shows: an aria-label on the drawing, or a screen-reader text beside it.
        expect(html, `${id}: text alternative`).toMatch(/role="img" aria-label="[^"]{20,}"|class="sr-only"/);
        expect(html, `${id}: a number that is not one`).not.toMatch(/NaN|Infinity|undefined/);
        // The other language's decimal mark never leaks into tick labels.
        if (locale === "es") expect(html, `${id}: decimal point in Spanish`).not.toMatch(/>\s*−?\d+\.\d+\s*</);
      }
      for (const unit of COVER_UNITS) {
        const html = renderToStaticMarkup(createElement(UnitCover, { unit, locale }));
        expect(html, `${unit} cover`).toMatch(/role="img" aria-label="[^"]{20,}"[\s\S]*<figcaption/);
        expect(html, `${unit} cover`).not.toMatch(/NaN|Infinity|undefined/);
      }
    });
  }
});

describe("pendulum figures agree with the lessons' equations", () => {
  it("restoring-cycle: half a period reverses the angle, and a quarter gives the speed the energy predicts", () => {
    const [start, quarter, half, threeQuarters] = cycleSnapshots(30);
    expect(start!.theta).toBeCloseTo(30 * RAD, 9);
    expect(half!.theta).toBeCloseTo(-30 * RAD, 3);
    // ½L²ω² = gL(1 − cos θ₀) at the bottom.
    const bottom = Math.sqrt((2 * EARTH.g * (1 - Math.cos(30 * RAD))) / EARTH.L);
    expect(Math.abs(quarter!.omega)).toBeCloseTo(bottom, 2);
    expect(Math.abs(threeQuarters!.omega)).toBeCloseTo(bottom, 2);
    expect(quarter!.pull).toBeCloseTo(0, 1);
    expect(Math.sign(start!.pull)).toBe(-1);
  });

  it("tension-swing: Newton along the string gives T/mg = 3 cos θ − 2 cos θ₀ all along a simulated swing", () => {
    for (const deg of [30, 60, 120]) {
      const s = swing(deg, 1);
      for (let k = 0; k < s.t.length; k += 50) {
        expect(tensionFromState(s.theta[k]!, s.omega[k]!), `${deg}° at t = ${s.t[k]}`).toBeCloseTo(tensionRatio(s.theta[k]!, deg * RAD), 5);
      }
    }
    // The figure's labels: 2 mg at the bottom and 0.5 mg at the turning point of a 60° swing.
    expect(tensionRatio(0, 60 * RAD)).toBeCloseTo(2, 12);
    expect(tensionRatio(60 * RAD, 60 * RAD)).toBeCloseTo(0.5, 12);
  });

  it("energy-exchange: K + U stays the energy of the release, and the two trade places each quarter", () => {
    const rows = energyExchange(60);
    for (const r of rows) {
      expect(r.K + r.U).toBeCloseTo(1, 6);
      expect(r.E).toBeCloseTo(1, 6);
      expect(r.K).toBeGreaterThan(-1e-9);
    }
    const near = (phase: number) => rows.reduce((a, b) => (Math.abs(b.phase - phase) < Math.abs(a.phase - phase) ? b : a));
    expect(near(0).U).toBeCloseTo(1, 4);
    expect(near(0.25).K).toBeCloseTo(1, 2);
    expect(near(0.5).U).toBeCloseTo(1, 2);
  });

  it("speed-angle: dθ/dt from the energy equation is the simulated angular speed", () => {
    const s = swing(120, 1);
    for (let k = 0; k < s.t.length; k += 40) expect(speedAt(s.theta[k]!, 120 * RAD), `t = ${s.t[k]}`).toBeCloseTo(Math.abs(s.omega[k]!), 4);
  });

  it("quarter-integrand and elliptic-integrand: both areas give the exact period", () => {
    for (const deg of [10, 60, 120, 170]) {
      const theta0 = deg * RAD;
      const T = swingPeriod(EARTH, theta0);
      // The spike at θ₀ is integrable but not smooth: integrate in θ = θ₀ sin u, which removes it.
      const quarter = Math.sqrt(EARTH.L / (2 * EARTH.g)) * midpoint((u) => quarterIntegrand(theta0 * Math.sin(u), theta0) * theta0 * Math.cos(u), 0, Math.PI / 2);
      expect(quarter, `${deg}°: area × √(L/2g) = T/4`).toBeCloseTo(T / 4, 5);
      const m = Math.sin(theta0 / 2) ** 2;
      const K = simpson((phi) => ellipticIntegrand(phi, m), 0, Math.PI / 2);
      expect(K, `${deg}°: area = K(m)`).toBeCloseTo(ellipticK(m), 9);
      expect(4 * Math.sqrt(EARTH.L / EARTH.g) * K, `${deg}°: T = 4√(L/g) K(m)`).toBeCloseTo(T, 8);
    }
    // The flat line of a tiny swing: area π/2, which gives T₀.
    expect(simpson((phi) => ellipticIntegrand(phi, 0), 0, Math.PI / 2)).toBeCloseTo(Math.PI / 2, 12);
    // The figure's 120° curve runs from 1 to 1/√(1 − m) = 2.
    expect(ellipticIntegrand(Math.PI / 2, Math.sin(60 * RAD) ** 2)).toBeCloseTo(2, 12);
  });

  it("phase-portrait: every orbit keeps its energy, the separatrix reaches the top, and the twin's ellipses keep theirs", () => {
    const fractions = [0.12, 0.42, 0.78, 1, 1.3];
    const real = portrait(fractions);
    expect(real.map((o) => o.kind)).toEqual(["swing", "swing", "swing", "separatrix", "spin"]);
    for (const o of real) {
      const E = o.fraction * 2 * EARTH.g * EARTH.L;
      for (const line of o.lines) for (const [th, w] of line) expect(energy(EARTH, th, w), `${o.kind} at θ = ${th}`).toBeCloseTo(E, 6);
    }
    // The separatrix crosses the bottom at the speed that just reaches the top.
    const sep = real[3]!.lines.flat();
    const atBottom = sep.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a));
    expect(Math.abs(atBottom[1])).toBeCloseTo(separatrixSpeed(), 2);
    for (const o of linearPortrait(fractions)) {
      const E = o.fraction * 2 * EARTH.g * EARTH.L;
      for (const [th, w] of o.points) expect(0.5 * EARTH.L ** 2 * w * w + 0.5 * EARTH.g * EARTH.L * th * th).toBeCloseTo(E, 9);
    }
  });
});

describe("Lorenz figures agree with the lessons' equations", () => {
  const { sigma, beta } = CLASSIC;
  const lorenzNumbers = UNIT_VALUES["lorenz-attractor"]!(".").numbers;

  it("mirror-symmetry: the velocity at (−x, −y, z) is the mirrored velocity, and the mirrored stretch is itself a trajectory", () => {
    const f = lorenzDerivative({ ...CLASSIC });
    const out = new Float64Array(6);
    const { points, from, to } = positiveStretch();
    expect(points.every((q) => q[0] > 0)).toBe(true);
    for (const q of points.filter((_, k) => k % 20 === 0)) {
      const m = mirror(q);
      f(0, new Float64Array([...q, ...m]), out);
      expect(out[3]).toBeCloseTo(-out[0]!, 9);
      expect(out[4]).toBeCloseTo(-out[1]!, 9);
      expect(out[5]).toBeCloseTo(out[2]!, 9);
    }
    // Integrated from the mirrored first state, the model retraces the mirrored stretch.
    const run = orbit(mirror(points[0]!), to - from, CLASSIC, { every: 5 });
    run.a.forEach((q, k) => {
      const m = mirror(points[k]!);
      for (let i = 0; i < 3; i++) expect(q[i]).toBeCloseTo(m[i]!, 6);
    });
  });

  it("stretch-fold: the divergence is −(σ + 1 + β) everywhere, and the ball is drawn out far beyond its size", () => {
    for (const [x, y, z] of [[0, 0, 0], [8.5, 8.5, 27], [-3, 7, 40], [12, -5, 2]] as const) {
      const J = lorenzJacobian({ ...CLASSIC }, x, y, z);
      expect(J[0]! + J[4]! + J[8]!).toBeCloseTo(-(sigma + 1 + beta), 12);
    }
    const { centre, frames } = cloud([0, 0.5, 2, 3]);
    for (const q of frames[0]!) expect(Math.hypot(q[0] - centre[0], q[1] - centre[1], q[2] - centre[2])).toBeLessThanOrEqual(1 + 1e-12);
    expect(spread(frames[1]!).longest).toBeGreaterThan(10 * spread(frames[0]!).longest);
    // Part of the cloud on each wing at t = 2.
    expect(frames[2]!.some((q) => q[0] > 2) && frames[2]!.some((q) => q[0] < -2)).toBe(true);
    // The caption's volume after 3 s: e^{−3(σ + 1 + β)} ≈ 10⁻¹⁸.
    expect(Math.round((-3 * (sigma + 1 + beta)) / Math.LN10)).toBe(-18);
  });

  it("projection-crossing: the two passes share x and z but not y", () => {
    const { first, second, times } = projectedCrossing();
    expect(first[0]).toBeCloseTo(second[0], 9);
    expect(first[2]).toBeCloseTo(second[2], 9);
    expect(Math.abs(first[1] - second[1])).toBeGreaterThan(5);
    expect(times[1] - times[0]).toBeGreaterThan(1);
  });

  it("equilibria-branches: O is stable below ρ = 1, C± exist above it at x = √(β(ρ − 1)) and are stable below ρ_H", () => {
    expect(RHO_H).toBeCloseTo((sigma * (sigma + beta + 3)) / (sigma - beta - 1), 12);
    const rows = branches([0.5, 0.99, 1.01, 10, RHO_H - 0.05, RHO_H + 0.05, 28]);
    expect(rows.map((r) => r.origin.stable)).toEqual([true, true, false, false, false, false, false]);
    expect(rows.map((r) => r.c?.stable ?? null)).toEqual([null, null, true, true, true, false, false]);
    for (const r of rows.filter((r) => r.c)) expect(r.c!.x).toBeCloseTo(Math.sqrt(beta * (r.rho - 1)), 9);
  });

  it("origin-eigenvalues: −β and the roots of λ² + (σ + 1)λ + σ(1 − ρ), one of them zero at ρ = 1", () => {
    for (const rho of [0, 0.5, 1, 2, 3]) {
      const root = Math.sqrt((sigma + 1) ** 2 + 4 * sigma * (rho - 1));
      expect(originEigenvalues(rho)).toEqual([
        expect.closeTo((-(sigma + 1) + root) / 2, 9),
        expect.closeTo(-beta, 9),
        expect.closeTo((-(sigma + 1) - root) / 2, 9),
      ]);
    }
    expect(originEigenvalues(1)[0]).toBeCloseTo(0, 9);
  });

  it("hopf-crossing and routh-hurwitz: the pair crosses the imaginary axis at ρ_H, at ω² = a₁, where a₁a₂ = a₀", () => {
    const [pair, , third] = cEigenvalues(RHO_H);
    expect(pair!.re).toBeCloseTo(0, 6);
    expect(pair!.im ** 2).toBeCloseTo(cubic(RHO_H).a1, 5);
    expect(third!.im).toBe(0);
    const { a0, a1, a2 } = cubic(RHO_H);
    expect(a1 * a2).toBeCloseTo(a0, 9);
    expect(cubic(10).a1 * cubic(10).a2).toBeGreaterThan(cubic(10).a0);
    expect(cubic(28).a1 * cubic(28).a2).toBeLessThan(cubic(28).a0);
    expect(cEigenvalues(10)[0]!.re).toBeLessThan(0);
    expect(cEigenvalues(28)[0]!.re).toBeGreaterThan(0);
    // Just above ρ = 1 the roots are real; by ρ = 1.4 two of them have met and become a complex pair.
    expect(cEigenvalues(1.2).every((z) => z.im === 0)).toBe(true);
    expect(Math.abs(cEigenvalues(1.4)[0]!.im)).toBeGreaterThan(0);
    // Vieta: the product of the roots is −a₀.
    for (const rho of [2, 10, 28]) {
      const [p, q, r] = cEigenvalues(rho);
      const re = p!.re * q!.re - p!.im * q!.im;
      expect(re * r!.re).toBeCloseTo(-cubic(rho).a0, 6);
    }
  });

  it("eigen-behaviors: each drawing's matrix has the eigenvalues its title names, and its trajectories do what the text says", () => {
    const eig = (a: readonly number[]) => {
      const tr = a[0]! + a[3]!;
      const det = a[0]! * a[3]! - a[1]! * a[2]!;
      const disc = tr * tr - 4 * det;
      return disc >= 0 ? { real: true, values: [(tr + Math.sqrt(disc)) / 2, (tr - Math.sqrt(disc)) / 2] } : { real: false, values: [tr / 2] };
    };
    const [node, saddle, spiralIn, spiralOut] = LINEAR_CASES.map((c) => eig(c.a));
    expect(node!.real && node!.values.every((v) => v < 0)).toBe(true);
    expect(saddle!.real && saddle!.values[0]! > 0 && saddle!.values[1]! < 0).toBe(true);
    expect(!spiralIn!.real && spiralIn!.values[0]! < 0).toBe(true);
    expect(!spiralOut!.real && spiralOut!.values[0]! > 0).toBe(true);
    // RK4 against the exact solution of the diagonal case, e^{λt} u₀.
    const run = linear2([-0.8, 0, 0, -2.2], [1, 1], 2);
    expect(run.at(-1)![0]).toBeCloseTo(Math.exp(-1.6), 8);
    expect(run.at(-1)![1]).toBeCloseTo(Math.exp(-4.4), 8);
    const size = (u: readonly number[]) => Math.hypot(u[0]!, u[1]!);
    expect(size(linear2([-0.35, -2.2, 2.2, -0.35], [1, 0], 5).at(-1)!)).toBeCloseTo(Math.exp(-0.35 * 5), 6);
    expect(size(linear2([0.28, -2.2, 2.2, 0.28], [0.1, 0], 5).at(-1)!)).toBeCloseTo(0.1 * Math.exp(0.28 * 5), 6);
  });

  it("transient: at ρ = 20 the start wanders between the wings, then settles on a wing center", () => {
    const { t, x, last, c } = transient(20);
    expect(c).toBeCloseTo(Math.sqrt(beta * 19), 12);
    let switches = 0;
    for (let k = 1; k < x.length; k++) if (Math.sign(x[k]!) !== Math.sign(x[k - 1]!)) switches++;
    expect(switches).toBeGreaterThan(5);
    const after = x.filter((_, k) => t[k]! > last);
    expect(after.every((v) => Math.sign(v) === Math.sign(after[0]!))).toBe(true);
    expect(Math.abs(Math.abs(x.at(-1)!) - c)).toBeLessThan(0.5);
  });

  it("log-separation and log-horizon: the drawn line is the laboratory's fit, and t* is 9 ln 10/λ for δ₀ = 10⁻⁹", () => {
    const fit = separationFit();
    expect(fit.slope).toBeCloseTo(lorenzNumbers.rate!, 10);
    expect(fit.ln[0]).toBeCloseTo(Math.log(1e-9), 6);
    expect(-fit.ln[0]! / lorenzNumbers.rate!).toBeCloseTo((9 * Math.LN10) / lorenzNumbers.rate!, 6);
    expect(lorenzNumbers.horizon6).toBeCloseTo((6 * Math.LN10) / fit.slope, 10);
  });
});
