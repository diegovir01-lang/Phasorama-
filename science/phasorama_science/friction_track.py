"""A car on a track with hills and valleys, held on its rails, with kinetic friction over a rough stretch and a spring at
the track's start: references for every laboratory preset.

    N/m = g cos(alpha) + kappa v^2,   kappa = h'' / (1 + h'^2)^(3/2),   tan(alpha) = h'(x)
    dx/dt = v cos(alpha),   dv/dt = -g sin(alpha) - mu |N/m| sgn(v),   dQ/dt = m mu |N/m| |v|    on the track (x >= 0)
    dx/dt = v,              dv/dt = -(k/m) x,                          dQ/dt = 0                 off its start (x < 0)

with the friction only over the rough stretch between x_a and x_b. Same model as
packages/sims/src/friction-track/model.ts: v is the velocity along the track, positive to the right; the tracks are
those of the energy-track laboratory, a few nodes joined by smooth steps of degree seven; where the car comes to rest
on the rough stretch it stays if |h'(x)| <= mu, and slides back otherwise. The run ends where the car reaches the wall
at x = -2 m or the track's end at x = 12 m. The mechanical energy E = m v^2 / 2 + m g h(x) + k x^2 / 2 [x < 0] falls,
and E + Q stays what E was at the start.

SymPy derives what the lessons state: the work of friction on level ground, -mu m g d; the stopping distance
v0^2 / (2 mu g), whatever the mass; the distance h / mu on a rough floor after a smooth slide from height h, and
k X^2 / (2 mu m g) after a spring; that the law turns E into Q at the rate mu |N| |v|, so that E + Q is kept; the force
across the track m (g cos(alpha) + kappa v^2) from the car's acceleration along the curve y = h(x); that friction can
hold the car at rest where tan(alpha) <= mu; and the smooth step's second derivative.

SciPy's DOP853 (rtol = atol = 1e-13) integrates the same law one piece of the track at a time (between nodes and the
rough stretch's ends), independently of the laboratory's code, with terminal events at the piece's ends, at the wall,
where the force across the track changes sign (a kink in the friction's |N|) and where the velocity reaches zero, where
it decides whether the car stays or slides back. It measures every preset
and a grid of 60 random runs.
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
MAX_TIME = 30.0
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


def _p(track="valley", H=10.0, m=1.0, k=0.0, mu=0.1, xa=0.0, xb=12.0, x0=3.0, v0=0.0, duration=12.0) -> dict:
    return {"track": track, "H": H, "m": m, "k": k, "mu": mu, "xa": xa, "xb": xb, "x0": x0, "v0": v0, "duration": duration}


# The laboratory's presets, as packages/sims/src/friction-track/index.ts defines them.
PRESETS = [
    ("valley", _p()),
    ("smooth", _p(mu=0.0, duration=6.0)),
    ("patch", _p(track="level", x0=0.0, v0=6.0, mu=0.2, xa=4.0, xb=8.0, duration=3.0)),
    ("stop", _p(track="level", x0=0.0, v0=6.0, mu=0.3, duration=3.0)),
    ("slide", _p(track="slide", H=4.0, mu=0.4, xa=6.0, xb=12.0, duration=4.0)),
    ("launch", _p(track="level", k=1000.0, x0=-0.2, mu=0.25, duration=4.0)),
    ("rough", _p(track="slide", mu=0.1, duration=4.0)),
    ("stick", _p(track="slide", x0=0.6, mu=0.3, duration=3.0)),
    ("slip", _p(track="slide", x0=0.6, mu=0.1, duration=3.0)),
    ("hill", _p(track="hill", H=4.0, x0=0.0, v0=9.0, duration=5.0)),
    ("coaster", _p(track="coaster", x0=0.5, mu=0.03, duration=20.0)),
]


def _grid() -> list[dict]:
    """Random runs across the controls' ranges, on their steps, from a fixed seed."""
    rng = random.Random(20261227)
    tracks = list(SHAPES)
    out = []
    for _ in range(60):
        out.append(
            _p(
                track=rng.choice(tracks),
                H=rng.randint(5, 100) * 0.1,
                m=rng.randint(5, 100) * 0.1,
                k=rng.randint(1, 200) * 10.0 * (rng.random() < 0.4),
                mu=rng.randint(0, 100) * 0.01 * (rng.random() < 0.9),
                xa=rng.randint(0, 24) * 0.5,
                xb=rng.randint(0, 24) * 0.5,
                x0=rng.randint(-20, 240) * 0.05,
                v0=rng.randint(-150, 150) * 0.1 * (rng.random() < 0.7),
                duration=rng.randint(2, 40) * 0.5,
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


def smooth_bend(u: float) -> float:
    return 420 * (u * (1 - u)) ** 2 * (1 - 2 * u)


def _piece(xs: list[float], x: float) -> int:
    return max(j for j in range(len(xs) - 1) if xs[j] <= x) if x < xs[-1] else len(xs) - 2


def height(p: dict, x: float) -> float:
    xs, ys = profile(p)
    if x <= xs[0]:
        return ys[0]
    if x >= xs[-1]:
        return ys[-1]
    i = _piece(xs, x)
    return ys[i] + (ys[i + 1] - ys[i]) * smooth((x - xs[i]) / (xs[i + 1] - xs[i]))


def slope(p: dict, x: float) -> float:
    xs, ys = profile(p)
    if x <= xs[0] or x >= xs[-1]:
        return 0.0
    i = _piece(xs, x)
    L = xs[i + 1] - xs[i]
    return (ys[i + 1] - ys[i]) * smooth_rate((x - xs[i]) / L) / L


def bend(p: dict, x: float) -> float:
    xs, ys = profile(p)
    if x <= xs[0] or x >= xs[-1]:
        return 0.0
    i = _piece(xs, x)
    L = xs[i + 1] - xs[i]
    return (ys[i + 1] - ys[i]) * smooth_bend((x - xs[i]) / L) / (L * L)


def rough(p: dict) -> tuple[float, float] | None:
    lo, hi = min(p["xa"], p["xb"]), max(p["xa"], p["xb"])
    return (lo, hi) if p["mu"] > 0 and hi > lo else None


def on_rough(p: dict, x: float, d: int) -> bool:
    r = rough(p)
    if r is None:
        return False
    lo, hi = r
    return lo < x < hi or (x == lo and d > 0) or (x == hi and d < 0)


def normal(p: dict, x: float, v: float) -> float:
    """The force across the track per unit mass, g cos(alpha) + kappa v^2."""
    s = slope(p, x)
    q = 1 + s * s
    return G / math.sqrt(q) + bend(p, x) / (q * math.sqrt(q)) * v * v


def energy(p: dict, x: float, v: float) -> float:
    return 0.5 * p["m"] * v * v + p["m"] * G * height(p, x) + (0.5 * p["k"] * x * x if x < 0 else 0.0)


def holds(p: dict, x: float, d: int) -> bool:
    s = slope(p, x)
    return s == 0 or (on_rough(p, x, d) and abs(s) <= p["mu"])


def measure(p: dict) -> dict:
    """Integrates the run with DOP853 piece by piece; returns its end, the last state, the events (turns, nodes passed,
    the spring touched and left, the rough stretch entered and left, the stop), where it reaches an end of the track,
    and samples [t, x, v, Q] every 0.5 s."""
    xs, ys = profile(p)
    m, k, mu = p["m"], p["k"], p["mu"]
    w2 = k / m
    T = min(p["duration"], MAX_TIME)
    r = rough(p)
    edges = [e for e in (r or ()) if 0 < e < X_MAX]
    nodes = xs[1:-1]
    bounds = sorted(set(xs) | set(edges))
    t = 0.0
    x, v, Q = p["x0"], p["v0"], 0.0
    events: list[dict] = []
    exit_: dict | None = None
    samples: list[list[float]] = []
    samples_at = [round(i * 0.5, 10) for i in range(int(T / 0.5 + 1e-9) + 1)]

    def ev(kind: str, te: float, xe: float, ve: float, qe: float) -> None:
        events.append({"kind": kind, "time": te, "x": xe, "v": ve, "Q": qe})

    def sample(lo: float, hi: float, at) -> None:
        for s in samples_at:
            if lo <= s <= hi and not any(abs(row[0] - s) < 1e-12 for row in samples):
                samples.append([s, *at(s)])

    flat = x < 0 or (x == 0 and v < 0)
    d = 1
    stuck = False
    # The sign of the force across the track: where it changes, the friction's |N| has a kink, and the integration
    # restarts there, as the laboratory cuts its step there.
    n_sign = 1
    if not flat:
        d = 1 if v > 0 else -1 if v < 0 else (-1 if slope(p, x) > 0 else 1)
        if v == 0 and holds(p, x, d):
            stuck = True
            if on_rough(p, x, d) or on_rough(p, x, -d):
                ev("stop", 0.0, x, 0.0, 0.0)

    for _guard in range(100000):
        if t >= T:
            break
        if stuck:
            sample(t, T, lambda s, x=x, Q=Q: [x, 0.0, Q])
            t = T
            break
        if flat:
            if v == 0 and (k == 0 or x == 0):
                sample(t, T, lambda s, x=x, Q=Q: [x, 0.0, Q])
                t = T
                break

            def f(_t, y):
                return [y[1], -w2 * y[0], 0.0]

            lo_edge, hi_edge = X_MIN, 0.0
            rough_here = False
        else:
            if x >= X_MAX and v > 0:
                exit_ = {"time": t, "x": X_MAX, "v": v, "Q": Q, "side": "right"}
                break
            if d > 0:
                i = max(j for j in range(len(bounds) - 1) if bounds[j] <= x)
            else:
                i = min(j for j in range(1, len(bounds)) if bounds[j] >= x) - 1
            lo_edge, hi_edge = bounds[i], bounds[i + 1]
            rough_here = on_rough(p, x, d)
            n_now = normal(p, x, v)
            if abs(n_now) > 1e-9:
                n_sign = 1 if n_now > 0 else -1

            def f(_t, y, d=d, rough_here=rough_here):
                s = slope(p, y[0])
                q = 1 + s * s
                c = 1 / math.sqrt(q)
                if not rough_here:
                    return [y[1] * c, -G * s * c, 0.0]
                n = G * c + bend(p, y[0]) / (q * math.sqrt(q)) * y[1] * y[1]
                fr = mu * abs(n)
                return [y[1] * c, -G * s * c - d * fr, m * fr * d * y[1]]

        def ev_lo(_t, y, e=lo_edge):
            return y[0] - e

        ev_lo.terminal = True
        ev_lo.direction = -1

        def ev_hi(_t, y, e=hi_edge):
            return y[0] - e

        ev_hi.terminal = True
        ev_hi.direction = 1

        def ev_turn(_t, y, d=d):
            return d * y[1]

        ev_turn.terminal = not flat
        ev_turn.direction = -1 if not flat else 0

        def ev_kink(_t, y, n_sign=n_sign):
            return n_sign * normal(p, y[0], y[1])

        ev_kink.terminal = True
        ev_kink.direction = -1
        evs = [ev_lo, ev_hi, ev_turn] + ([ev_kink] if rough_here else [])
        sol = solve_ivp(f, (t, T), [x, v, Q], method="DOP853", rtol=RTOL, atol=ATOL, events=evs, dense_output=True)
        if flat:
            for te, ye in zip(sol.t_events[2], sol.y_events[2]):
                if te > t + 1e-12:
                    ev("turn", float(te), float(ye[0]), 0.0, float(ye[2]))
        hits = [(float(sol.t_events[j][0]), j) for j in range(len(evs)) if (j != 2 or not flat) and len(sol.t_events[j]) and sol.t_events[j][0] > t + 1e-12]
        if sol.status == 1 and not hits:
            raise RuntimeError(f"an event at the start of a piece, t = {t}")
        if sol.status == 1 and hits:
            te, j = min(hits)
            ye = [float(c) for c in sol.y_events[j][0]]
            sample(t, te, lambda s: [float(c) for c in sol.sol(s)])
            t = te
            Q = ye[2]
            if j == 3:
                x, v = ye[0], ye[1]
                n_sign = -n_sign
                continue
            if j == 2:
                x, v = ye[0], 0.0
                ev("turn", t, x, 0.0, Q)
                if holds(p, x, d):
                    stuck = True
                    if rough_here:
                        ev("stop", t, x, 0.0, Q)
                    continue
                d = -1 if slope(p, x) > 0 else 1
                continue
            edge = lo_edge if j == 0 else hi_edge
            x, v = edge, ye[1]
            if flat:
                if j == 0:
                    exit_ = {"time": t, "x": X_MIN, "v": v, "Q": Q, "side": "left"}
                    break
                if k > 0:
                    ev("leave", t, 0.0, v, Q)
                flat = False
                d = 1
                if on_rough(p, 0.0, 1):
                    ev("rough", t, 0.0, v, Q)
                continue
            if edge == X_MAX and j == 1:
                if rough_here:
                    ev("smooth", t, X_MAX, v, Q)
                exit_ = {"time": t, "x": X_MAX, "v": v, "Q": Q, "side": "right"}
                break
            if edge == 0.0 and j == 0:
                if rough_here:
                    ev("smooth", t, 0.0, v, Q)
                if k > 0:
                    ev("touch", t, 0.0, v, Q)
                flat = True
                continue
            if edge in nodes:
                ev("pass", t, edge, v, Q)
            if edge in edges:
                now = on_rough(p, edge, d)
                if now != rough_here:
                    ev("rough" if now else "smooth", t, edge, v, Q)
            continue
        sample(t, T, lambda s: [float(c) for c in sol.sol(s)])
        t = float(sol.t[-1])
        x, v, Q = (float(c) for c in sol.y[:, -1])
        break

    compression = max([-p["x0"]] * (p["x0"] < 0) + [-e["x"] for e in events if e["kind"] == "turn" and e["x"] < 0] + [0.0])
    stop = next((e for e in events if e["kind"] == "stop"), None)
    return {
        "end": t,
        "final": [t, x, v, Q],
        "E0": energy(p, p["x0"], p["v0"]),
        "E": energy(p, x, v),
        "events": events,
        "exit": exit_,
        "stop": stop,
        "compression": compression if k > 0 else 0.0,
        "samples": sorted(samples),
    }


def symbolic() -> dict:
    m, g, mu, d, V, h, k, X = sp.symbols("m g mu d V h k X", positive=True)
    x, t, v, s_, kap = sp.symbols("x t v s kappa", real=True)
    # Level ground: N = m g, friction mu m g against the motion; its work over d is -mu m g d.
    work = sp.simplify(sp.integrate(-mu * m * g, (x, 0, d)) + mu * m * g * d) == 0
    # Stopping from V on rough level ground: m V^2 / 2 = mu m g d, d = V^2 / (2 mu g), whatever the mass.
    dstop = sp.solve(sp.Eq(m * V**2 / 2, mu * m * g * d), d)[0]
    stop = sp.simplify(dstop - V**2 / (2 * mu * g)) == 0 and sp.diff(dstop, m) == 0
    # After a smooth slide from height h onto a rough floor: m g h = mu m g d, d = h / mu.
    dslide = sp.solve(sp.Eq(m * g * h, mu * m * g * d), d)[0]
    slide = sp.simplify(dslide - h / mu) == 0 and sp.diff(dslide, m) == 0 and sp.diff(dslide, g) == 0
    # After a spring compressed X onto a rough floor: k X^2 / 2 = mu m g d.
    dlaunch = sp.solve(sp.Eq(k * X**2 / 2, mu * m * g * d), d)[0]
    launch = sp.simplify(dlaunch - k * X**2 / (2 * mu * m * g)) == 0
    # The law turns E into Q: with dx/dt = v cos(a), dv/dt = -g sin(a) - mu n sgn(v), tan(a) = hp, n >= 0,
    # d/dt (m v^2 / 2 + m g h(x)) = -m mu n |v| = -dQ/dt, for either sign of v.
    hp, n = sp.symbols("hp n", real=True)
    cos_a = 1 / sp.sqrt(1 + hp**2)
    sin_a = hp / sp.sqrt(1 + hp**2)
    balance = True
    for sgn in (1, -1):
        vv = sgn * V
        dE = m * vv * (-g * sin_a - mu * n * sgn) + m * g * hp * (vv * cos_a)
        balance = balance and sp.simplify(dE + m * mu * n * V) == 0
    # The force across the track: for the point (x(t), y(x(t))) moving along y with speed v, dx/dt = v / sqrt(1 + y'^2),
    # its acceleration along the unit normal (-y', 1) / sqrt(1 + y'^2) is kappa v^2 with kappa = y'' / (1 + y'^2)^(3/2),
    # and N / m = that plus g's part across the track, g cos(a).
    y = sp.Function("y")
    xt = sp.Function("x")(t)
    vt = sp.Function("v")(t)
    yp = sp.diff(y(xt), xt)
    dxdt = vt / sp.sqrt(1 + yp**2)
    pos = sp.Matrix([xt, y(xt)])
    vel = sp.diff(pos, t).subs(sp.Derivative(xt, t), dxdt)
    acc = sp.diff(vel, t).subs(sp.Derivative(xt, t), dxdt)
    normal = sp.Matrix([-yp, 1]) / sp.sqrt(1 + yp**2)
    a_n = sp.simplify(acc.dot(normal))
    curvature = sp.diff(y(xt), xt, 2) / (1 + yp**2) ** sp.Rational(3, 2)
    across = sp.simplify(a_n - curvature * vt**2) == 0
    gpart = sp.simplify(sp.Matrix([0, g]).dot(normal) - g / sp.sqrt(1 + yp**2)) == 0
    # At rest on a slope tan(a) = s >= 0: friction must cancel m g sin(a) and can give at most mu m g cos(a), so it holds
    # the car exactly where s <= mu.
    need = m * g * s_ / sp.sqrt(1 + s_**2)
    most = mu * m * g / sp.sqrt(1 + s_**2)
    hold = sp.simplify((most - need) - m * g * (mu - s_) / sp.sqrt(1 + s_**2)) == 0
    # The smooth step's second derivative.
    u = sp.symbols("u", real=True)
    S = 35 * u**4 - 84 * u**5 + 70 * u**6 - 20 * u**7
    bend_ = sp.simplify(sp.diff(S, u, 2) - 420 * u**2 * (1 - u) ** 2 * (1 - 2 * u)) == 0
    return {
        "frictionWork": bool(work),
        "stopDistance": bool(stop),
        "slideDistance": bool(slide),
        "launchDistance": bool(launch),
        "balance": bool(balance),
        "normalForce": bool(across and gpart),
        "hold": bool(hold),
        "smoothBend": bool(bend_),
    }


def build() -> dict:
    return {
        "id": "friction-track-structure",
        "description": "A car on a track with hills and valleys, held on its rails, with friction over a rough stretch and a spring at the start: the energy laws by SymPy, and every preset and 60 random runs by DOP853 piece by piece",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": [{"preset": name, "params": p, "dop853": measure(p)} for name, p in PRESETS],
        "grid": [{"params": p, "dop853": measure(p)} for p in GRID],
    }
