"""A car on a track with hills and valleys, held on its rails, without friction, with a spring at the track's start:
references for every laboratory preset.

    dx/dt = v cos(alpha),   dv/dt = -g sin(alpha),   tan(alpha) = h'(x)      on the track (x >= 0)
    dx/dt = v,              dv/dt = -(k/m) x                                 off its start (x < 0, level)

Same model as packages/sims/src/energy-track/model.ts: v is the velocity along the track, positive to the right; the
track is a few nodes joined by smooth steps of degree seven, h = y0 + (y1 - y0) S(u), S = 35u^4 - 84u^5 + 70u^6 - 20u^7,
level at every node; the spring's free end is at x = 0, and the run ends where the car reaches the wall at x = -2 m or
the track's end at x = 12 m. The energy E = m v^2 / 2 + m g (h(x) - h_ref) + k x^2 / 2 [x < 0] stays what it was.

SymPy derives what the lessons state: the kinetic energy as the work from rest, m v^2 / 2; gravity's work along any
track, -m g (h(b) - h(a)), whatever its shape; that moving h_ref changes no difference of U_g; that the law above keeps
E; the speed at the bottom sqrt(2 g h) and the height reached v^2 / (2 g), whatever the mass; the spring's energy
k x^2 / 2 as the area under k x, the speed it gives x sqrt(k / m) after a quarter period; and that the smooth step is
level, unbent and with a steady bend at both ends.

SciPy's DOP853 (rtol = atol = 1e-13) integrates the same law one segment of the track at a time, independently of the
laboratory's code, with terminal events at the segment's ends and the wall, and records where the velocity reaches zero.
It measures every preset and a grid of 60 random runs.
"""

from __future__ import annotations

import math
import random

import numpy as np
import scipy
import sympy as sp
from scipy.integrate import solve_ivp

RTOL = 1e-13
ATOL = 1e-13
G = 9.81
MAX_TIME = 20.0
X_MIN = -2.0
X_MAX = 12.0

SHAPES = {
    "level": [(0, 0), (12, 0)],
    "slide": [(0, 1), (6, 0), (12, 0)],
    "drop": [(0, 1), (3, 0), (12, 0)],
    "valley": [(0, 1), (6, 0), (12, 1)],
    "hill": [(0, 0), (6, 1), (12, 0)],
    "step": [(0, 0), (4, 0), (8, 1), (12, 1)],
    "coaster": [(0, 1), (3, 0), (6, 0.6), (9, 0.2), (12, 1)],
}


def _p(track="valley", H=10.0, m=1.0, k=0.0, x0=3.0, v0=0.0, href=0.0, duration=6.0) -> dict:
    return {"track": track, "H": H, "m": m, "k": k, "x0": x0, "v0": v0, "href": href, "duration": duration}


# The laboratory's presets, as packages/sims/src/energy-track/index.ts defines them.
PRESETS = [
    ("valley", _p()),
    ("cruise", _p(track="level", m=2.0, v0=4.0, x0=0.0, duration=4.0)),
    ("climb", _p(track="step", m=2.0, v0=6.0, x0=0.0, duration=4.0)),
    ("slide", _p(track="slide", duration=3.0)),
    ("drop", _p(track="drop", x0=1.5, duration=3.0)),
    ("zero", _p(href=5.0)),
    ("launch", _p(track="level", k=1000.0, x0=-0.2, duration=3.0)),
    ("launchup", _p(track="step", H=3.0, k=1000.0, x0=-0.2, duration=5.0)),
    ("bounce", _p(track="hill", H=4.0, k=200.0, duration=5.0)),
    ("trapped", _p(track="coaster", v0=10.0, duration=6.0)),
    ("over", _p(track="coaster", v0=12.0, duration=8.0)),
    ("perch", _p(track="coaster", x0=6.0, duration=4.0)),
    ("nudge", _p(track="coaster", x0=6.0, v0=0.5, duration=12.0)),
]


