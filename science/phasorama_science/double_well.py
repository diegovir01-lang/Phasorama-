"""The tilted double well with friction: references for its equilibria, separatrices and basins.

    x' = y,   y' = x - x^3 - gamma y + F,   V(x) = x^4/4 - x^2/2 - F x,   E = y^2/2 + V(x)

Same equations as packages/sims/src/double-well/model.ts.

SymPy derives, exactly, what the lessons state: the equilibria are the roots of x^3 - x - F = 0 on y = 0, the Jacobian
there is [[0, 1], [1 - 3x^2, -gamma]], the discriminant of the cubic vanishes at |F| = 2/(3 sqrt 3), where a valley and
the hump meet at x = -+1/sqrt 3 with a zero eigenvalue, and a valley x* is approached without overshoot once
gamma >= 2 sqrt(3x*^2 - 1) (2 sqrt 2 at F = 0). NumPy's companion-matrix roots and eigenvalues give the numbers the
TypeScript model must reproduce for a grid of (gamma, F).

SciPy (DOP853, rtol = atol = 1e-12) supplies the rest:

- separatrices: each branch of the saddle's stable manifold, integrated backward in time from 1e-6 along the stable
  eigenvector, and of the unstable manifold, forward along the unstable one, sampled every 0.05 time units;
- fates: where a grid of starts ends, judged when its energy first falls below the hump's (then it cannot cross the
  hump again), and checked by integrating to t = 200;
- dissipation: E(T) - E(0) against -gamma times the integral of y^2, integrated alongside.
"""

from __future__ import annotations

import numpy as np
import scipy
import sympy as sp
from scipy.integrate import solve_ivp

RTOL = 1e-12
ATOL = 1e-12
OFFSET = 1e-6
SAMPLE = 0.05

# The grid of parameters whose equilibria are tabulated: friction from negative (energy pumped in) to overdamped,
# and pushes on both sides of the saddle-node at 2/(3 sqrt 3) = 0.3849.
GAMMAS = (-0.1, 0.0, 0.3, 1.0, 2.5, 3.0)
FORCES = (-0.45, -0.3, -0.1, 0.0, 0.1, 0.25, 0.38, 0.39, 0.5)

# Separatrices drawn by the laboratory's presets (gamma, F, how long each branch is followed).
MANIFOLDS = ((0.3, 0.0, 20.0), (0.15, 0.0, 20.0), (0.3, 0.3, 20.0), (3.0, 0.0, 10.0))

# Starts whose valley is checked: the basins preset's three, and a coarse grid.
FATE_PARAMS = ((0.3, 0.0), (0.15, 0.0), (0.3, 0.3))
# (0, 0) is left out: it is the hump itself when F = 0.
FATE_STARTS = tuple((x, y) for x in (-1.8, -1.2, -0.6, 0.0, 0.6, 1.2, 1.8) for y in (-1.2, -0.6, 0.0, 0.6, 1.2) if (x, y) != (0.0, 0.0))


def rhs(gamma: float, force: float):
    def f(_t: float, u: np.ndarray) -> list[float]:
        return [u[1], u[0] - u[0] ** 3 - gamma * u[1] + force]

    return f


def potential(force: float, x):
    return x**4 / 4 - x**2 / 2 - force * x


def energy(force: float, x, y):
    return y**2 / 2 + potential(force, x)


