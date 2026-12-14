import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  classifyEquilibrium,
  createRng,
  eigen2,
  eigen3,
  eigenvector2,
  evalJacobian,
  findEquilibria,
  newton,
  numericJacobian,
  solve,
  type Complex,
  type JacobianFn,
  type VectorField,
} from "../src/index";

interface EigenFixture {
  tolerance: number;
  cases: Array<{ n: 2 | 3; label?: string; m: number[]; eig: Array<[number, number]> }>;
}

const fixture = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../../science/fixtures/eigen.json", import.meta.url)), "utf8"),
) as EigenFixture;

const SIGMA = 10;
const RHO = 28;
const BETA = 8 / 3;

const lorenz: VectorField = (y, out) => {
  out[0] = SIGMA * (y[1]! - y[0]!);
  out[1] = y[0]! * (RHO - y[2]!) - y[1]!;
  out[2] = y[0]! * y[1]! - BETA * y[2]!;
};
const lorenzJac: JacobianFn = (y, out) => {
  out.set([-SIGMA, SIGMA, 0, RHO - y[2]!, -1, -y[0]!, y[1]!, y[0]!, -BETA]);
};

const vanDerPol =
  (mu: number): VectorField =>
  (y, out) => {
    out[0] = y[1]!;
    out[1] = mu * (1 - y[0]! * y[0]!) * y[1]! - y[0]!;
  };

const pendulum: VectorField = (y, out) => {
  out[0] = y[1]!;
  out[1] = -Math.sin(y[0]!); // test-only: engine sin is fine outside sim-core sources
};

function eigOf(n: 2 | 3, m: number[]): Complex[] {
  return n === 2 ? eigen2(m[0]!, m[1]!, m[2]!, m[3]!) : eigen3(m);
}