def _grid() -> list[dict]:
    """Random runs across the controls' ranges, on their steps, from a fixed seed."""
    rng = random.Random(20261229)
    tracks = list(SHAPES)
    out = []
    for _ in range(60):
        out.append(
            _p(
                track=rng.choice(tracks),
                H=rng.randint(5, 100) * 0.1,
                m=rng.randint(5, 100) * 0.1,
                k=rng.randint(1, 200) * 10.0 * (rng.random() < 0.5),
                x0=rng.randint(-20, 240) * 0.05,
                v0=rng.randint(-150, 150) * 0.1 * (rng.random() < 0.7),
                href=rng.randint(-10, 20) * 0.5 * (rng.random() < 0.4),
                duration=rng.randint(2, 24) * 0.5,
            )
        )
    return out


GRID = _grid()


def profile(p: dict) -> tuple[list[float], list[float]]:
    shape = SHAPES[p["track"]]
    return [float(x) for x, _ in shape], [0.0 if y == 0 else p["H"] * y for _, y in shape]


def smooth(u: float) -> float:
    return u**4 * (35 - 84 * u + 70 * u**2 - 20 * u**3)


def smooth_rate(u: float) -> float:
    return 140 * (u * (1 - u)) ** 3


def height(p: dict, x: float) -> float:
    xs, ys = profile(p)
    if x <= xs[0]:
        return ys[0]
    if x >= xs[-1]:
        return ys[-1]
    i = max(j for j in range(len(xs) - 1) if xs[j] <= x)
    return ys[i] + (ys[i + 1] - ys[i]) * smooth((x - xs[i]) / (xs[i + 1] - xs[i]))


def energy(p: dict, x: float, v: float) -> float:
    return 0.5 * p["m"] * v * v + p["m"] * G * (height(p, x) - p["href"]) + (0.5 * p["k"] * x * x if x < 0 else 0.0)


