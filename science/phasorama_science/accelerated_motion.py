"""Straight-line motion with constant acceleration: references for the formulas and for every laboratory preset.

    v' = a,   x' = v   (a constant while it holds)

Same model as packages/sims/src/accelerated-motion/model.ts: two movers, A and B, each from x0 at v0 with acceleration
a; A coasts at v0 for a reaction time t_r before accelerating; with `stops` on, a mover whose acceleration brings it to
rest stays at rest, with it off it turns back; a run ends at its duration or when a mover comes back to x = 0 moving
backward.

SymPy derives what the lessons state: integrating v = v0 + a t gives x = x0 + v0 t + a t^2 / 2; eliminating t gives
v^2 = v0^2 + 2 a (x - x0); the average velocity over an interval is (v0 + v) / 2; the distances covered in successive
equal intervals from rest grow as 1, 3, 5, 7, ...; a braking mover stops after v0 / |a| in v0^2 / 2|a|, and after a
reaction time t_r it needs v0 t_r more; a mover thrown against its acceleration turns back after v0 / |a| at
v0^2 / 2|a| from its start and is back after twice that time; a fall from h lasts sqrt(2 h / g) and lands at
sqrt(2 g h); a mover starting from rest at acceleration a beside one at constant speed u catches it after 2 u / a, when
it moves at 2u, and they are farthest apart at u / a, u^2 / 2a apart.

SciPy's DOP853 (rtol = atol = 1e-13) integrates x' = v, v' = a(t) stretch by stretch, independently of the formulas:
events find when A's acceleration starts, when a mover comes to rest (and stops) or turns back, when one reaches the
ground, and when the two meet or move at the same velocity. It measures every preset and a grid of 60 random runs.
"""

from __future__ import annotations

import random

import numpy as np
import scipy
import sympy as sp
from scipy.integrate import solve_ivp

RTOL = 1e-13
ATOL = 1e-13
MAX_TIME = 30.0
FRAME = 0.02


def _p(x0=0.0, v0=0.0, a=2.0, reaction=0.0, stops=True, second=False, xB=0.0, vB=24.0, aB=0.0, duration=10.0) -> dict:
    return {"x0": x0, "v0": v0, "a": a, "reaction": reaction, "stops": stops, "second": second, "xB": xB, "vB": vB, "aB": aB, "duration": duration}


# The laboratory's presets, as packages/sims/src/accelerated-motion/index.ts defines them.
PRESETS = [
    ("start", _p()),
    ("moving", _p(v0=10.0, a=1.5, duration=8.0)),
    ("brake", _p(v0=20.0, a=-5.0, duration=6.0)),
    ("reaction", _p(v0=25.0, a=-5.0, reaction=1.0, duration=8.0)),
    ("ramp", _p(v0=6.0, a=-2.0, stops=False, duration=8.0)),
    ("drop", _p(x0=45.0, v0=0.0, a=-9.81, stops=False, duration=5.0)),
    ("throw", _p(v0=15.0, a=-9.81, stops=False, duration=5.0)),
    ("chase", _p(v0=0.0, a=3.0, second=True, xB=0.0, vB=24.0, aB=0.0, duration=20.0)),
]


def _grid() -> list[dict]:
    """Random runs across the controls' ranges, on their steps, from a fixed seed."""
    rng = random.Random(20261226)
    out = []
    for _ in range(60):
        out.append(
            _p(
                x0=rng.randint(0, 200) * 0.5 * (rng.random() < 0.7),
                v0=rng.randint(-60, 60) * 0.5,
                a=rng.randint(-1000, 1000) * 0.01,
                reaction=rng.randint(0, 30) * 0.1 * (rng.random() < 0.5),
                stops=rng.random() < 0.5,
                second=rng.random() < 0.6,
                xB=rng.randint(0, 400) * 0.5 * (rng.random() < 0.6),
                vB=rng.randint(-60, 60) * 0.5,
                aB=rng.randint(-1000, 1000) * 0.01,
                duration=rng.randint(2, 60) * 0.5,
            )
        )
    return out


GRID = _grid()


def _opposes(v: float, a: float) -> bool:
    return (v > 0 and a < 0) or (v < 0 and a > 0)


