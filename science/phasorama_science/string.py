"""A string held at both ends: references for d'Alembert's solution, the harmonics and the laboratory's points.

    y_tt = c^2 y_xx - gamma y_t,   c^2 = T / mu,   y(0, t) = y(L, t) = 0,   released from rest from y0(x)

Same equations as packages/sims/src/vibrating-string/model.ts: L = 1 m, 199 points 5 mm apart, starts a raised-cosine
bump of half-width w = 0.1 m, a pluck (a triangle with its corner at x0) or one harmonic A sin(n pi x / L).

SymPy derives what the lessons state: any F(x - ct) + G(x + ct) solves the wave equation; released from rest the start
splits into two halves; sin(n pi x / L) cos(w t) solves it with the ends fixed exactly when w = n pi c / L, and with
damping each harmonic decays as e^(-gamma t / 2) at its own frequency sqrt(w^2 - gamma^2 / 4); the coefficients B_n of
the pluck and the bump in closed form; the start's energy, T/2 times the integral of y0'^2, and each harmonic's,
T L k^2 B^2 / 4; and the identity that makes the laboratory's step exact at one spacing per step: when c dt = h,
y(x + h, t) + y(x - h, t) = y(x, t + dt) + y(x, t - dt) for every F(x - ct) + G(x + ct).

NumPy, independently: d'Alembert's solution from the start's odd 2L-periodic extension at the presets' frames, and
with damping the harmonics' sum (d'Alembert plus the damped corrections, which fall off as 1/n^3); the coefficients by
quadrature (SciPy quad) on a grid of starts; the 199 points' frequencies and shapes from eigh of their matrix.

SciPy's DOP853 (rtol = atol = 1e-12) solves the 199 points' own equations, y_j'' = (c/h)^2 (y_{j+1} - 2 y_j + y_{j-1})
- gamma y_j', for two starts, without the laboratory's stepping: the tests check that stepping converges to it.
"""

from __future__ import annotations

import math

import numpy as np
import scipy
import sympy as sp
from scipy.integrate import quad, solve_ivp

RTOL = 1e-12
ATOL = 1e-12

LENGTH = 1.0
POINTS = 199
SPACING = LENGTH / (POINTS + 1)
BUMP = 0.1
FRAME = 0.02
# Every 25th frame (0.5 s) of each preset, at every 4th point.
EVERY_FRAME = 25
EVERY_POINT = 4


def _p(shape: str, at: float = 0.5, n: int = 1, gamma: float = 0.0, tension: float = 1.0, density: float = 1.0, height: float = 0.05) -> dict:
    return {"tension": tension, "density": density, "gamma": gamma, "shape": shape, "at": at, "n": n, "height": height}


# (name, params, frames of 0.02 s): the laboratory's presets.
PRESETS: tuple[tuple[str, dict, int], ...] = (
    ("bump", _p("bump", 0.5), 300),
    ("offcenter", _p("bump", 0.3), 300),
    ("fundamental", _p("harmonic", n=1), 300),
    ("third", _p("harmonic", n=3), 200),
    ("pluck", _p("pluck", 0.5), 300),
    ("guitar", _p("pluck", 0.2), 300),
    ("damped", _p("pluck", 0.2, gamma=0.4), 500),
)

# Starts the points' own equations are solved for with DOP853, at these times.
CHAIN = (
    ("guitar-damped", _p("pluck", 0.2, gamma=0.4)),
    ("tight-bump", _p("bump", 0.3, tension=2.0)),
)
CHAIN_TIMES = (0.25, 0.5, 1.0)

# Starts whose first twelve coefficients are checked by quadrature.
GRID = tuple(_p("pluck", a) for a in (0.2, 0.25, 0.3, 0.5, 0.73)) + tuple(_p("bump", a) for a in (0.3, 0.5, 0.61)) + (_p("harmonic", n=3),)
GRID_N = 12


def speed(p: dict) -> float:
    return math.sqrt(p["tension"] / p["density"])


def start(p: dict, x: np.ndarray) -> np.ndarray:
    x = np.asarray(x, dtype=float)
    A = p["height"]
    if p["shape"] == "harmonic":
        return A * np.sin(p["n"] * np.pi * x / LENGTH)
    if p["shape"] == "pluck":
        a = p["at"]
        return np.where(x <= a, A * x / a, A * (LENGTH - x) / (LENGTH - a))
    s = x - p["at"]
    return np.where(np.abs(s) < BUMP, A * np.cos(np.pi * s / (2 * BUMP)) ** 2, 0.0)


def extension(p: dict, s: np.ndarray) -> np.ndarray:
    """The start continued to the whole line, odd about each end: F(-s) = -F(s), F(s + 2L) = F(s)."""
    u = np.mod(s, 2 * LENGTH)
    return np.where(u <= LENGTH, start(p, np.minimum(u, LENGTH)), -start(p, np.clip(2 * LENGTH - u, 0.0, LENGTH)))