def symbolic() -> dict:
    """Exact statements the lessons make, derived with SymPy and returned as floats and strings."""
    x, y, g, F = sp.symbols("x y gamma F", real=True)
    f = sp.Matrix([y, x - x**3 - g * y + F])
    J = f.jacobian([x, y])
    assert J == sp.Matrix([[0, 1], [1 - 3 * x**2, -g]])
    # V'(x) = -(x - x^3 + F): the force is minus the slope of the landscape.
    V = x**4 / 4 - x**2 / 2 - F * x
    assert sp.simplify(-sp.diff(V, x) - (x - x**3 + F)) == 0
    # dE/dt = -gamma y^2 along every solution.
    E = y**2 / 2 + V
    assert sp.simplify(sp.diff(E, x) * f[0] + sp.diff(E, y) * f[1] + g * y**2) == 0
    # The cubic x^3 - x - F has a double root where its discriminant vanishes.
    disc = sp.discriminant(x**3 - x - F, x)
    fc = sp.solve(sp.Eq(disc, 0), F)
    fc_pos = max(fc, key=lambda v: float(v))
    assert sp.simplify(fc_pos - 2 / (3 * sp.sqrt(3))) == 0
    fold_x = sp.solve(sp.Eq(3 * x**2 - 1, 0), x)
    # At a valley the eigenvalues are real (a node) once gamma^2 >= 4 (3x^2 - 1).
    lam = sp.symbols("lambda")
    char = sp.expand((J.subs(x, 1) - lam * sp.eye(2)).det())
    assert sp.expand(char - (lam**2 + g * lam + 2)) == 0
    node = sp.solve(sp.Eq(g**2 - 8, 0), g)
    node_pos = max(node, key=lambda v: float(v))
    # Eigenvalues at gamma = 3, F = 0 in a valley: -1 and -2.
    nodes3 = sorted(float(v) for v in sp.solve(char.subs(g, 3), lam))
    # At the hump (x = 0, F = 0) the determinant is -1: always a saddle.
    hump_det = (J.subs({x: 0})).det()
    return {
        "discriminant": str(sp.factor(disc)),
        "criticalForce": float(fc_pos),
        "foldX": sorted(float(v) for v in fold_x),
        "foldEnergy": float(V.subs({x: -1 / sp.sqrt(3), F: fc_pos})),
        "nodeFriction": float(node_pos),
        "valleyEigenvaluesAt3": nodes3,
        "humpDeterminant": float(hump_det),
        "smallPeriod": float(2 * sp.pi / sp.sqrt(2)),
    }


def equilibria(gamma: float, force: float) -> list[dict]:
    roots = np.roots([1.0, 0.0, -1.0, -force])
    real = sorted(float(r.real) for r in roots if abs(r.imag) < 1e-9)
    out = []
    for xs in real:
        J = np.array([[0.0, 1.0], [1.0 - 3.0 * xs * xs, -gamma]])
        ev = np.linalg.eigvals(J)
        ev = sorted(ev, key=lambda z: (-z.real, -z.imag))
        out.append({"x": xs, "eigenvalues": [[float(z.real), float(z.imag)] for z in ev], "energy": float(potential(force, xs))})
    return out


def eigvec(J: np.ndarray, lam: float) -> np.ndarray:
    # Same choice as sim-core's eigenvector2 for these matrices: orthogonal to the first row of J - lam I, (-b, a - lam).
    v = np.array([-J[0, 1], J[0, 0] - lam])
    v = v / np.hypot(v[0], v[1])
    return v if v[0] > 0 or (v[0] == 0 and v[1] > 0) else -v


def manifold(gamma: float, force: float, duration: float) -> dict:
    hump = [e for e in equilibria(gamma, force)][1]
    xs = hump["x"]
    J = np.array([[0.0, 1.0], [1.0 - 3.0 * xs * xs, -gamma]])
    grow, shrink = (z[0] for z in hump["eigenvalues"])
    vu, vs = eigvec(J, grow), eigvec(J, shrink)
    t = np.arange(0.0, duration + 1e-9, SAMPLE)
    branches = {}
    for name, v, sign in (("stable", vs, -1.0), ("unstable", vu, 1.0)):
        for side in (1.0, -1.0):
            u0 = [xs + side * OFFSET * v[0], side * OFFSET * v[1]]
            sol = solve_ivp(rhs(gamma, force), (0.0, sign * t[-1]), u0, method="DOP853", t_eval=sign * t, rtol=RTOL, atol=ATOL)
            if not sol.success:
                raise RuntimeError(sol.message)
            branches.setdefault(name, []).append(sol.y.T.tolist())
    return {"gamma": gamma, "force": force, "saddle": xs, "eigenvector": {"stable": vs.tolist(), "unstable": vu.tolist()}, **branches}