def measure(p: dict) -> dict:
    """Integrates the run with DOP853 and events; returns when and why it ends, the stops, turns, meetings, equal speeds and samples."""
    two = p["second"]
    T = min(p["duration"], MAX_TIME)
    # Mode: whether A has started accelerating, and whether each mover is at rest for good.
    started = p["reaction"] == 0
    rest = [False, False]
    # A mover at rest from the start never "comes to rest": it can only start moving.
    y = np.array([p["x0"], p["v0"], p["xB"], p["vB"]], dtype=float)
    t = 0.0
    out = {"stopA": None, "turnA": None, "stopB": None, "turnB": None, "meetings": [], "equalSpeeds": []}
    samples_at = sorted({round(i * 0.5, 10) for i in range(int(T / 0.5) + 1)})
    samples: list[list[float]] = []
    end_reason = "time"

    def acc(state_started: bool, state_rest: list[bool]) -> tuple[float, float]:
        aA = 0.0 if (not state_started or state_rest[0]) else p["a"]
        aB = 0.0 if (not two or state_rest[1]) else p["aB"]
        return aA, aB

    # Before anything: a mover at the ground heading back ends the run at once.
    def heading_back(x: float, v: float, a: float) -> bool:
        return x < 0 or (x == 0 and (v < 0 or (v == 0 and a < 0)))

    while True:
        aA, aB = acc(started, rest)
        if heading_back(y[0], y[1], aA) or (two and heading_back(y[2], y[3], aB)):
            end_reason = "ground"
            break
        stop = T if started else min(T, p["reaction"])

        def f(_t, u, aA=aA, aB=aB):
            return [u[1], aA, u[3], aB]

        events = []
        kinds = []

        def ev_ground_a(_t, u):
            return u[0]

        ev_ground_a.terminal, ev_ground_a.direction = True, -1
        events.append(ev_ground_a)
        kinds.append("groundA")
        if two:

            def ev_ground_b(_t, u):
                return u[2]

            ev_ground_b.terminal, ev_ground_b.direction = True, -1
            events.append(ev_ground_b)
            kinds.append("groundB")
        if aA != 0 and _opposes(y[1], aA):

            def ev_rest_a(_t, u):
                return u[1]

            ev_rest_a.terminal = p["stops"]
            events.append(ev_rest_a)
            kinds.append("restA")
        if two and aB != 0 and _opposes(y[3], aB):

            def ev_rest_b(_t, u):
                return u[3]

            ev_rest_b.terminal = p["stops"]
            events.append(ev_rest_b)
            kinds.append("restB")
        if two:

            def ev_meet(_t, u):
                return u[0] - u[2]

            def ev_equal(_t, u):
                return u[1] - u[3]

            events += [ev_meet, ev_equal]
            kinds += ["meet", "equal"]

        sol = solve_ivp(f, (t, stop), y, method="DOP853", rtol=RTOL, atol=ATOL, events=events, dense_output=True)
        for s in samples_at:
            if t <= s <= sol.t[-1] and not any(abs(r[0] - s) < 1e-12 for r in samples):
                u = sol.sol(s)
                samples.append([s, *[float(v) for v in u]])
        hit = None
        for kind, times, states in zip(kinds, sol.t_events, sol.y_events):
            for te, ue in zip(times, states):
                if te <= t + 1e-12:
                    continue
                if kind == "meet" and not any(abs(m["time"] - te) < 1e-9 for m in out["meetings"]):
                    out["meetings"].append({"time": float(te), "x": float(ue[0])})
                elif kind == "equal" and not (abs(y[1] - y[3]) == 0 and aA == aB):
                    out["equalSpeeds"].append({"time": float(te), "gap": float(ue[2] - ue[0])})
                elif kind in ("restA", "restB"):
                    i = 0 if kind == "restA" else 1
                    key = ("stop" if p["stops"] else "turn") + ("A" if i == 0 else "B")
                    out[key] = {"time": float(te), "x": float(ue[2 * i])}
        if sol.status == 1:
            # The terminal event that fired first: a mover at rest, or one at the ground.
            firsts = [(times[0], kind) for kind, times in zip(kinds, sol.t_events) if len(times) and getattr(events[kinds.index(kind)], "terminal", False)]
            te, hit = min(firsts)
            t = float(te)
            y = sol.sol(t)
            if hit in ("groundA", "groundB"):
                y[0 if hit == "groundA" else 2] = 0.0
                end_reason = "ground"
                break
            i = 0 if hit == "restA" else 1
            y[2 * i + 1] = 0.0
            rest[i] = True
            continue
        t = float(sol.t[-1])
        y = sol.y[:, -1]
        if not started and t < T:
            started = True
            continue
        break

    aA, aB = acc(started, rest)
    final = [t, float(y[0]), float(y[1]), aA, float(y[2]) if two else 0.0, float(y[3]) if two else 0.0, aB if two else 0.0]
    out["meetings"] = sorted(out["meetings"], key=lambda m: m["time"])[:4]
    out["equalSpeeds"] = sorted(out["equalSpeeds"], key=lambda m: m["time"])[:4]
    return {
        "end": t,
        "endReason": end_reason,
        "final": final,
        "samples": [[s[0], s[1], s[2], s[3] if two else 0.0, s[4] if two else 0.0] for s in sorted(samples)],
        **out,
    }