def breaks(p: dict) -> list[float]:
    if p["shape"] == "pluck":
        return [p["at"]]
    if p["shape"] == "bump":
        return [p["at"] - BUMP, p["at"], p["at"] + BUMP]
    return []


def coefficient_quad(p: dict, n: int) -> float:
    """B_n = (2/L) integral of y0(x) sin(n pi x / L), by adaptive quadrature split at the start's corners."""
    k = n * np.pi / LENGTH
    edges = [0.0] + [b for b in breaks(p) if 0 < b < LENGTH] + [LENGTH]
    total = 0.0
    for a, b in zip(edges, edges[1:]):
        val, _ = quad(lambda x: float(start(p, x)) * math.sin(k * x), a, b, epsabs=1e-15, epsrel=1e-13, limit=200)
        total += val
    return 2 * total / LENGTH


def coefficients_closed(p: dict, ns: np.ndarray) -> np.ndarray:
    """The closed forms SymPy derives, vectorized."""
    A, L = p["height"], LENGTH
    k = ns * np.pi / L
    if p["shape"] == "harmonic":
        return np.where(ns == p["n"], A, 0.0)
    if p["shape"] == "pluck":
        a = p["at"]
        return 2 * A * L * L * np.sin(k * a) / (ns**2 * np.pi**2 * a * (L - a))
    q = np.pi / BUMP
    d = q * q - k * k
    singular = np.abs(d) < 1e-9 * q * q
    inner = np.where(singular, BUMP / 2, np.sin(k * BUMP) * q * q / np.where(singular, 1.0, k * d))
    return 2 * A / L * np.sin(k * p["at"]) * inner


def exact(p: dict, x: np.ndarray, t: float, terms: int = 4000) -> np.ndarray:
    """The continuous string. Undamped: (F(x - ct) + F(x + ct)) / 2. Damped: e^(-gamma t / 2) times that plus, for each
    harmonic, B_n (cos w'_n t + gamma / (2 w'_n) sin w'_n t - cos w_n t) sin(n pi x / L)."""
    c = speed(p)
    y = (extension(p, x - c * t) + extension(p, x + c * t)) / 2
    g = p["gamma"]
    if g == 0:
        return y
    ns = np.arange(1, terms + 1, dtype=float)
    B = coefficients_closed(p, ns)
    w = ns * np.pi * c / LENGTH
    wd = np.sqrt(w * w - g * g / 4)
    swing = np.cos(wd * t) + g / (2 * wd) * np.sin(wd * t) - np.cos(w * t)
    y = y + np.sin(np.outer(x, ns) * np.pi / LENGTH) @ (B * swing)
    return math.exp(-g * t / 2) * y


def exact_by_series(p: dict, x: np.ndarray, t: float, terms: int) -> np.ndarray:
    """The plain harmonics' sum, sum B_n D_n(t) sin(n pi x / L), to check `exact` against."""
    c, g = speed(p), p["gamma"]
    ns = np.arange(1, terms + 1, dtype=float)
    B = coefficients_closed(p, ns)
    w = ns * np.pi * c / LENGTH
    wd = np.sqrt(w * w - g * g / 4)
    D = math.exp(-g * t / 2) * (np.cos(wd * t) + g / (2 * wd) * np.sin(wd * t))
    return np.sin(np.outer(x, ns) * np.pi / LENGTH) @ (B * D)


def start_energy(p: dict) -> float:
    A, T = p["height"], p["tension"]
    if p["shape"] == "pluck":
        return T * A * A * LENGTH / (2 * p["at"] * (LENGTH - p["at"]))
    if p["shape"] == "bump":
        return T * A * A * math.pi**2 / (8 * BUMP)
    k = p["n"] * math.pi / LENGTH
    return T * LENGTH * k * k * A * A / 4


def harmonic_energy(p: dict, n: int, B: float) -> float:
    k = n * math.pi / LENGTH
    return p["tension"] * LENGTH * k * k * B * B / 4


def points() -> np.ndarray:
    return np.arange(1, POINTS + 1) * SPACING


def chain_matrix(c: float) -> np.ndarray:
    M = np.diag(-2.0 * np.ones(POINTS)) + np.diag(np.ones(POINTS - 1), 1) + np.diag(np.ones(POINTS - 1), -1)
    return (c / SPACING) ** 2 * M


