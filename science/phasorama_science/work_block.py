"""A block pulled by a rope at an angle over a stretch of floor, with friction, a slope and a spring: references for every
laboratory preset, with the work of every force.

    m v' = F cos(phi) [x0 <= x < x0 + L] - m g sin(theta) - k x [x < 0] + f,   x' = v,
    N = m g cos(theta) - F sin(phi) [x0 <= x < x0 + L]   (never below zero)

Same model as packages/sims/src/work-block/model.ts: x is measured along the surface, up the slope, with the spring's
free end at x = 0; the rope pulls over the stretch of floor x0 <= x < x0 + L; while the block slides, the friction is
kinetic, f = -mu_k N sign(v); while it is at rest, it stays at rest as long as the rest of the forces along the surface,
D, are no more than static friction can hold (|D| <= mu_s N, and <= mu_k N), the static friction being -D; otherwise it
starts toward D.

SymPy derives what the lessons state: the work of a constant force F d cos(phi), and that a perpendicular force does
none; the work-energy theorem for a constant net force, from v^2 = v0^2 + 2 a d; the braking distance v0^2 / (2 mu_k g)
from friction's work; gravity's work -m g h on a slope, whatever the path, and zero over a round trip; the spring's work
k x0^2 / 2 as the area under k x, the speed it gives v = x0 sqrt(k / m), and the compression of a block running into it
v0 sqrt(m / k); the pull and let go, at rest after F L cos(phi) / (mu_k m g); power F v cos(phi); and the angle that
pulls a block along with the least force, tan(phi) = mu.

SciPy's DOP853 (rtol = atol = 1e-13) integrates x' = v, v' = (sum of the forces)/m and the four works W' = (force) v
stretch by stretch, independently of the formulas, with events for the velocity reaching zero and the block reaching
an edge of the rope's stretch or the spring's end. It measures every preset and a grid of 60 random runs.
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


def _p(m=2.0, F=10.0, phi=0.0, reach=5.0, theta=0.0, muS=0.0, muK=0.0, k=0.0, x0=0.0, v0=0.0, duration=3.0) -> dict:
    return {"m": m, "F": F, "phi": phi, "reach": reach, "theta": theta, "muS": muS, "muK": muK, "k": k, "x0": x0, "v0": v0, "duration": duration}


# The laboratory's presets, as packages/sims/src/work-block/index.ts defines them.
PRESETS = [
    ("pull", _p()),
    ("angle", _p(phi=60.0)),
    ("hold", _p(m=5.0, F=15.0, reach=50.0, muS=0.4, muK=0.3)),
    ("drag", _p(m=5.0, F=25.0, reach=50.0, muS=0.4, muK=0.3, duration=4.0)),
    ("tilt", _p(m=5.0, F=25.0, phi=30.0, reach=50.0, muS=0.4, muK=0.3, duration=4.0)),
    ("letgo", _p(m=5.0, F=25.0, reach=4.0, muS=0.4, muK=0.3, duration=5.0)),
    ("brake", _p(F=0.0, reach=0.0, muS=0.5, muK=0.4, v0=4.0)),
    ("updown", _p(m=1.0, F=0.0, reach=0.0, theta=30.0, muS=0.2, muK=0.1, v0=5.0, duration=2.5)),
    ("launch", _p(m=0.5, F=0.0, reach=0.0, k=200.0, x0=-0.1, duration=2.0)),
    ("catch", _p(F=0.0, reach=0.0, k=200.0, x0=1.0, v0=-3.0, duration=2.0)),
    ("bounce", _p(m=1.0, F=0.0, reach=0.0, theta=30.0, k=100.0, x0=2.0, duration=4.0)),
]


def _grid() -> list[dict]:
    """Random runs across the controls' ranges, on their steps, from a fixed seed."""
    rng = random.Random(20261228)
    out = []
    for _ in range(60):
        muK = rng.randint(0, 100) * 0.01 * (rng.random() < 0.8)
        out.append(
            _p(
                m=rng.randint(5, 100) * 0.1,
                F=rng.randint(0, 100) * 0.5 * (rng.random() < 0.8),
                phi=float(rng.randint(-60, 60) * (rng.random() < 0.6)),
                reach=rng.randint(0, 100) * 0.5,
                theta=float(rng.randint(0, 45) * (rng.random() < 0.6)),
                muS=min(1.0, muK + rng.randint(0, 40) * 0.01),
                muK=muK,
                k=rng.randint(0, 50) * 10.0 * (rng.random() < 0.5),
                x0=rng.randint(-10, 100) * 0.05,
                v0=rng.randint(-20, 20) * 0.5 * (rng.random() < 0.6),
                duration=rng.randint(2, 40) * 0.5,
            )
        )
    return out


GRID = _grid()


