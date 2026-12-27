"""A block pushed along a level floor or a slope, with static and kinetic friction: references for every laboratory preset.

    m v' = F(t) - m g sin(theta) + f,   x' = v,   N = m g cos(theta)

Same model as packages/sims/src/newton-block/model.ts: x is measured along the surface, up the slope; the push F acts
for the first T seconds; while the block slides, the friction is kinetic, f = -mu_k N sign(v); while it is at rest,
it stays at rest as long as the rest of the forces along the surface, D = F - m g sin(theta), are no more than static
friction can hold (|D| <= mu_s N, and <= mu_k N, so that a block that starts does not stop again at once), the static
friction being -D; otherwise it starts toward D.

SymPy derives what the lessons state: with no net force the velocity is constant; a push F on a mass m on ice gives
a = F/m, and after a push of F for a time T the block keeps v = F T / m; sliding to rest on a floor takes v0 / (mu_k g)
over v0^2 / (2 mu_k g), whatever the mass; a block at rest starts only when F > mu_s m g, and then accelerates at
(F - mu_k m g)/m; on a slope N = m g cos(theta), the block at rest slides on its own exactly when tan(theta) > mu_s, then
at g (sin(theta) - mu_k cos(theta)); sent up, it slows at g (sin(theta) + mu_k cos(theta)).

SciPy's DOP853 (rtol = atol = 1e-13) integrates x' = v, v' = (F(t) - m g sin(theta) + f)/m stretch by stretch, independently of
the formulas, with an event for the velocity reaching zero and a stop where the push ends. It measures every preset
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
MAX_TIME = 20.0


def _p(m=2.0, F=10.0, push=20.0, theta=0.0, muS=0.0, muK=0.0, v0=0.0, duration=4.0) -> dict:
    return {"m": m, "F": F, "push": push, "theta": theta, "muS": muS, "muK": muK, "v0": v0, "duration": duration}


# The laboratory's presets, as packages/sims/src/newton-block/index.ts defines them.
PRESETS = [
    ("push", _p()),
    ("coast", _p(F=0.0, push=0.0, v0=3.0, duration=6.0)),
    ("nudge", _p(F=8.0, push=1.0, duration=6.0)),
    ("rough", _p(F=0.0, push=0.0, muS=0.2, muK=0.15, v0=3.0, duration=5.0)),
    ("hold", _p(m=5.0, F=15.0, muS=0.4, muK=0.3)),
    ("slide", _p(m=5.0, F=25.0, muS=0.4, muK=0.3)),
    ("release", _p(m=5.0, F=25.0, push=2.0, muS=0.4, muK=0.3, duration=5.0)),
    ("perch", _p(F=0.0, push=0.0, theta=20.0, muS=0.5, muK=0.4)),
    ("slope", _p(F=0.0, push=0.0, theta=30.0, muS=0.5, muK=0.4)),
    ("upslope", _p(F=0.0, push=0.0, theta=30.0, muS=0.5, muK=0.4, v0=6.0)),
]


def _grid() -> list[dict]:
    """Random runs across the controls' ranges, on their steps, from a fixed seed."""
    rng = random.Random(20261227)
    out = []
    for _ in range(60):
        muK = rng.randint(0, 100) * 0.01 * (rng.random() < 0.8)
        out.append(
            _p(
                m=rng.randint(5, 200) * 0.1,
                F=rng.randint(-200, 200) * 0.5 * (rng.random() < 0.8),
                push=rng.randint(0, 40) * 0.5,
                theta=float(rng.randint(0, 60) * (rng.random() < 0.6)),
                muS=min(1.0, muK + rng.randint(0, 40) * 0.01),
                muK=muK,
                v0=rng.randint(-40, 40) * 0.5 * (rng.random() < 0.6),
                duration=rng.randint(2, 40) * 0.5,
            )
        )
    return out


GRID = _grid()


def measure(p: dict) -> dict:
    """Integrates the run with DOP853; returns its end, the last state, when it comes to rest or turns back, and samples every 0.5 s."""
    th = math.radians(p["theta"])
    m = p["m"]
    along = m * G * math.sin(th)
    normal = m * G * math.cos(th)
    kinetic = p["muK"] * normal
    T = min(p["duration"], MAX_TIME)
    t = 0.0
    x, v = 0.0, p["v0"]
    stops: list[dict] = []
    turns: list[dict] = []
    samples: list[list[float]] = []
    samples_at = [round(i * 0.5, 10) for i in range(int(T / 0.5 + 1e-9) + 1)]
    last = {"a": 0.0, "push": 0.0, "friction": 0.0, "motion": 0}

    def push_at(tt: float) -> float:
        return p["F"] if tt < p["push"] else 0.0

    for _guard in range(40):
        F = push_at(t)
        boundary = p["push"] if t < p["push"] < T else T
        if v == 0.0:
            D = F - along
            if abs(D) <= p["muS"] * normal or abs(D) <= kinetic:
                # At rest, held by static friction -D, until the push changes or the run ends.
                last = {"a": 0.0, "push": F, "friction": 0.0 - D, "motion": 0}
                for s in samples_at:
                    if t <= s <= boundary and not any(abs(r[0] - s) < 1e-12 for r in samples):
                        samples.append([s, x, 0.0])
                t = boundary
                if t >= T:
                    break
                continue
            sign = 1 if D > 0 else -1
        else:
            sign = 1 if v > 0 else -1
        friction = 0.0 - sign * kinetic
        a = (F - along + friction) / m

        def f(_t, u, a=a):
            return [u[1], a]

        def ev_rest(_t, u):
            return u[1]

        ev_rest.terminal = True
        ev_rest.direction = -sign
        sol = solve_ivp(f, (t, boundary), [x, v], method="DOP853", rtol=RTOL, atol=ATOL, events=[ev_rest], dense_output=True)
        end = float(sol.t[-1])
        for s in samples_at:
            if t <= s <= end and not any(abs(r[0] - s) < 1e-12 for r in samples):
                u = sol.sol(s)
                samples.append([s, float(u[0]), float(u[1])])
        last = {"a": a, "push": F, "friction": friction, "motion": sign}
        if sol.status == 1 and len(sol.t_events[0]) and sol.t_events[0][0] > t + 1e-12:
            t = float(sol.t_events[0][0])
            x = float(sol.y_events[0][0][0])
            v = 0.0
            # Whether it stays at rest or slides back, from the forces just after.
            D = push_at(t) - along
            held = abs(D) <= p["muS"] * normal or abs(D) <= kinetic
            (stops if held else turns).append({"time": t, "x": x})
            if t >= T:
                break
            continue
        t = end
        x, v = float(sol.y[0, -1]), float(sol.y[1, -1])
        if t >= T:
            break

    return {
        "end": t,
        "final": [t, x, v, last["a"], last["push"], last["friction"]],
        "weight": m * G,
        "along": along,
        "normal": normal,
        "stops": stops,
        "turns": turns,
        "samples": sorted(samples),
    }