def chain(p: dict) -> dict:
    """The 199 points' own equations by DOP853, from the start at rest."""
    c, g = speed(p), p["gamma"]
    K = chain_matrix(c)

    def rhs(_t: float, u: np.ndarray) -> np.ndarray:
        y, v = u[:POINTS], u[POINTS:]
        return np.concatenate([v, K @ y - g * v])

    u0 = np.concatenate([start(p, points()), np.zeros(POINTS)])
    sol = solve_ivp(rhs, (0.0, CHAIN_TIMES[-1]), u0, method="DOP853", t_eval=list(CHAIN_TIMES), rtol=RTOL, atol=ATOL)
    if not sol.success:
        raise RuntimeError(sol.message)
    return {"times": list(CHAIN_TIMES), "states": [list(sol.y[:, i]) for i in range(len(CHAIN_TIMES))]}


def eigen() -> dict:
    """eigh of the points' matrix at c = 1: frequencies and shapes against (2c/h) sin(n pi / (2(N + 1))) and sin(j n pi / (N + 1))."""
    vals, vecs = np.linalg.eigh(-chain_matrix(1.0))
    omega = np.sqrt(vals)
    j = np.arange(1, POINTS + 1)
    shape_error = 0.0
    for n in range(1, POINTS + 1):
        s = np.sin(j * n * np.pi / (POINTS + 1))
        s /= np.linalg.norm(s)
        v = vecs[:, n - 1]
        shape_error = max(shape_error, float(np.max(np.abs(np.abs(v @ s) - 1.0))))
    formula = 2 / SPACING * np.sin(np.arange(1, POINTS + 1) * np.pi / (2 * (POINTS + 1)))
    return {
        "frequencies": [float(w) for w in omega[:12]],
        "highest": float(omega[-1]),
        "formulaError": float(np.max(np.abs(omega - formula)) / omega[-1]),
        "shapeError": shape_error,
        # How much slower than n pi c / L the points' harmonics swing: the first, the tenth and the hundredth.
        "lag": [float(1 - omega[n - 1] / (n * np.pi)) for n in (1, 10, 100)],
    }


def symbolic() -> dict:
    x, t, c, L, T, mu, A, a, w, g = sp.symbols("x t c L T mu A x0 w gamma", positive=True)
    n = sp.symbols("n", integer=True, positive=True)
    F, G = sp.Function("F"), sp.Function("G")
    y = F(x - c * t) + G(x + c * t)
    dalembert = sp.simplify(sp.diff(y, t, 2) - c**2 * sp.diff(y, x, 2)) == 0
    # Released from rest, F(x) + G(x) = y0 and -c F' + c G' = 0: G = F = y0 / 2, the two halves.
    halves = sp.simplify((sp.diff(F(x - c * t) + F(x + c * t), t)).subs(t, 0)) == 0

    omega = sp.symbols("omega", positive=True)
    k = n * sp.pi / L
    mode = sp.sin(k * x) * sp.cos(omega * t)
    residual = sp.simplify((sp.diff(mode, t, 2) - c**2 * sp.diff(mode, x, 2)) / mode)
    mode_omega = [str(s) for s in sp.solve(sp.Eq(residual, 0), omega)]
    ends = sp.simplify(mode.subs(x, 0)) == 0 and sp.simplify(mode.subs(x, L)) == 0

    wd = sp.sqrt(c**2 * k**2 - g**2 / 4)
    damped = sp.exp(-g * t / 2) * (sp.cos(wd * t) + g / (2 * wd) * sp.sin(wd * t)) * sp.sin(k * x)
    damped_solves = sp.simplify(sp.diff(damped, t, 2) + g * sp.diff(damped, t) - c**2 * sp.diff(damped, x, 2)) == 0
    damped_from_rest = sp.simplify(sp.diff(damped, t).subs(t, 0)) == 0 and sp.simplify(damped.subs(t, 0) - sp.sin(k * x)) == 0

    # The coefficients, B_n = (2/L) integral of y0 sin(kx).
    B_pluck = sp.simplify(2 / L * (sp.integrate(A * x / a * sp.sin(k * x), (x, 0, a)) + sp.integrate(A * (L - x) / (L - a) * sp.sin(k * x), (x, a, L))))
    pluck_closed = 2 * A * L**2 * sp.sin(k * a) / (n**2 * sp.pi**2 * a * (L - a))
    pluck_ok = sp.simplify(B_pluck - pluck_closed) == 0
    # The bump, about its center s = x - x0: sin(k(s + x0)) = sin(k x0) cos(ks) + cos(k x0) sin(ks), and the odd part's
    # integral vanishes, so B_n = (2/L) A sin(k x0) times the integral of cos^2(pi s / 2w) cos(ks).
    kk = sp.symbols("k", positive=True)
    sv = sp.symbols("s", real=True)
    bump_s = sp.cos(sp.pi * sv / (2 * w)) ** 2
    odd_vanishes = sp.simplify(sp.integrate(bump_s * sp.sin(kk * sv), (sv, -w, w), conds="none")) == 0
    inner = sp.integrate(bump_s * sp.cos(kk * sv), (sv, -w, w), conds="none")
    inner_closed = sp.sin(kk * w) * (sp.pi / w) ** 2 / (kk * ((sp.pi / w) ** 2 - kk**2))
    bump_ok = odd_vanishes and sp.simplify(inner - inner_closed) == 0
    # At k = pi/w the closed form's limit is w/2, which is the integral of cos^2(pi s / 2w) cos(pi s / w) itself.
    at_q = sp.integrate(bump_s * sp.cos(sp.pi * sv / w), (sv, -w, w))
    bump_singular = sp.simplify(sp.limit(inner_closed, kk, sp.pi / w) - w / 2) == 0 and sp.simplify(at_q - w / 2) == 0

    # Energies: the start's, T/2 times the integral of y0'^2, and one harmonic's.
    E_pluck = sp.simplify(T / 2 * (sp.integrate((A / a) ** 2, (x, 0, a)) + sp.integrate((A / (L - a)) ** 2, (x, a, L))))
    E_bump = sp.simplify(T / 2 * sp.integrate(sp.diff(A * bump_s, sv) ** 2, (sv, -w, w)))
    B = sp.symbols("B", positive=True)
    one = B * sp.sin(k * x) * sp.cos(c * k * t)
    E_one = sp.simplify(sp.integrate(mu / 2 * sp.diff(one, t) ** 2 + T / 2 * sp.diff(one, x) ** 2, (x, 0, L)).subs(c, sp.sqrt(T / mu)))

    # The laboratory's step at one spacing per step: y(x + h, t) + y(x - h, t) = y(x, t + dt) + y(x, t - dt) when c dt = h.
    h = sp.symbols("h", positive=True)
    Y = lambda xx, tt: F(xx - c * tt) + G(xx + c * tt)  # noqa: E731
    magic = sp.simplify((Y(x + h, t) + Y(x - h, t) - Y(x, t + h / c) - Y(x, t - h / c))) == 0
    # Its first step from rest, y + dt^2 a / 2 = (y_{j+1} + y_{j-1}) / 2, is d'Alembert's at t = dt: (F(x - h) + F(x + h)) / 2.
    first = sp.simplify((F(x - c * (h / c)) + F(x + c * (h / c))) / 2 - (F(x + h) + F(x - h)) / 2) == 0

    return {
        "dalembert": dalembert,
        "halvesFromRest": halves,
        "modeOmega": mode_omega,
        "modeEnds": bool(ends),
        "dampedSolves": damped_solves,
        "dampedFromRest": bool(damped_from_rest),
        "pluckCoefficient": str(B_pluck) if not pluck_ok else str(pluck_closed),
        "pluckClosedForm": pluck_ok,
        "bumpClosedForm": bump_ok,
        "bumpSingular": bump_singular,
        "pluckEnergy": str(E_pluck),
        "bumpEnergy": str(E_bump),
        "harmonicEnergy": str(E_one),
        "exactAtOneSpacing": magic,
        "firstStep": first,
    }


