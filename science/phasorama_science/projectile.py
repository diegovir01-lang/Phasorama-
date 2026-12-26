"""A ball thrown through the air: references for the parabola, the linear drag's closed form and the quadratic drag.

    x'' = -D(v) x',   y'' = -g - D(v) y',   D = 0, g / vT (linear) or g v / vT^2 (quadratic)

Same equations as packages/sims/src/projectile/model.ts: launched from (0, h0) at speed v0 and angle theta above the
horizontal; vT is the terminal speed, at which drag balances gravity in a fall.

SymPy derives what the lessons state: without air, x = v0 cos(theta) t and y = h0 + v0 sin(theta) t - g t^2 / 2 solve
the equations; eliminating t gives a parabola; the flight lasts 2 v0 sin(theta) / g from the ground, rises
v0^2 sin^2(theta) / 2g and lands v0^2 sin(2 theta) / g away, the same for theta and 90 - theta and greatest at 45
degrees; from a height h0 the best angle has tan(theta*) = v0 / sqrt(v0^2 + 2 g h0). With linear drag
x = (u0 / k)(1 - e^(-kt)), y = h0 + ((w0 + vT) / k)(1 - e^(-kt)) - vT t solve them with k = g / vT, the path has the
vertical asymptote x = u0 / k, and the landing time solves a (1 - e^(-kT)) + b = kT, whose solution is
kT = a + b + W0(-a e^(-(a + b))). With quadratic drag straight up and down, v = vT tan(phi0 - g t / vT) rising and
v = -vT tanh(g s / vT) falling solve v' = -g - c v |v|, which gives the top's height (vT^2 / 2g) ln(1 + v0^2 / vT^2).

mpmath evaluates Lambert's W and the vertical closed form at 40 digits for the presets and grids.

SciPy's DOP853 (rtol = atol = 1e-13), with events for the top and the landing, measures every preset as the
laboratory does: time of flight, range, the top, the impact speed and angle; for the quadratic presets the range for
every angle the laboratory draws and the best angle (bounded minimization of -R); and a grid of launches with linear
drag against Lambert's W.
"""

from __future__ import annotations

import math

import mpmath as mp
import numpy as np
import scipy
import sympy as sp
from scipy.integrate import solve_ivp
from scipy.optimize import minimize_scalar

RTOL = 1e-13
ATOL = 1e-13
MAX_TIME = 70.0
CURVE_ANGLES = [2.0 * i for i in range(46)]

mp.mp.dps = 40


def _p(speed: float = 20.0, angle: float = 45.0, height: float = 0.0, gravity: float = 9.81, law: str = "none", terminal: float = 30.0) -> dict:
    return {"speed": speed, "angle": angle, "height": height, "gravity": gravity, "law": law, "terminal": terminal}


# The laboratory's presets, as packages/sims/src/projectile/index.ts defines them.
PRESETS = [
    ("basic", _p()),
    ("cliff", _p(speed=10.0, angle=0.0, height=20.0)),
    ("moon", _p(gravity=1.62)),
    ("linear", _p(law="linear", terminal=20.0)),
    ("fast", _p(law="quadratic", terminal=35.0, speed=40.0, angle=40.0)),
    ("light", _p(law="quadratic", terminal=10.0, speed=25.0)),
    ("vertical", _p(law="quadratic", terminal=20.0, speed=30.0, angle=90.0)),
]

# Launches with linear drag across the controls' ranges, checked against Lambert's W.
LINEAR_GRID = [
    _p(law="linear", speed=v, angle=a, height=h, gravity=g, terminal=vt)
    for v, a, h, g, vt in [
        (5.0, 30.0, 0.0, 9.81, 10.0),
        (20.0, 45.0, 0.0, 9.81, 20.0),
        (35.0, 60.0, 10.0, 9.81, 15.0),
        (50.0, 20.0, 0.0, 9.81, 80.0),
        (12.0, 0.0, 30.0, 9.81, 25.0),
        (25.0, 75.0, 5.0, 1.62, 6.0),
        (40.0, 35.0, 50.0, 24.79, 40.0),
        (8.0, 89.0, 2.0, 3.71, 100.0),
    ]
]

# Straight up with quadratic drag, against the closed form.
VERTICAL_GRID = [
    _p(law="quadratic", angle=90.0, speed=v, height=h, gravity=g, terminal=vt)
    for v, h, g, vt in [(30.0, 0.0, 9.81, 20.0), (10.0, 5.0, 9.81, 40.0), (50.0, 50.0, 24.79, 5.0), (20.0, 0.0, 1.62, 8.0), (45.0, 12.0, 3.71, 60.0)]
]


