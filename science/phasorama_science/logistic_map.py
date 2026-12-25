"""The logistic map for packages/sims/src/logistic-map.

    x_{n+1} = f(x_n) = r x_n (1 - x_n),   0 <= r <= 4,   0 <= x_n <= 1

What the unit's lessons derive, computed independently of the TypeScript code:

- The fixed points 0 and 1 - 1/r, with multipliers f'(0) = r and f'(1 - 1/r) = 2 - r (SymPy).
- The period-2 orbit for r > 3: the roots of r^2 x^2 - r (r + 1) x + (r + 1) = 0, what is left of f(f(x)) = x
  once the fixed points are divided out, with multiplier f'(p) f'(q) = 4 + 2r - r^2 (SymPy). It is stable while
  |4 + 2r - r^2| < 1, up to r = 1 + sqrt(6).
- The period doublings r_1 < r_2 < ... < r_8: where the orbit of period 2^(k-1) has multiplier -1. Each is found
  by Newton's method on the pair of equations f^p(x) = x and (f^p)'(x) = -1 in x and r, in 50-digit mpmath
  arithmetic, with the derivatives carried along the orbit. The ratios of successive gaps approach Feigenbaum's
  delta = 4.6692..., and Aitken's extrapolation of r_6, r_7, r_8 gives the accumulation point r_inf = 3.56994...
- The onset of the period-3 window, r = 1 + sqrt(8), where f^3 touches the diagonal: f^3(x) = x and
  (f^3)'(x) = 1, solved the same way.
- Lyapunov exponents. On a periodic orbit the exponent is exact, (1/p) ln |(f^p)'|, from the orbit refined in
  mpmath; at r = 4 it is ln 2 (the map is conjugate to the doubling map). In the chaotic band, r = 3.7 and
  r = 3.9, there is no closed form: the reference is the average of ln |f'(x_n)| over 2 million iterations in
  Python floats, a different implementation from the shipped one, good to about 1e-3.
- The first iterates of three orbits in mpmath, and when two starts 10^-9 apart first differ by 0.1.
"""

from __future__ import annotations

import math

import mpmath as mp
import sympy as sp

DPS = 50
DOUBLINGS = 8
FEIGENBAUM = 4.669201609102990671853203820466
"""Feigenbaum's delta, from the literature (Briggs, 1991); the tests compare the measured ratios with it."""
ACCUMULATION = 3.569945671870944901842005151386
"""The accumulation point of the period doublings, from the literature; Aitken's estimate must agree."""
ORBITS = ((2.8, 0.2, 40), (3.2, 0.2, 40), (3.7, 0.2, 30))
SEPARATIONS = ((4.0, 0.2, -9), (3.7, 0.2, -9), (3.7, 0.2, -12))
CYCLE2_R = (3.2, 3.4)
PERIODIC = (0.8, 1.8, 2.8, 3.2, 3.5, 3.55, 3.835)
CHAOTIC = (3.7, 3.9)
CHAOS_ITERATIONS = 2_000_000


def _derivatives(r: mp.mpf, x: mp.mpf, p: int) -> tuple[mp.mpf, mp.mpf, mp.mpf, mp.mpf, mp.mpf]:
    """f^p(x) and, along the orbit, its derivatives d/dx, d/dr, d2/dx2 and d2/dxdr."""
    a, b, c, d = mp.mpf(1), mp.mpf(0), mp.mpf(0), mp.mpf(0)
    for _ in range(p):
        fx, fr, fxx, fxr = r * (1 - 2 * x), x * (1 - x), -2 * r, 1 - 2 * x
        a, b, c, d = fx * a, fx * b + fr, fxx * a * a + fx * c, (fxx * b + fxr) * a + fx * d
        x = r * x * (1 - x)
    return x, a, b, c, d


def _solve(p: int, x: mp.mpf, r: mp.mpf, multiplier: int) -> tuple[mp.mpf, mp.mpf]:
    """Newton's method on f^p(x) = x, (f^p)'(x) = multiplier, in x and r."""
    for _ in range(100):
        xp, a, b, c, d = _derivatives(r, x, p)
        step = mp.lu_solve(mp.matrix([[a - 1, b], [c, d]]), mp.matrix([x - xp, multiplier - a]))
        x += step[0]
        r += step[1]
        if abs(step[0]) + abs(step[1]) < mp.mpf(10) ** (5 - DPS):
            return x, r
    raise RuntimeError(f"no convergence for period {p}")


def _settle(r: mp.mpf, n: int = 20000) -> mp.mpf:
    x = mp.mpf("0.5")
    for _ in range(n):
        x = r * x * (1 - x)
    return x


def doublings() -> list[mp.mpf]:
    """r_1 ... r_8: the orbit of period 2^(k-1) has multiplier -1 at r_k."""
    rs: list[mp.mpf] = []
    for k in range(1, DOUBLINGS + 1):
        if k == 1:
            guess, below = mp.mpf(3), mp.mpf("2.95")
        elif k == 2:
            guess, below = mp.mpf("3.45"), mp.mpf("3.2")
        else:
            guess = rs[-1] + (rs[-1] - rs[-2]) / mp.mpf("4.669")
            below = (rs[-1] + guess) / 2
        # A point of the stable orbit just below the doubling, then Newton from there.
        _, r = _solve(2 ** (k - 1), _settle(below), guess, -1)
        rs.append(r)
    return rs