def measure(p: dict) -> dict:
    """Integrates the run with DOP853; returns its end, the last state with the works, the events, and samples every 0.5 s."""
    th = math.radians(p["theta"])
    ph = math.radians(p["phi"])
    m, k = p["m"], p["k"]
    along = m * G * math.sin(th)
    across = m * G * math.cos(th)
    pull_along = p["F"] * math.cos(ph)
    lift = p["F"] * math.sin(ph)
    has_pull = p["F"] > 0 and p["reach"] > 0
    lo, hi = p["x0"], p["x0"] + p["reach"]
    edges = ([0.0] if k > 0 else []) + ([lo, hi] if has_pull else [])
    T = min(p["duration"], MAX_TIME)

    def region(x: float, s: int) -> tuple[bool, bool]:
        if s == 0:
            pulled = has_pull and lo <= x < hi
        else:
            pulled = has_pull and (x > lo or (x == lo and s > 0)) and (x < hi or (x == hi and s < 0))
        spring = k > 0 and (x < 0 or (x == 0 and s < 0))
        return pulled, spring

    def normal(pulled: bool) -> float:
        return max(0.0, across - (lift if pulled else 0.0))

    def spring_force(x: float) -> float:
        return -k * x if (k > 0 and x < 0) else 0.0

    t = 0.0
    u = [p["x0"], p["v0"], 0.0, 0.0, 0.0, 0.0]
    stops: list[dict] = []
    turns: list[dict] = []
    releases: list[dict] = []
    contacts: list[dict] = []
    samples: list[list[float]] = []
    samples_at = [round(i * 0.5, 10) for i in range(int(T / 0.5 + 1e-9) + 1)]
    low = p["x0"]
    last: dict = {}
    prev: dict | None = None

    def held(x: float) -> tuple[bool, float, bool, bool]:
        pulled, spring = region(x, 0)
        N = normal(pulled)
        D = (pull_along if pulled else 0.0) - along + spring_force(x)
        return not (abs(D) > p["muS"] * N and abs(D) > p["muK"] * N), D, pulled, spring

    for _guard in range(4000):
        x, v = u[0], u[1]
        if v == 0.0:
            hold, D, pulled, spring = held(x)
            sign = 1 if D > 0 else -1
            if not hold:
                pulled, spring = region(x, sign)
                N = normal(pulled)
                fr = 0.0 - sign * p["muK"] * N
                a0 = ((pull_along if pulled else 0.0) - along + fr + (-k * x if spring else 0.0)) / m
                hold = sign * a0 <= 0
            if hold:
                pulled, spring = region(x, 0)
                for s in samples_at:
                    if t <= s <= T and not any(abs(r[0] - s) < 1e-12 for r in samples):
                        samples.append([s, *u])
                last = {"a": 0.0, "pull": pull_along if pulled else 0.0, "normal": normal(pulled), "friction": 0.0 - D, "spring": spring_force(x) if spring else 0.0}
                cur = {"motion": 0, "pulled": pulled, "spring": spring, "x": x, "t": t}
                if prev is not None and prev["motion"] != 0:
                    stops.append({"time": t, "x": x})
                prev = cur
                t = T
                break
        else:
            sign = 1 if v > 0 else -1
        pulled, spring = region(x, sign)
        N = normal(pulled)
        fr = 0.0 - sign * p["muK"] * N
        P = pull_along if pulled else 0.0
        cur = {"motion": sign, "pulled": pulled, "spring": spring, "x": x, "t": t}
        if prev is not None:
            if prev["pulled"] and not pulled and x == hi and sign == 1:
                releases.append({"time": t, "v": v})
            if prev["spring"] != spring:
                contacts.append({"time": t, "v": v, "enter": spring})
            if v == 0.0 and prev["motion"] != 0 and sign == -prev["motion"]:
                turns.append({"time": t, "x": x})
        prev = cur

        def f(_t, y, P=P, fr=fr, spring=spring):
            S = -k * y[0] if spring else 0.0
            return [y[1], (P - along + fr + S) / m, P * y[1], -along * y[1], fr * y[1], S * y[1]]

        def ev_rest(_t, y):
            return y[1]

        ev_rest.terminal = True
        ev_rest.direction = -sign
        events = [ev_rest]
        ahead = [B for B in edges if sign * (B - x) > 0]
        for B in ahead:

            def ev(_t, y, B=B):
                return y[0] - B

            ev.terminal = True
            ev.direction = sign
            events.append(ev)
        sol = solve_ivp(f, (t, T), u, method="DOP853", rtol=RTOL, atol=ATOL, events=events, dense_output=True)
        end = float(sol.t[-1])
        for s in samples_at:
            if t <= s <= end and not any(abs(r[0] - s) < 1e-12 for r in samples):
                samples.append([s, *[float(c) for c in sol.sol(s)]])
        y = [float(c) for c in sol.y[:, -1]]
        S = -k * y[0] if spring else 0.0
        last = {"a": (P - along + fr + S) / m, "pull": P, "normal": N, "friction": fr, "spring": S}
        fired = [i for i, te in enumerate(sol.t_events) if len(te) and te[0] > t + 1e-12]
        if sol.status == 1 and fired:
            i = min(fired, key=lambda j: sol.t_events[j][0])
            t = float(sol.t_events[i][0])
            y = [float(c) for c in sol.y_events[i][0]]
            if i == 0:
                y[1] = 0.0
            else:
                y[0] = ahead[i - 1]
            u = y
            low = min(low, u[0])
            if t >= T:
                break
            continue
        t = end
        u = y
        low = min(low, u[0])
        if t >= T:
            break

    x, v = u[0], u[1]
    low = min(low, x)
    final = [t, x, v, last["a"], last["pull"], last["normal"], last["friction"], last["spring"], u[2], u[3], u[4], u[5], 0.5 * m * v * v]
    return {
        "end": t,
        "final": final,
        "weight": m * G,
        "along": along,
        "across": across,
        "stops": stops,
        "turns": turns,
        "releases": releases,
        "contacts": contacts,
        "compression": max(0.0, -low) if k > 0 else 0.0,
        "samples": sorted(samples),
    }