def preset_reference(name: str, p: dict, frames: int) -> dict:
    xs = points()[EVERY_POINT - 1 :: EVERY_POINT]
    ks = list(range(0, frames + 1, EVERY_FRAME))
    states = [list(exact(p, xs, k * FRAME)) for k in ks]
    ns = np.arange(1, 11)
    B = [coefficient_quad(p, int(m)) for m in ns]
    E = start_energy(p)
    shares = [harmonic_energy(p, int(m), b) / E for m, b in zip(ns, B)]
    total = sum(harmonic_energy(p, int(m), b) for m, b in zip(range(1, 20001), coefficients_closed(p, np.arange(1, 20001, dtype=float))))
    c = speed(p)
    return {
        "preset": name,
        "params": p,
        "frames": frames,
        "everyPoint": EVERY_POINT,
        "sampleFrames": ks,
        "states": states,
        "coefficients": B,
        "shares": shares,
        "startEnergy": E,
        "harmonicsEnergy": float(total),
        "speed": c,
        "fundamental": c / (2 * LENGTH),
        "period": 2 * LENGTH / (p["n"] * c) if p["shape"] == "harmonic" else 2 * LENGTH / c,
    }


def build() -> dict:
    grid = []
    for p in GRID:
        grid.append({"params": p, "coefficients": [coefficient_quad(p, n) for n in range(1, GRID_N + 1)]})
    return {
        "id": "vibrating-string-structure",
        "description": "A string held at both ends: d'Alembert's solution and the harmonics by SymPy, the presets' exact motion by NumPy, coefficients by quadrature, the 199 points by eigh and DOP853",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": [preset_reference(name, p, frames) for name, p, frames in PRESETS],
        "grid": grid,
        "eigen": eigen(),
        "chain": [{"name": name, "params": p, **chain(p)} for name, p in CHAIN],
    }