def fate(gamma: float, force: float, start: tuple[float, float]) -> dict:
    """The valley a start ends in: decided when its energy first drops below the hump's, then confirmed at t = 200."""
    eqs = equilibria(gamma, force)
    hump = eqs[1]

    def trapped(_t, u):
        return energy(force, u[0], u[1]) - hump["energy"]

    trapped.terminal = True
    trapped.direction = -1
    sol = solve_ivp(rhs(gamma, force), (0.0, 200.0), list(start), method="DOP853", rtol=RTOL, atol=ATOL, events=trapped)
    if not sol.success:
        raise RuntimeError(sol.message)
    if sol.t_events[0].size:
        u = sol.y_events[0][0]
        when = float(sol.t_events[0][0])
        side = "left" if u[0] < hump["x"] else "right"
    elif energy(force, *start) < hump["energy"]:
        when = 0.0
        side = "left" if start[0] < hump["x"] else "right"
    else:
        raise RuntimeError(f"{start} not trapped by t = 200")
    end = solve_ivp(rhs(gamma, force), (0.0, 200.0), list(start), method="DOP853", rtol=RTOL, atol=ATOL)
    xe = float(end.y[0, -1])
    valley = eqs[0]["x"] if side == "left" else eqs[2]["x"]
    assert abs(xe - valley) < 1e-6, (start, xe, valley)
    return {"gamma": gamma, "force": force, "start": list(start), "fate": side, "trappedAt": when}


def dissipation(gamma: float, force: float, start: tuple[float, float], duration: float) -> dict:
    def f(_t, u):
        x, y = u[0], u[1]
        return [y, x - x**3 - gamma * y + force, y * y]

    sol = solve_ivp(f, (0.0, duration), [start[0], start[1], 0.0], method="DOP853", rtol=RTOL, atol=ATOL)
    x, y, iy2 = sol.y[:, -1]
    return {
        "gamma": gamma,
        "force": force,
        "start": list(start),
        "duration": duration,
        "E0": float(energy(force, *start)),
        "E1": float(energy(force, x, y)),
        "integralY2": float(iy2),
    }


# How closely a rebuild must match the stored fixture. The separatrices are followed for 20 time units, the stable
# branches backward in time, where friction pumps energy in and neighbouring solutions spread apart: a change in the
# last bit of a step size (a different BLAS kernel's summation order in SciPy's error norm) moves their far ends by
# about 1e-7. Everything else rebuilds to 1e-13. The TypeScript module is compared with the separatrices to 1e-6.
REPRODUCIBLE = 1e-10
REPRODUCIBLE_MANIFOLDS = 1e-6


def matches(fresh: dict, stored: dict, close) -> bool:
    """Whether a rebuild matches the stored fixture, with the separatrices held to their own tolerance."""
    rest = [k for k in fresh if k != "manifolds"]
    return (
        fresh.keys() == stored.keys()
        and close({k: fresh[k] for k in rest}, {k: stored[k] for k in rest}, REPRODUCIBLE)
        and close(fresh["manifolds"], stored["manifolds"], REPRODUCIBLE_MANIFOLDS)
    )


def build() -> dict:
    return {
        "description": "Tilted double well with friction, x' = y, y' = x - x^3 - gamma y + F: equilibria, separatrices, fates",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "offset": OFFSET,
        "sample": SAMPLE,
        "symbolic": symbolic(),
        "equilibria": [{"gamma": g, "force": F, "equilibria": equilibria(g, F)} for g in GAMMAS for F in FORCES],
        "manifolds": [manifold(g, F, T) for g, F, T in MANIFOLDS],
        "fates": [fate(g, F, s) for g, F in FATE_PARAMS for s in FATE_STARTS],
        "dissipation": [dissipation(g, F, s, T) for g, F, s, T in ((0.3, 0.0, (-1.7, 1.0), 40.0), (0.15, 0.25, (1.8, -1.2), 30.0), (0.0, 0.0, (1.6, 0.0), 40.0))],
    }