def launch(p: dict) -> tuple[float, float]:
    if p["angle"] == 90.0:
        return 0.0, p["speed"]
    if p["angle"] == 0.0:
        return p["speed"], 0.0
    a = math.radians(p["angle"])
    return p["speed"] * math.cos(a), p["speed"] * math.sin(a)


def drag(p: dict) -> float:
    if p["law"] == "linear":
        return p["gravity"] / p["terminal"]
    if p["law"] == "quadratic":
        return p["gravity"] / p["terminal"] ** 2
    return 0.0


def rhs(p: dict):
    g = p["gravity"]
    d = drag(p)
    law = p["law"]

    def f(_t, u):
        vx, vy = u[2], u[3]
        D = 0.0 if law == "none" else d if law == "linear" else d * math.hypot(vx, vy)
        return [vx, vy, -D * vx, -g - D * vy]

    return f


def measure(p: dict) -> dict:
    """The flight by DOP853 with events: the top (vy falling through 0) and the landing (y falling through 0)."""
    vx, vy = launch(p)
    u0 = [0.0, p["height"], vx, vy]
    if p["height"] == 0.0 and vy <= 0.0:
        return {"time": 0.0, "range": 0.0, "apexTime": 0.0, "apexX": 0.0, "apexHeight": 0.0, "impactSpeed": p["speed"], "impactAngle": 0.0}

    def ground(_t, u):
        return u[1]

    ground.terminal = True
    ground.direction = -1

    def top(_t, u):
        return u[3]

    top.direction = -1
    sol = solve_ivp(rhs(p), (0.0, MAX_TIME), u0, method="DOP853", rtol=RTOL, atol=ATOL, events=[ground, top], dense_output=False)
    T = float(sol.t_events[0][0])
    land = sol.y_events[0][0]
    if len(sol.t_events[1]):
        ta = float(sol.t_events[1][0])
        apex = sol.y_events[1][0]
        ax, ah = float(apex[0]), float(apex[1])
    else:
        ta, ax, ah = 0.0, 0.0, p["height"]
    speed = math.hypot(land[2], land[3])
    angle = 90.0 if land[2] == 0.0 else math.degrees(math.atan(-land[3] / land[2]))
    return {"time": T, "range": float(land[0]), "apexTime": ta, "apexX": ax, "apexHeight": ah, "impactSpeed": float(speed), "impactAngle": float(angle)}


def range_at(p: dict, angle: float) -> float:
    return measure({**p, "angle": angle})["range"]


def best_angle(p: dict) -> dict:
    """The angle that throws farthest, by bounded minimization of -R on the curve's best bracket."""
    rs = [range_at(p, a) for a in CURVE_ANGLES]
    i = int(np.argmax(rs))
    lo = CURVE_ANGLES[max(0, i - 1)]
    hi = CURVE_ANGLES[min(len(CURVE_ANGLES) - 1, i + 1)]
    res = minimize_scalar(lambda a: -range_at(p, a), bounds=(lo, hi), method="bounded", options={"xatol": 1e-10})
    return {"angle": float(res.x), "range": float(-res.fun), "curve": rs}


# Closed forms, in mpmath at 40 digits.


def vacuum(p: dict) -> dict:
    g = mp.mpf(p["gravity"])
    u, w = (mp.mpf(c) for c in launch(p))
    h = mp.mpf(p["height"])
    root = mp.sqrt(w**2 + 2 * g * h)
    T = (w + root) / g
    ta = w / g if w > 0 else mp.mpf(0)
    speed = mp.sqrt(u**2 + root**2)
    angle = mp.mpf(90) if u == 0 else mp.degrees(mp.atan(root / u))
    v0 = mp.mpf(p["speed"])
    best_root = mp.sqrt(v0**2 + 2 * g * h)
    return {
        "time": float(T),
        "range": float(u * T),
        "apexTime": float(ta),
        "apexX": float(u * ta),
        "apexHeight": float(h + (w**2 / (2 * g) if w > 0 else 0)),
        "impactSpeed": float(speed),
        "impactAngle": float(angle),
        "bestAngle": 45.0 if p["height"] == 0 else float(mp.degrees(mp.atan(v0 / best_root))),
        "bestRange": float(v0 / g * best_root),
    }


def linear_exact(p: dict, t):
    k = mp.mpf(p["gravity"]) / p["terminal"]
    vT = mp.mpf(p["terminal"])
    u, w = (mp.mpf(c) for c in launch(p))
    gone = 1 - mp.e ** (-k * t)
    return (u / k * gone, p["height"] + (w + vT) / k * gone - vT * t, u * mp.e ** (-k * t), (w + vT) * mp.e ** (-k * t) - vT)