def onset3() -> mp.mpf:
    """Where the period-3 window opens: f^3 touches the diagonal, (f^3)' = 1."""
    return _solve(3, mp.mpf("0.16"), mp.mpf("3.83"), 1)[1]


def cycle(r: mp.mpf, p: int) -> list[mp.mpf]:
    """The stable orbit of period p at r, refined by Newton's method on f^p(x) = x."""
    x = _settle(r)
    for _ in range(100):
        xp, a, *_ = _derivatives(r, x, p)
        step = (xp - x) / (1 - a)
        x += step
        if abs(step) < mp.mpf(10) ** (5 - DPS):
            break
    points = [x]
    for _ in range(p - 1):
        points.append(r * points[-1] * (1 - points[-1]))
    return points


def period_of(r: mp.mpf) -> int:
    x = _settle(r)
    for p in range(1, 65):
        y = x
        for _ in range(p):
            y = r * y * (1 - y)
        if abs(y - x) < mp.mpf(10) ** -20:
            return p
    return 0


def lyapunov_periodic(r: mp.mpf) -> tuple[int, mp.mpf]:
    p = period_of(r)
    points = cycle(r, p)
    return p, mp.fsum(mp.log(abs(r * (1 - 2 * x))) for x in points) / p


def lyapunov_float(r: float, n: int = CHAOS_ITERATIONS, transient: int = 1000, x: float = 0.2) -> float:
    for _ in range(transient):
        x = r * x * (1 - x)
    total = 0.0
    for _ in range(n):
        total += math.log(abs(r * (1 - 2 * x)))
        x = r * x * (1 - x)
    return total / n


def first_apart(r: float, x0: float, exponent: int, threshold: float = 0.1, limit: int = 400) -> int:
    """The first n at which the starts x0 and x0 + 10^exponent differ by at least threshold, in mpmath."""
    rr, a = mp.mpf(r), mp.mpf(x0)
    b = a + mp.mpf(10) ** exponent
    for n in range(limit + 1):
        if abs(a - b) >= threshold:
            return n
        a, b = rr * a * (1 - a), rr * b * (1 - b)
    return -1


def symbolic() -> dict[str, str]:
    """The lessons' algebra, by SymPy: the period-2 quadratic and multiplier, and the stability boundary."""
    x, r = sp.symbols("x r")
    f = r * x * (1 - x)
    ff = sp.expand(f.subs(x, f))
    quadratic, remainder = sp.div(sp.expand(ff - x), sp.expand(x * (r * x - r + 1)), x)
    assert remainder == 0
    p, q = sp.solve(sp.Eq(quadratic, 0), x)
    multiplier = sp.simplify(sp.diff(f, x).subs(x, p) * sp.diff(f, x).subs(x, q))
    edge = [s for s in sp.solve(sp.Eq(multiplier, -1), r) if s.is_positive][0]
    return {
        "fixedMultiplier": str(sp.simplify(sp.diff(f, x).subs(x, 1 - 1 / r))),
        "quadratic": str(sp.expand(-quadratic)),
        "cycle2Multiplier": str(sp.expand(multiplier)),
        "cycle2Edge": str(edge),
    }


def build() -> dict:
    mp.mp.dps = DPS
    rs = doublings()
    a, b, c = rs[-3], rs[-2], rs[-1]
    aitken = c - (c - b) ** 2 / ((c - b) - (b - a))
    periodic = []
    for r in PERIODIC:
        p, lam = lyapunov_periodic(mp.mpf(str(r)))
        periodic.append({"r": r, "period": p, "lyapunov": float(lam)})
    orbits = []
    for r, x0, count in ORBITS:
        rr, x = mp.mpf(str(r)), mp.mpf(str(x0))
        xs = [x]
        for _ in range(count):
            xs.append(rr * xs[-1] * (1 - xs[-1]))
        orbits.append({"r": r, "x0": x0, "xs": [float(v) for v in xs]})
    cycles2 = []
    for r in CYCLE2_R:
        rr = mp.mpf(str(r))
        root = mp.sqrt((rr + 1) * (rr - 3))
        cycles2.append({"r": r, "p": float((rr + 1 - root) / (2 * rr)), "q": float((rr + 1 + root) / (2 * rr)), "multiplier": float(4 + 2 * rr - rr**2)})
    return {
        "doublings": [float(v) for v in rs],
        "ratios": [float((rs[k - 1] - rs[k - 2]) / (rs[k] - rs[k - 1])) for k in range(2, len(rs))],
        "accumulation": float(aitken),
        "onset3": float(onset3()),
        "periodic": periodic,
        "chaotic": [{"r": r, "lyapunov": round(lyapunov_float(r), 6)} for r in CHAOTIC],
        "orbits": orbits,
        "cycles2": cycles2,
        "separations": [{"r": r, "x0": x0, "exponent": e, "first": first_apart(r, x0, e)} for r, x0, e in SEPARATIONS],
        "symbolic": symbolic(),
    }