describe("eigenvalues", () => {
  it(`match numpy.linalg.eigvals on ${fixture.cases.length} matrices`, () => {
    let worst = 0;
    for (const c of fixture.cases) {
      const got = eigOf(c.n, c.m);
      const scale = Math.max(1, ...c.eig.map(([re, im]) => Math.hypot(re, im)));
      c.eig.forEach(([re, im], i) => {
        worst = Math.max(worst, Math.hypot(got[i]!.re - re, got[i]!.im - im) / scale);
      });
    }
    expect(worst).toBeLessThan(fixture.tolerance);
  });

  it("handles exact special cases", () => {
    expect(eigen2(2, 0, 0, -3)).toEqual([
      { re: 2, im: 0 },
      { re: -3, im: 0 },
    ]);
    expect(eigen2(0, -1, 1, 0)).toEqual([
      { re: 0, im: 1 },
      { re: 0, im: -1 },
    ]);
    expect(eigen2(1, 1, 0, 1)).toEqual([
      { re: 1, im: 0 },
      { re: 1, im: 0 },
    ]);
    expect(eigen3([0, 0, 0, 0, 0, 0, 0, 0, 0]).every((z) => z.re === 0 && z.im === 0)).toBe(true);
    const diag = eigen3([5, 0, 0, 0, -1, 0, 0, 0, 2]).map((z) => z.re);
    expect(diag[0]).toBeCloseTo(5, 13);
    expect(diag[1]).toBeCloseTo(2, 13);
    expect(diag[2]).toBeCloseTo(-1, 13);
  });

  it("avoids cancellation when eigenvalues differ by many orders of magnitude", () => {
    // λ = 1e8 and 1e-8: the naive formula loses the small one completely.
    const [big, small] = eigen2(1e8, 1, 0, 1e-8);
    expect(big!.re).toBe(1e8);
    expect(Math.abs(small!.re - 1e-8) / 1e-8).toBeLessThan(1e-12);
  });

  it("keeps small eigenvalues accurate next to large ones (3×3, exact references)", () => {
    // Triangular matrices: the exact eigenvalues are the diagonal, whatever the rounding elsewhere.
    // Without Newton polishing the 1e-4-sized eigenvalue is only good to ~1e-3 of itself.
    const rng = createRng(21);
    let worst = 0;
    for (let k = 0; k < 300; k++) {
      const sign = rng.float() < 0.5 ? -1 : 1;
      const d = [rng.range(1, 10) * 1e4, rng.range(-10, 10), sign * rng.range(1, 10) * 1e-4];
      const m = [d[0]!, rng.range(-10, 10), rng.range(-10, 10), 0, d[1]!, rng.range(-10, 10), 0, 0, d[2]!];
      const got = eigen3(m);
      for (const l of d) worst = Math.max(worst, Math.min(...got.map((z) => Math.hypot(z.re - l, z.im))) / Math.abs(l));
    }
    expect(worst).toBeLessThan(1e-12);
  });

  it("gives unit eigenvectors that satisfy A v = λ v", () => {
    const rng = createRng(5);
    for (let k = 0; k < 200; k++) {
      const [a, b, c, d] = [0, 0, 0, 0].map(() => rng.range(-5, 5)) as [number, number, number, number];
      for (const z of eigen2(a, b, c, d)) {
        if (z.im !== 0) continue;
        const [vx, vy] = eigenvector2(a, b, c, d, z.re);
        expect(Math.hypot(vx, vy)).toBeCloseTo(1, 14);
        const scale = Math.max(1, Math.abs(z.re), Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
        expect(Math.abs(a * vx + b * vy - z.re * vx) / scale).toBeLessThan(1e-9);
        expect(Math.abs(c * vx + d * vy - z.re * vy) / scale).toBeLessThan(1e-9);
      }
    }
  });
});

describe("Jacobian", () => {
  it("central differences match the closed form (Lorenz, 100 random points)", () => {
    const rng = createRng(8);
    let worst = 0;
    for (let k = 0; k < 100; k++) {
      const y = [rng.range(-20, 20), rng.range(-20, 20), rng.range(0, 50)];
      const num = numericJacobian(lorenz, y, 3);
      const exact = evalJacobian(lorenzJac, y, 3);
      for (let i = 0; i < 9; i++) worst = Math.max(worst, Math.abs(num[i]! - exact[i]!) / Math.max(1, Math.abs(exact[i]!)));
    }
    expect(worst).toBeLessThan(1e-8);
  });

  it("central differences are accurate on a transcendental field (catches a badly chosen step)", () => {
    // Central differences are exact for quadratic fields like Lorenz, so this one has
    // nonzero third derivatives: the truncation error ~h²f'''/6 shows up if h is wrong.
    const f: VectorField = (y, out) => {
      out[0] = Math.sin(y[0]!) * Math.exp(y[1]!);
      out[1] = y[0]! * Math.cos(y[1]!);
    };
    const rng = createRng(13);
    let worst = 0;
    for (let k = 0; k < 100; k++) {
      const [x, v] = [rng.range(-3, 3), rng.range(-2, 2)];
      const num = numericJacobian(f, [x, v], 2);
      const exact = [
        Math.cos(x) * Math.exp(v),
        Math.sin(x) * Math.exp(v),
        Math.cos(v),
        -x * Math.sin(v),
      ];
      for (let i = 0; i < 4; i++) worst = Math.max(worst, Math.abs(num[i]! - exact[i]!) / Math.max(1, Math.abs(exact[i]!)));
    }
    expect(worst).toBeLessThan(1e-9);
  });
});

describe("linear solve", () => {
  it("solves with pivoting and reports singular systems", () => {
    const x = solve([0, 2, 1, 1], [4, 3], 2)!;
    expect(x[0]).toBeCloseTo(1, 15);
    expect(x[1]).toBeCloseTo(2, 15);
    expect(solve([1, 2, 2, 4], [1, 2], 2)).toBeNull();
    expect(solve([0, 0, 0, 0], [1, 2], 2)).toBeNull();
  });
});

describe("Newton and equilibria", () => {
  it("finds the Lorenz equilibria exactly", () => {
    const c = Math.sqrt(BETA * (RHO - 1));
    const seeds = [
      [0.5, 0.5, 0.5],
      [10, 10, 30],
      [-10, -10, 30],
      [7, 9, 25],
    ];
    const roots = findEquilibria(lorenz, seeds, 3, { jacobian: lorenzJac });
    expect(roots).toHaveLength(3);
    const expected = [
      [-c, -c, RHO - 1],
      [0, 0, 0],
      [c, c, RHO - 1],
    ];
    roots.forEach((r, i) => expected[i]!.forEach((v, j) => expect(Math.abs(r[j]! - v)).toBeLessThan(1e-12)));
  });

  it("works with the numerical Jacobian and returns the same roots whatever the seed order", () => {
    const seeds = [-6, -3, 0.3, 3, 6].map((x) => [x, 0.1]);
    const a = findEquilibria(pendulum, seeds, 2);
    const b = findEquilibria(pendulum, [...seeds].reverse(), 2);
    expect(a.map((r) => Array.from(r))).toEqual(b.map((r) => Array.from(r)));
    expect(a.map((r) => Math.round(r[0]! / Math.PI) + 0)).toEqual([-2, -1, 0, 1, 2]);
    for (const r of a) expect(Math.abs(r[0]! / Math.PI - Math.round(r[0]! / Math.PI))).toBeLessThan(1e-13);
  });

  it("merges −0 and +0 into a single +0 root, so digests do not depend on the seed's sign", () => {
    const linear: VectorField = (y, out) => {
      out[0] = 2 * y[0]!;
    };
    const roots = findEquilibria(linear, [[-0], [0], [-1e-3]], 1);
    expect(roots).toHaveLength(1);
    expect(Object.is(roots[0]![0], 0)).toBe(true);
  });

  it("reports non-convergence instead of returning garbage", () => {
    // f(x) = x^2 + 1 has no real root.
    const r = newton((y, out) => {
      out[0] = y[0]! * y[0]! + 1;
    }, [0.5], 1, { maxIter: 30 });
    expect(r.converged).toBe(false);
  });
});

describe("classification", () => {
  const k = (eig: Array<[number, number]>) => classifyEquilibrium(eig.map(([re, im]) => ({ re, im }))).kind;

  it("names the planar cases", () => {
    expect(k([[-1, 0], [-2, 0]])).toBe("stable-node");
    expect(k([[2, 0], [1, 0]])).toBe("unstable-node");
    expect(k([[1, 0], [-1, 0]])).toBe("saddle");
    expect(k([[-0.5, 2], [-0.5, -2]])).toBe("stable-focus");
    expect(k([[0.5, 2], [0.5, -2]])).toBe("unstable-focus");
    expect(k([[0, 1], [0, -1]])).toBe("center");
    expect(k([[0, 0], [-1, 0]])).toBe("non-hyperbolic");
  });

  it("classifies the equilibria of the brand's examples", () => {
    // Van der Pol, mu = 1.5: the origin is an unstable focus (the limit cycle surrounds it).
    const vdp = numericJacobian(vanDerPol(1.5), [0, 0], 2);
    expect(classifyEquilibrium(eigen2(vdp[0]!, vdp[1]!, vdp[2]!, vdp[3]!)).kind).toBe("unstable-focus");
    // Lorenz, rho = 28: the origin is a saddle with one unstable direction; C± are saddle-foci.
    const origin = fixture.cases.find((c) => c.label === "lorenz-origin")!;
    const o = classifyEquilibrium(eigen3(origin.m));
    expect(o.kind).toBe("saddle");
    expect(o.unstableDims).toBe(1);
    const cplus = fixture.cases.find((c) => c.label === "lorenz-c+")!;
    expect(classifyEquilibrium(eigen3(cplus.m)).kind).toBe("saddle-focus");
    // Pendulum: hanging down is a (linear) center, upside down a saddle.
    expect(classifyEquilibrium(eigen2(0, 1, -1, 0)).kind).toBe("center");
    expect(classifyEquilibrium(eigen2(0, 1, 1, 0)).kind).toBe("saddle");
  });
});