def measure(p: dict) -> dict:
    """Integrates the run with DOP853 segment by segment; returns its end, the last state, the turns, the nodes passed,
    the spring touched and left, where it reaches an end of the track, and samples every 0.5 s."""
    xs, ys = profile(p)
    m, k = p["m"], p["k"]
    w2 = k / m
    T = min(p["duration"], MAX_TIME)
    inner = xs[1:-1]
    t = 0.0
    x, v = p["x0"], p["v0"]
    turns: list[dict] = []
    passes: list[dict] = []
    touches: list[dict] = []
    leaves: list[dict] = []
    exit_: dict | None = None
    samples: list[list[float]] = []
    samples_at = [round(i * 0.5, 10) for i in range(int(T / 0.5 + 1e-9) + 1)]

    def sample(lo: float, hi: float, at) -> None:
        for s in samples_at:
            if lo <= s <= hi and not any(abs(r[0] - s) < 1e-12 for r in samples):
                samples.append([s, *at(s)])

    for _guard in range(10000):
        if t >= T:
            break
        left = x < 0 or (x == 0 and v < 0)
        if left:
            if v == 0 and (k == 0 or x == 0):
                sample(t, T, lambda s, x=x: [x, 0.0])
                t = T
                break

            def f(_t, y):
                return [y[1], -w2 * y[0]]

            lo_edge, hi_edge = X_MIN, 0.0
        else:
            # The segment the car moves into: by the direction of v, or of the force when at rest.
            if x >= X_MAX and v > 0:
                exit_ = {"time": t, "x": X_MAX, "v": v, "side": "right"}
                break
            if v == 0:
                slope_here = _slope(xs, ys, x)
                if slope_here == 0:
                    sample(t, T, lambda s, x=x: [x, 0.0])
                    t = T
                    break
                d = -1 if slope_here > 0 else 1
            else:
                d = 1 if v > 0 else -1
            if d > 0:
                i = max(j for j in range(len(xs) - 1) if xs[j] <= x)
            else:
                i = min(j for j in range(1, len(xs)) if xs[j] >= x) - 1
            x0s, x1s, y0s, y1s = xs[i], xs[i + 1], ys[i], ys[i + 1]

            def f(_t, y, x0s=x0s, x1s=x1s, y0s=y0s, y1s=y1s):
                L = x1s - x0s
                s = (y1s - y0s) * smooth_rate((y[0] - x0s) / L) / L
                c = 1 / math.sqrt(1 + s * s)
                return [y[1] * c, -G * s * c]

            lo_edge, hi_edge = x0s, x1s

        def ev_lo(_t, y, e=lo_edge):
            return y[0] - e

        ev_lo.terminal = True
        ev_lo.direction = -1

        def ev_hi(_t, y, e=hi_edge):
            return y[0] - e

        ev_hi.terminal = True
        ev_hi.direction = 1

        def ev_turn(_t, y):
            return y[1]

        ev_turn.terminal = False
        sol = solve_ivp(f, (t, T), [x, v], method="DOP853", rtol=RTOL, atol=ATOL, events=[ev_lo, ev_hi, ev_turn], dense_output=True)
        for te, ye in zip(sol.t_events[2], sol.y_events[2]):
            if te > t + 1e-12:
                turns.append({"time": float(te), "x": float(ye[0])})
        hit = [(float(sol.t_events[j][0]), j) for j in (0, 1) if len(sol.t_events[j]) and sol.t_events[j][0] > t + 1e-12]
        if sol.status == 1 and hit:
            te, j = min(hit)
            ye = [float(c) for c in sol.y_events[j][0]]
            sample(t, te, lambda s: [float(c) for c in sol.sol(s)])
            t = te
            edge = lo_edge if j == 0 else hi_edge
            x, v = edge, ye[1]
            if left and j == 0:
                exit_ = {"time": t, "x": X_MIN, "v": v, "side": "left"}
                break
            if left and j == 1:
                if k > 0:
                    leaves.append({"time": t, "v": v})
                continue
            if edge == X_MAX:
                exit_ = {"time": t, "x": X_MAX, "v": v, "side": "right"}
                break
            if edge == 0.0 and j == 0:
                if k > 0:
                    touches.append({"time": t, "v": v})
                continue
            if edge in inner:
                passes.append({"time": t, "x": edge, "v": v})
            continue
        sample(t, T, lambda s: [float(c) for c in sol.sol(s)])
        t = float(sol.t[-1])
        x, v = float(sol.y[0, -1]), float(sol.y[1, -1])
        break

    compression = max([-p["x0"]] * (p["x0"] < 0) + [-tr["x"] for tr in turns if tr["x"] < 0] + [0.0])
    return {
        "end": t,
        "final": [t, x, v],
        "E0": energy(p, p["x0"], p["v0"]),
        "E": energy(p, x, v),
        "turns": turns,
        "passes": passes,
        "touches": touches,
        "leaves": leaves,
        "exit": exit_,
        "compression": compression if k > 0 else 0.0,
        "samples": sorted(samples),
    }


def _slope(xs: list[float], ys: list[float], x: float) -> float:
    if x <= xs[0] or x >= xs[-1]:
        return 0.0
    i = max(j for j in range(len(xs) - 1) if xs[j] <= x)
    L = xs[i + 1] - xs[i]
    return (ys[i + 1] - ys[i]) * smooth_rate((x - xs[i]) / L) / L