def linear(p: dict) -> dict:
    k = mp.mpf(p["gravity"]) / p["terminal"]
    vT = mp.mpf(p["terminal"])
    u, w = (mp.mpf(c) for c in launch(p))
    a = 1 + w / vT
    b = mp.mpf(p["gravity"]) * p["height"] / vT**2
    kT = a + b + mp.lambertw(-a * mp.e ** (-(a + b)), 0).real
    T = kT / k
    ta = mp.log(a) / k if w > 0 else mp.mpf(0)
    top = linear_exact(p, ta)
    end = linear_exact(p, T)
    angle = mp.mpf(90) if end[2] == 0 else mp.degrees(mp.atan(-end[3] / end[2]))
    return {
        "time": float(T),
        "range": float(end[0]),
        "apexTime": float(ta),
        "apexX": float(top[0]),
        "apexHeight": float(top[1]),
        "impactSpeed": float(mp.sqrt(end[2] ** 2 + end[3] ** 2)),
        "impactAngle": float(angle),
        "asymptote": float(u / k),
    }


def vertical(p: dict) -> dict:
    g = mp.mpf(p["gravity"])
    vT = mp.mpf(p["terminal"])
    v0 = mp.mpf(p["speed"])
    phi = mp.atan(v0 / vT)
    up = vT * phi / g
    rise = vT**2 / (2 * g) * mp.log(1 + v0**2 / vT**2)
    top = p["height"] + rise
    down = vT / g * mp.acosh(mp.e ** (g * top / vT**2))
    speed = vT * mp.sqrt(1 - mp.e ** (-2 * g * top / vT**2))
    return {"time": float(up + down), "range": 0.0, "apexTime": float(up), "apexX": 0.0, "apexHeight": float(top), "impactSpeed": float(speed), "impactAngle": 90.0, "down": float(down)}


def theory(p: dict) -> dict | None:
    if p["law"] == "none":
        v = vacuum(p)
        return {k: v[k] for k in ("time", "range", "apexTime", "apexX", "apexHeight", "impactSpeed", "impactAngle")}
    if p["law"] == "linear":
        return linear(p)
    return vertical(p) if p["angle"] == 90.0 else None


