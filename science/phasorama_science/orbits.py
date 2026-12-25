"""A planet around a star held fixed: references for its orbits and Kepler's three laws.

    r'' = -GM r / |r|^3,   GM = 4 pi^2 M   (astronomical units and years, M in solar masses)

Same equations as packages/sims/src/orbits/model.ts.

SymPy derives what the lessons state: the circular speed sqrt(GM/r), the energy of an ellipse -GM/(2a) (vis-viva),
Kepler's third law T^2 = 4 pi^2 a^3 / GM from the area of the ellipse and the constant areal velocity L/2, the escape
speed sqrt(2GM/r), and GM = 4 pi^2 for the Sun in these units (the Earth: a = 1 AU, T = 1 year).

mpmath, at 40 digits, gives each start's conserved quantities and orbital elements, and solves Kepler's equation
M = E - e sin E (M = e sinh H - H on a hyperbola) for where the planet is at a list of times: an exact solution,
independent of any integrator.

SciPy's DOP853 (rtol = atol = 1e-12) times each closed orbit by event detection: the first time the planet, started
on the positive x axis, crosses it again moving up.
"""

from __future__ import annotations

import math

import mpmath as mp
import numpy as np
import scipy
import sympy as sp
from scipy.integrate import solve_ivp

from .systems import orbit

RTOL = 1e-12
ATOL = 1e-12
DIGITS = 40


def gm(mass: float) -> float:
    # Same operations, in the same order, as the TypeScript model's gm: 4 * PI * PI * mass.
    return 4.0 * math.pi * math.pi * mass


def circular_speed(mass: float, r: float) -> float:
    return math.sqrt(gm(mass) / r)


def escape_speed(mass: float, r: float) -> float:
    return math.sqrt((2 * gm(mass)) / r)


def presets() -> list[dict]:
    """The laboratory's presets, built from the same expressions as packages/sims/src/orbits/index.ts."""

    def across(r: float, v: float) -> list[float]:
        return [r, 0.0, 0.0, v]

    return [
        {"preset": "planets", "mass": 1.0, "starts": [across(1, circular_speed(1, 1)), across(0.723, circular_speed(1, 0.723)), across(1.524, circular_speed(1, 1.524))]},
        {"preset": "ellipse", "mass": 1.0, "starts": [across(1, 7.5)]},
        {"preset": "areas", "mass": 1.0, "starts": [across(0.5, 11)]},
        {"preset": "comet", "mass": 1.0, "starts": [across(0.3, 15.8)]},
        {"preset": "oblique", "mass": 1.0, "starts": [[1.0, 0.0, 3.0, 6.0]]},
        {"preset": "heavy", "mass": 2.0, "starts": [across(1, circular_speed(1, 1)), across(1, circular_speed(2, 1))]},
        {"preset": "escape", "mass": 1.0, "starts": [across(1, escape_speed(1, 1)), across(1, 10.0)]},
    ]


# A grid of starts on the x axis: three star masses, three distances, speeds from 0.6 to 1.6 times circular, and an
# oblique launch at 0.9 times circular with an outward speed of 2 AU/yr.
GRID = [
    (m, [r, 0.0, u, f * circular_speed(m, r)])
    for m in (0.5, 1.0, 2.0)
    for r in (0.5, 1.0, 2.0)
    for (u, f) in ((0.0, 0.6), (0.0, 1.0), (0.0, 1.3), (0.0, 1.6), (2.0, 0.9))
]


def symbolic() -> dict:
    GM, a, e, r, v = sp.symbols("GM a e r v", positive=True)
    # Circular motion: the pull GM/r^2 supplies the centripetal acceleration v^2/r.
    vc = sp.solve(sp.Eq(v**2 / r, GM / r**2), v)[0]
    # An ellipse r(theta) = p/(1 + e cos theta) with p = L^2/GM = a(1 - e^2): its energy, worked out at perihelion.
    p = a * (1 - e**2)
    L = sp.sqrt(GM * p)
    rp = a * (1 - e)
    energy = sp.simplify((L / rp) ** 2 / 2 - GM / rp)
    # The same energy at aphelion, as a check that energy and angular momentum agree.
    ra = a * (1 + e)
    energy_aphelion = sp.simplify((L / ra) ** 2 / 2 - GM / ra)
    # Kepler's second law gives the period: the ellipse's area pi a b over the areal velocity L/2.
    b = a * sp.sqrt(1 - e**2)
    T = sp.simplify(sp.pi * a * b / (L / 2))
    # Escape: zero energy, v^2/2 = GM/r.
    ve = sp.solve(sp.Eq(v**2 / 2, GM / r), v)[0]
    # The Sun in AU and years: the Earth's orbit, a = 1, T = 1.
    gm_sun = sp.solve(sp.Eq(T.subs({a: 1}), 1), GM)[0]
    return {
        "circularSpeed": str(vc),
        "energy": str(energy),
        "energyAtAphelion": str(energy_aphelion),
        "period": str(T),
        "periodSquaredOverCube": str(sp.simplify(T**2 / a**3)),
        "escapeSpeed": str(ve),
        "escapeOverCircular": str(sp.simplify(ve / vc)),
        "gmSun": str(gm_sun),
        "gmSunValue": float(gm_sun),
    }