def symbolic() -> dict:
    t, T = sp.symbols("t T", positive=True)
    m, F, g, V, mu_s, mu_k = sp.symbols("m F g V mu_s mu_k", positive=True)
    th = sp.symbols("theta", positive=True)
    # First law: with no net force, v' = 0, so v stays at v0 and x = v0 t.
    v0 = sp.symbols("v0", real=True)
    xf = sp.Function("x")
    sol = sp.dsolve(sp.Eq(xf(t).diff(t, 2), 0), xf(t), ics={xf(0): 0, xf(t).diff(t).subs(t, 0): v0})
    inertia = sp.simplify(sol.rhs - v0 * t) == 0
    # Second law: on ice a = F/m, x = F t^2 / 2m; after a push for T, v = F T / m for good.
    sol = sp.dsolve(sp.Eq(m * xf(t).diff(t, 2), F), xf(t), ics={xf(0): 0, xf(t).diff(t).subs(t, 0): 0})
    second = sp.simplify(sol.rhs - F * t**2 / (2 * m)) == 0
    impulse = sp.simplify(sol.rhs.diff(t).subs(t, T) - F * T / m) == 0
    # Sliding to rest on a floor: decelerated by mu_k g, whatever the mass, at rest after V/(mu_k g) over V^2/(2 mu_k g).
    a_floor = -mu_k * m * g / m
    massless = sp.diff(a_floor, m) == 0
    t_stop = sp.solve(sp.Eq(V + a_floor * t, 0), t)[0]
    d_stop = V * t_stop + a_floor * t_stop**2 / 2
    stopping = sp.simplify(t_stop - V / (mu_k * g)) == 0 and sp.simplify(d_stop - V**2 / (2 * mu_k * g)) == 0
    # From rest a push must beat mu_s m g, then the block accelerates at (F - mu_k m g)/m.
    starting = sp.simplify((F - mu_k * m * g) / m - (F / m - mu_k * g)) == 0
    # On a slope: the weight's parts mg sin(theta) along and mg cos(theta) across, so N = m g cos(theta); at rest it slides
    # on its own exactly when mg sin(theta) > mu_s m g cos(theta), that is tan(theta) > mu_s; then at g(sin - mu_k cos).
    W = m * g
    parts = sp.simplify((W * sp.sin(th)) ** 2 + (W * sp.cos(th)) ** 2 - W**2) == 0
    repose = sp.simplify(W * sp.sin(th) / (mu_s * W * sp.cos(th)) - sp.tan(th) / mu_s) == 0
    down = sp.simplify((W * sp.sin(th) - mu_k * W * sp.cos(th)) / m - g * (sp.sin(th) - mu_k * sp.cos(th))) == 0
    up = sp.simplify((-W * sp.sin(th) - mu_k * W * sp.cos(th)) / m + g * (sp.sin(th) + mu_k * sp.cos(th))) == 0
    b = g * (sp.sin(th) + mu_k * sp.cos(th))
    up_distance = sp.simplify((V * (V / b) - b * (V / b) ** 2 / 2) - V**2 / (2 * b)) == 0
    return {
        "inertia": bool(inertia),
        "secondLaw": bool(second),
        "impulse": bool(impulse),
        "massCancels": bool(massless),
        "stopping": bool(stopping),
        "starting": bool(starting),
        "weightParts": bool(parts),
        "repose": bool(repose),
        "slideDown": bool(down),
        "slideUp": bool(up),
        "upDistance": bool(up_distance),
    }


def build() -> dict:
    return {
        "id": "newton-block-structure",
        "description": "A block pushed along a floor or a slope with static and kinetic friction: the laws by SymPy, and every preset and 60 random runs by DOP853 with an event for the velocity reaching zero",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": [{"preset": name, "params": p, "dop853": measure(p)} for name, p in PRESETS],
        "grid": [{"params": p, "dop853": measure(p)} for p in GRID],
    }