def symbolic() -> dict:
    m, g, k, X, V, h, H, c = sp.symbols("m g k X V h H c", positive=True)
    v, x, a, b, u, t = sp.symbols("v x a b u t", real=True)
    # The kinetic energy: the work m (dv/dt) dx = m v dv from rest to v.
    kinetic = sp.simplify(sp.integrate(m * v, (v, 0, V)) - m * V**2 / 2) == 0
    # Gravity along a track y(x): -m g sin(alpha) ds with ds = sqrt(1 + y'^2) dx and sin(alpha) = y' / sqrt(1 + y'^2),
    # so -m g y'(x) dx, whose integral is -m g (y(b) - y(a)) whatever y is.
    y = sp.Function("y")
    yp = sp.diff(y(x), x)
    integrand = sp.simplify(-m * g * (yp / sp.sqrt(1 + yp**2)) * sp.sqrt(1 + yp**2))
    any_path = sp.simplify(sp.integrate(integrand, (x, a, b)) + m * g * (y(b) - y(a))) == 0
    # Moving the zero of U_g changes no difference of it.
    href = sp.symbols("h_ref", real=True)
    h1, h2 = sp.symbols("h1 h2", real=True)
    zero = sp.simplify((m * g * (h2 - href) - m * g * (h1 - href)) - m * g * (h2 - h1)) == 0
    # The law keeps E: d/dt (m v^2 / 2 + m g h(x)) = m v dv/dt + m g h'(x) dx/dt = 0 with dv/dt = -g sin(alpha),
    # dx/dt = v cos(alpha), h' = tan(alpha).
    hp = sp.symbols("hp", real=True)
    cos_a = 1 / sp.sqrt(1 + hp**2)
    sin_a = hp / sp.sqrt(1 + hp**2)
    kept = sp.simplify(m * v * (-g * sin_a) + m * g * hp * (v * cos_a)) == 0
    # Let go from rest at height h: m g h = m V^2 / 2 at the bottom, V = sqrt(2 g h); thrown at V, it rises V^2 / (2 g).
    bottom = sp.solve(sp.Eq(m * g * h, m * V**2 / 2), V)[0]
    speed = sp.simplify(bottom - sp.sqrt(2 * g * h)) == 0 and sp.diff(bottom, m) == 0
    rise = sp.solve(sp.Eq(m * V**2 / 2, m * g * h), h)[0]
    height_ = sp.simplify(rise - V**2 / (2 * g)) == 0 and sp.diff(rise, m) == 0
    # The spring: the area under k x is k X^2 / 2; it gives V = X sqrt(k / m), leaving after a quarter period.
    spring = sp.simplify(sp.integrate(k * x, (x, 0, X)) - k * X**2 / 2) == 0
    vlaunch = sp.solve(sp.Eq(k * X**2 / 2, m * V**2 / 2), V)[0]
    w = sp.sqrt(k / m)
    xt = -X * sp.cos(w * t)
    quarter = sp.simplify(xt.subs(t, sp.pi / (2 * w))) == 0 and sp.simplify(sp.diff(xt, t).subs(t, sp.pi / (2 * w)) - vlaunch) == 0
    launch = sp.simplify(vlaunch - X * sp.sqrt(k / m)) == 0 and quarter
    # The smooth step: S(0) = 0, S(1) = 1, with S', S'' and S''' zero at both ends.
    S = 35 * u**4 - 84 * u**5 + 70 * u**6 - 20 * u**7
    ends = S.subs(u, 0) == 0 and S.subs(u, 1) == 1
    flat = all(sp.diff(S, u, n).subs(u, e) == 0 for n in (1, 2, 3) for e in (0, 1))
    rate = sp.simplify(sp.diff(S, u) - 140 * (u * (1 - u)) ** 3) == 0
    return {
        "kinetic": bool(kinetic),
        "anyPath": bool(any_path),
        "zero": bool(zero),
        "kept": bool(kept),
        "bottomSpeed": bool(speed),
        "riseHeight": bool(height_),
        "springArea": bool(spring),
        "launch": bool(launch),
        "smoothStep": bool(ends and flat and rate),
    }


def build() -> dict:
    return {
        "id": "energy-track-structure",
        "description": "A car on a track with hills and valleys, held on its rails, without friction, with a spring at the start: the energy laws by SymPy, and every preset and 60 random runs by DOP853 segment by segment",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": [{"preset": name, "params": p, "dop853": measure(p)} for name, p in PRESETS],
        "grid": [{"params": p, "dop853": measure(p)} for p in GRID],
    }