def elements(mass: float, start: list[float]) -> dict:
    """Energy, angular momentum and the orbit's elements at 40 digits, from the start alone."""
    with mp.workdps(DIGITS):
        k = 4 * mp.pi**2 * mp.mpf(mass)
        x, y, vx, vy = (mp.mpf(c) for c in start)
        r = mp.sqrt(x * x + y * y)
        v2 = vx * vx + vy * vy
        E = v2 / 2 - k / r
        L = x * vy - y * vx
        rv = x * vx + y * vy
        ex = ((v2 - k / r) * x - rv * vx) / k
        ey = ((v2 - k / r) * y - rv * vy) / k
        e = mp.sqrt(ex * ex + ey * ey)
        p = L * L / k
        q = p / (1 + e)
        out = {
            "mass": mass,
            "start": start,
            "energy": float(E),
            "angularMomentum": float(L),
            "eccentricity": float(e),
            "periapsisAngle": float(mp.atan2(ey, ex)) if e > mp.mpf("1e-12") else float(mp.atan2(y, x)),
            "semiLatus": float(p),
            "periapsis": float(q),
        }
        # The parabola (e = 1 to rounding) is open with no semi-major axis, whatever the sign of its tiny energy.
        if mp.fabs(e - 1) <= mp.mpf("1e-9"):
            pass
        elif E < 0:
            a = -k / (2 * E)
            out.update(semiMajor=float(a), apoapsis=float(p / (1 - e)), period=float(2 * mp.pi * mp.sqrt(a**3 / k)))
        elif E > 0:
            out.update(semiMajor=float(-k / (2 * E)), asymptoticSpeed=float(mp.sqrt(2 * E)))
        return out


def kepler_positions(mass: float, start: list[float], times: list[float]) -> list[list[float]]:
    """Where Kepler's equation puts the planet at each time, at 40 digits (ellipses and hyperbolas)."""
    with mp.workdps(DIGITS):
        k = 4 * mp.pi**2 * mp.mpf(mass)
        x, y, vx, vy = (mp.mpf(c) for c in start)
        r = mp.sqrt(x * x + y * y)
        v2 = vx * vx + vy * vy
        E = v2 / 2 - k / r
        L = x * vy - y * vx
        rv = x * vx + y * vy
        ex = ((v2 - k / r) * x - rv * vx) / k
        ey = ((v2 - k / r) * y - rv * vy) / k
        e = mp.sqrt(ex * ex + ey * ey)
        w = mp.atan2(ey, ex) if e > mp.mpf("1e-20") else mp.atan2(y, x)
        sense = 1 if L >= 0 else -1
        nu0 = sense * (mp.atan2(y, x) - w)
        out = []
        for t in times:
            t = mp.mpf(t)
            if E < 0:
                a = -k / (2 * E)
                n = mp.sqrt(k / a**3)
                E0 = 2 * mp.atan(mp.sqrt((1 - e) / (1 + e)) * mp.tan(nu0 / 2))
                M = E0 - e * mp.sin(E0) + n * t
                Ecc = mp.findroot(lambda z: z - e * mp.sin(z) - M, M)
                px = a * (mp.cos(Ecc) - e)
                py = a * mp.sqrt(1 - e * e) * mp.sin(Ecc)
            else:
                a = k / (2 * E)
                n = mp.sqrt(k / a**3)
                H0 = 2 * mp.atanh(mp.sqrt((e - 1) / (e + 1)) * mp.tan(nu0 / 2))
                M = e * mp.sinh(H0) - H0 + n * t
                H = mp.findroot(lambda z: e * mp.sinh(z) - z - M, mp.asinh(M / e))
                px = a * (e - mp.cosh(H))
                py = a * mp.sqrt(e * e - 1) * mp.sinh(H)
            py *= sense
            out.append([float(mp.cos(w) * px - mp.sin(w) * py), float(mp.sin(w) * px + mp.cos(w) * py)])
        return out


def timed_period(mass: float, start: list[float]) -> float:
    """DOP853: the first return to the positive x axis, moving up, of a closed orbit started on it."""

    def back(_t, u):
        return u[1]

    back.direction = 1
    el = elements(mass, start)
    horizon = 1.5 * el["period"]
    # Not terminal: the start itself (y = 0, rising) counts as a crossing, and is skipped here.
    sol = solve_ivp(orbit(mass), (0.0, horizon), start, method="DOP853", rtol=RTOL, atol=ATOL, events=back)
    times = [t for t in sol.t_events[0] if t > 1e-3 * el["period"]]
    if not times:
        raise RuntimeError(f"{start}: no return within {horizon}")
    return float(times[0])


# Starts whose position is tabulated by Kepler's equation, and when.
KEPLER_TIMES = [0.05, 0.1, 0.25, 0.5, 1.0, 1.5, 2.0, 3.0]


def build() -> dict:
    preset_list = presets()
    closed = []
    kepler = []
    for pr in preset_list:
        for s in pr["starts"]:
            el = elements(pr["mass"], s)
            if el["eccentricity"] < 1 - 1e-9:
                closed.append({"preset": pr["preset"], "mass": pr["mass"], "start": s, "period": timed_period(pr["mass"], s)})
            if abs(el["eccentricity"] - 1) > 1e-9:
                kepler.append({"preset": pr["preset"], "mass": pr["mass"], "start": s, "times": KEPLER_TIMES, "positions": kepler_positions(pr["mass"], s, KEPLER_TIMES)})
    return {
        "description": "A planet around a star held fixed, r'' = -GM r/|r|^3 with GM = 4 pi^2 M in AU and years: elements, Kepler's solution, periods",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "mpmath": DIGITS, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": [{"preset": pr["preset"], "mass": pr["mass"], "elements": [elements(pr["mass"], s) for s in pr["starts"]]} for pr in preset_list],
        "grid": [elements(m, s) for m, s in GRID],
        "kepler": kepler,
        "periods": closed,
    }