def symbolic() -> dict:
    t, x0, v0, a, tr, h, g, u, T = sp.symbols("t x0 v0 a t_r h g u T", real=True)
    v = v0 + a * t
    x = x0 + sp.integrate(v, (t, 0, t))
    position = sp.simplify(x - (x0 + v0 * t + a * t**2 / 2)) == 0
    # v^2 = v0^2 + 2 a (x - x0), with no t in it.
    timeless = sp.simplify(v**2 - (v0**2 + 2 * a * (x - x0))) == 0
    # The average velocity over [0, t] is (v0 + v)/2.
    average = sp.simplify((x - x0) / t - (v0 + v) / 2) == 0
    # From rest, the distances in successive intervals T are a T^2 / 2 times 1, 3, 5, 7.
    xr = a * t**2 / 2
    odd = all(sp.simplify((xr.subs(t, (n + 1) * T) - xr.subs(t, n * T)) - (2 * n + 1) * a * T**2 / 2) == 0 for n in range(6))
    # Braking from v0 > 0 at -b: at rest after v0/b, v0^2/(2b) on; after a reaction time, v0 t_r more.
    b = sp.symbols("b", positive=True)
    V = sp.symbols("V", positive=True)
    xb = V * t - b * t**2 / 2
    t_stop = sp.solve(sp.Eq(V - b * t, 0), t)[0]
    braking = sp.simplify(t_stop - V / b) == 0 and sp.simplify(xb.subs(t, t_stop) - V**2 / (2 * b)) == 0
    reaction = sp.simplify((V * tr + xb.subs(t, t_stop)) - (V * tr + V**2 / (2 * b))) == 0
    quadruple = sp.simplify((2 * V) ** 2 / (2 * b) / (V**2 / (2 * b)) - 4) == 0
    # Thrown against its acceleration: it turns at V/b, V^2/(2b) from its start, and is back at 2V/b with speed V.
    back = [s for s in sp.solve(sp.Eq(xb, 0), t) if s != 0][0]
    turn = sp.simplify(back - 2 * V / b) == 0 and sp.simplify(sp.diff(xb, t).subs(t, back) + V) == 0
    # A fall from h: down after sqrt(2h/g), at sqrt(2 g h).
    hp, gp = sp.symbols("h g", positive=True)
    tf = [s for s in sp.solve(sp.Eq(hp - gp * t**2 / 2, 0), t) if s.is_positive][0]
    fall = sp.simplify(tf - sp.sqrt(2 * hp / gp)) == 0 and sp.simplify(gp * tf - sp.sqrt(2 * gp * hp)) == 0
    # The chase: from rest at a beside a mover at constant u; together at 2u/a moving at 2u, farthest at u/a, u^2/(2a) apart.
    ap, up = sp.symbols("a u", positive=True)
    gap = up * t - ap * t**2 / 2
    meet = [s for s in sp.solve(sp.Eq(gap, 0), t) if s != 0][0]
    far = sp.solve(sp.diff(gap, t), t)[0]
    chase = sp.simplify(meet - 2 * up / ap) == 0 and sp.simplify(ap * meet - 2 * up) == 0 and sp.simplify(far - up / ap) == 0 and sp.simplify(gap.subs(t, far) - up**2 / (2 * ap)) == 0
    return {
        "position": bool(position),
        "timeless": bool(timeless),
        "average": bool(average),
        "oddNumbers": bool(odd),
        "braking": bool(braking),
        "reaction": bool(reaction),
        "quadruple": bool(quadruple),
        "turnAndBack": bool(turn),
        "fall": bool(fall),
        "chase": bool(chase),
    }


def build() -> dict:
    return {
        "id": "accelerated-motion-structure",
        "description": "Straight-line motion with constant acceleration: the formulas by SymPy, and every preset and 60 random runs by DOP853 with events for the start of the acceleration, rest, turns, the ground, meetings and equal speeds",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": [{"preset": name, "params": p, "dop853": measure(p)} for name, p in PRESETS],
        "grid": [{"params": p, "dop853": measure(p)} for p in GRID],
    }