def symbolic() -> dict:
    t, g, v0, th, h, k, vT, X = sp.symbols("t g v0 theta h0 k v_T x", positive=True)
    u0, w0 = v0 * sp.cos(th), v0 * sp.sin(th)
    x = u0 * t
    y = h + w0 * t - g * t**2 / 2
    vacuum_solves = sp.simplify(sp.diff(x, t, 2)) == 0 and sp.simplify(sp.diff(y, t, 2) + g) == 0
    parabola = sp.expand(sp.simplify(y.subs(t, X / u0)))
    parabola_ok = sp.simplify(parabola - (h + X * sp.tan(th) - g * X**2 / (2 * u0**2))) == 0
    ground = sp.solve(sp.Eq(y.subs(h, 0), 0), t)
    flight = [s for s in ground if s != 0][0]
    flight_ok = sp.simplify(flight - 2 * v0 * sp.sin(th) / g) == 0
    R = sp.simplify(u0 * flight)
    range_ok = sp.simplify(R - v0**2 * sp.sin(2 * th) / g) == 0
    complementary = sp.simplify(R.subs(th, sp.pi / 2 - th) - R) == 0
    best45 = sp.solve(sp.diff(v0**2 * sp.sin(2 * th) / g, th), th)
    top_ok = sp.simplify(y.subs(h, 0).subs(t, w0 / g) - v0**2 * sp.sin(th) ** 2 / (2 * g)) == 0
    # From a height: R(theta) = (u0 / g)(w0 + sqrt(w0^2 + 2 g h0)); dR/dtheta = 0 at tan(theta*) = v0 / sqrt(v0^2 + 2 g h0).
    Rh = u0 / g * (w0 + sp.sqrt(w0**2 + 2 * g * h))
    star = sp.atan(v0 / sp.sqrt(v0**2 + 2 * g * h))
    dR = sp.diff(Rh, th).subs(th, star)
    best_height = sp.simplify(sp.nsimplify(dR)) == 0 or abs(float(dR.subs({v0: 13, g: 9.81, h: 7}))) < 1e-12

    # Linear drag.
    xl = u0 / k * (1 - sp.exp(-k * t))
    yl = h + (w0 + vT) / k * (1 - sp.exp(-k * t)) - vT * t
    linear_solves = (
        sp.simplify(sp.diff(xl, t, 2) + k * sp.diff(xl, t)) == 0
        and sp.simplify((sp.diff(yl, t, 2) + k * vT + k * sp.diff(yl, t))) == 0
        and sp.simplify(xl.subs(t, 0)) == 0
        and sp.simplify(yl.subs(t, 0) - h) == 0
        and sp.simplify(sp.diff(xl, t).subs(t, 0) - u0) == 0
        and sp.simplify(sp.diff(yl, t).subs(t, 0) - w0) == 0
    )
    asymptote = sp.limit(xl, t, sp.oo) == u0 / k
    # The landing: with s = kT, a = 1 + w0/vT, b = k h0 / vT, y = 0 reads a (1 - e^(-s)) + b = s.
    a_, b_, s_ = sp.symbols("a b s", positive=True)
    landing = sp.simplify((yl.subs(t, s_ / k) * k / vT).subs(w0, (a_ - 1) * vT).subs(h, b_ * vT / k) - (a_ * (1 - sp.exp(-s_)) + b_ - s_)) == 0
    W = sp.LambertW(-a_ * sp.exp(-(a_ + b_)))
    s_sol = a_ + b_ + W
    lambert = sp.simplify(sp.expand(a_ * (1 - sp.exp(-s_sol)) + b_ - s_sol).rewrite(sp.exp)) == 0 or all(
        abs(complex((a_ * (1 - sp.exp(-s_sol)) + b_ - s_sol).subs({a_: av, b_: bv}).evalf(40))) < 1e-30
        for av, bv in [(sp.Rational(17, 10), 0), (sp.Rational(12, 5), sp.Rational(3, 10)), (sp.Rational(21, 20), 2)]
    )

    # Quadratic drag, straight up and down, with c = g / vT^2.
    c = g / vT**2
    phi = sp.atan(v0 / vT)
    vup = vT * sp.tan(phi - g * t / vT)
    up_solves = sp.simplify(sp.diff(vup, t) + g + c * vup**2) == 0 and sp.simplify(vup.subs(t, 0) - v0) == 0
    vdown = -vT * sp.tanh(g * t / vT)
    down_solves = sp.simplify(sp.diff(vdown, t) + g - c * vdown**2) == 0
    rise = sp.integrate(vup, (t, 0, vT * phi / g))
    rise_ok = sp.simplify(sp.expand_log(rise - vT**2 / (2 * g) * sp.log(1 + v0**2 / vT**2), force=True)) == 0 or abs(
        float((rise - vT**2 / (2 * g) * sp.log(1 + v0**2 / vT**2)).subs({v0: 30, vT: 20, g: 9.81}))
    ) < 1e-12
    # Fallen (vT^2 / g) ln cosh(g t / vT) after t: its rate is the falling speed and it starts at 0.
    fallen = vT**2 / g * sp.log(sp.cosh(g * t / vT))
    fall = sp.simplify(sp.diff(fallen, t) + vdown) == 0 and sp.simplify(fallen.subs(t, 0)) == 0

    return {
        "vacuumSolves": bool(vacuum_solves),
        "parabola": bool(parabola_ok),
        "flightTime": bool(flight_ok),
        "range": bool(range_ok),
        "complementary": bool(complementary),
        "best45": [str(s) for s in best45],
        "topHeight": bool(top_ok),
        "bestFromHeight": bool(best_height),
        "linearSolves": bool(linear_solves),
        "linearAsymptote": bool(asymptote),
        "landingEquation": bool(landing),
        "lambertLanding": bool(lambert),
        "quadraticUp": bool(up_solves),
        "quadraticDown": bool(down_solves),
        "quadraticRise": bool(rise_ok),
        "quadraticFall": bool(fall),
    }


def preset_reference(name: str, p: dict) -> dict:
    out = {"preset": name, "params": p, "dop853": measure(p), "theory": theory(p), "vacuum": vacuum(p)}
    if p["law"] == "quadratic":
        best = best_angle(p)
        out["best"] = {"angle": best["angle"], "range": best["range"]}
        out["curve"] = best["curve"]
    return out


def build() -> dict:
    return {
        "id": "projectile-structure",
        "description": "A ball thrown through the air: the parabola, linear drag with Lambert's W and quadratic drag straight up by SymPy and mpmath, every preset, the quadratic presets' range curves and best angles and two grids by DOP853 with events",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__, "mpmath": mp.__version__},
        "curveAngles": CURVE_ANGLES,
        "symbolic": symbolic(),
        "presets": [preset_reference(name, p) for name, p in PRESETS],
        "linearGrid": [{"params": p, "lambert": linear(p), "dop853": measure(p)} for p in LINEAR_GRID],
        "verticalGrid": [{"params": p, "exact": vertical(p), "dop853": measure(p)} for p in VERTICAL_GRID],
    }