def symbolic() -> dict:
    F, d, m, g, k, V, L, h, mu, X = sp.symbols("F d m g k V L h mu X", positive=True)
    phi, th = sp.symbols("phi theta", real=True)
    x, s = sp.symbols("x s", real=True)
    # A constant force at phi to the displacement: only its part along it, F cos(phi), works; at 90 degrees it does none.
    W = F * sp.cos(phi) * d
    along_only = sp.simplify(W - (F * sp.cos(phi)) * d) == 0 and W.subs(phi, sp.pi / 2) == 0 and W.subs(phi, sp.pi) == -F * d
    # The work-energy theorem for a constant net force: v^2 = v0^2 + 2 a d with a = F/m, so F d = m v^2 / 2 - m v0^2 / 2.
    v0 = sp.symbols("v0", real=True)
    v2 = v0**2 + 2 * (F / m) * d
    theorem = sp.simplify(F * d - (m * v2 / 2 - m * v0**2 / 2)) == 0
    # Braking on a floor: friction's work -mu m g d takes the m V^2 / 2, so d = V^2 / (2 mu g), whatever the mass.
    dstop = sp.solve(sp.Eq(-mu * m * g * d, -m * V**2 / 2), d)[0]
    braking = sp.simplify(dstop - V**2 / (2 * mu * g)) == 0 and sp.diff(dstop, m) == 0
    # Gravity on a slope: -m g sin(theta) times the distance up it is -m g h with h = d sin(theta); a round trip, zero.
    Wg = -m * g * sp.sin(th) * d
    gravity = sp.simplify(Wg.subs(d, h / sp.sin(th)) + m * g * h) == 0 and sp.simplify(Wg + (-m * g * sp.sin(th) * (-d))) == 0
    # The spring: the force k x to hold it stretched x, its work the area under it, k X^2 / 2; the speed it gives and the
    # compression of a block that runs into it.
    area = sp.integrate(k * x, (x, 0, X))
    spring = sp.simplify(area - k * X**2 / 2) == 0
    vlaunch = sp.solve(sp.Eq(k * X**2 / 2, m * V**2 / 2), V)[0]
    launch = sp.simplify(vlaunch - X * sp.sqrt(k / m)) == 0
    cmax = sp.solve(sp.Eq(m * V**2 / 2, k * X**2 / 2), X)[0]
    compression = sp.simplify(cmax - V * sp.sqrt(m / k)) == 0
    # Pulled along a floor over L and let go: from rest to rest, the rope's F L equals friction's mu m g D over the whole
    # slide, so D = F L / (mu m g).
    D = sp.solve(sp.Eq(F * L - mu * m * g * s, 0), s)[0]
    letgo = sp.simplify(D - F * L / (mu * m * g)) == 0
    # Power: the rate of the rope's work, F cos(phi) dx/dt = F v cos(phi).
    t = sp.symbols("t", positive=True)
    xt = sp.Function("x")(t)
    power = sp.simplify(sp.diff(F * sp.cos(phi) * xt, t) - F * sp.cos(phi) * sp.diff(xt, t)) == 0
    # The least force that drags a block along at a steady speed: F cos(phi) = mu (m g - F sin(phi)), least where tan(phi) = mu.
    Fphi = mu * m * g / (sp.cos(phi) + mu * sp.sin(phi))
    dF = sp.diff(Fphi, phi)
    least = sp.simplify(dF.subs(phi, sp.atan(mu))) == 0 and sp.simplify(sp.diff(dF, phi).subs(phi, sp.atan(mu))).is_positive
    return {
        "alongOnly": bool(along_only),
        "theorem": bool(theorem),
        "braking": bool(braking),
        "gravity": bool(gravity),
        "springArea": bool(spring),
        "launch": bool(launch),
        "compression": bool(compression),
        "letGo": bool(letgo),
        "power": bool(power),
        "leastForce": bool(least),
    }


def build() -> dict:
    return {
        "id": "work-block-structure",
        "description": "A block pulled by a rope at an angle over a stretch of floor, with friction, a slope and a spring: the work laws by SymPy, and every preset and 60 random runs by DOP853 with the four works integrated beside the motion",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": [{"preset": name, "params": p, "dop853": measure(p)} for name, p in PRESETS],
        "grid": [{"params": p, "dop853": measure(p)} for p in GRID],
    }
