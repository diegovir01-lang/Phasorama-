"""Taylor polynomials for packages/sims/src/taylor.

Seven functions f are expanded about a center a:

    T_n(x) = sum_{k=0}^{n} c_k (x - a)^k,   c_k = f^(k)(a) / k!

The fixture's coefficients come from SymPy's exact derivatives, evaluated to 50 digits: exact rationals at
a = 0 and for the algebraic functions, exact expressions in sin(a), cos(a), exp(a), ... elsewhere. Its polynomial values are evaluated with those
50-digit coefficients by mpmath. The closed forms below are the same formulas the TypeScript module uses; the
tests check them against SymPy, so the TypeScript tests compare the shipped code with an independent source.

Radius of convergence: the distance from a to the nearest singularity of f in the complex plane (none for
sin, cos and exp; -1 for ln(1 + x) and sqrt(1 + x); 1 for 1/(1 - x); +i and -i for arctan). `lagrange_bound`
is the Lagrange form of the remainder with the largest |f^(n+1)| between a and x; the tests check in 50-digit
arithmetic that the true error never exceeds it.
"""

from __future__ import annotations

from fractions import Fraction

import mpmath as mp
import sympy as sp

ORDER = 20
FUNCTIONS = ("sin", "cos", "exp", "ln1p", "geometric", "atan", "sqrt1p")
# The centers are the doubles -0.9, -0.5, 0, 0.5 and 0.9 taken exactly (Fraction(-0.9) is the binary value
# 0.9000000000000000222... below zero), so the TypeScript tests measure the code's error, not the error of
# writing -9/10 as a double, which order 20 would amplify to about 4e-14.
CENTERS = tuple(Fraction(v) for v in (-0.9, -0.5, 0.0, 0.5, 0.9))
# Polynomial values are stored for three centers and three orders, on 21 points per function.
VALUE_CENTERS = tuple(Fraction(v) for v in (-0.5, 0.0, 0.5))
VALUE_ORDERS = (1, 5, 20)
POINTS = 21
X_RANGES = {
    "sin": (-6.0, 6.0),
    "cos": (-6.0, 6.0),
    "exp": (-4.0, 4.0),
    "ln1p": (-0.95, 3.0),
    "geometric": (-1.95, 1.95),  # 21 points 0.195 apart: none lands on the pole at x = 1
    "atan": (-3.0, 3.0),
    "sqrt1p": (-0.95, 3.0),
}
DPS = 50

_x = sp.Symbol("x")
SYMPY = {
    "sin": sp.sin(_x),
    "cos": sp.cos(_x),
    "exp": sp.exp(_x),
    "ln1p": sp.log(1 + _x),
    "geometric": 1 / (1 - _x),
    "atan": sp.atan(_x),
    "sqrt1p": sp.sqrt(1 + _x),
}


def f_mp(fn: str, x: mp.mpf) -> mp.mpf:
    return {
        "sin": mp.sin,
        "cos": mp.cos,
        "exp": mp.exp,
        "ln1p": lambda t: mp.log(1 + t),
        "geometric": lambda t: 1 / (1 - t),
        "atan": mp.atan,
        "sqrt1p": lambda t: mp.sqrt(1 + t),
    }[fn](x)


def in_domain(fn: str, x: float) -> bool:
    if fn in ("ln1p", "sqrt1p"):
        return x > -1
    if fn == "geometric":
        return x != 1
    return True


def sympy_coefficients(fn: str, a: Fraction, order: int = ORDER) -> list[sp.Expr]:
    """c_0 .. c_order as exact SymPy expressions, f^(k)(a) / k! from symbolic derivatives (same result as
    `series`, about 25 times faster)."""
    center = sp.Rational(a.numerator, a.denominator)
    d = SYMPY[fn]
    out = []
    for k in range(order + 1):
        out.append(sp.simplify(d.subs(_x, center)) / sp.factorial(k))
        d = sp.cancel(sp.diff(d, _x)) if fn in ("atan", "geometric") else sp.diff(d, _x)
    return out


def closed_form_coefficients(fn: str, a: Fraction | mp.mpf, count: int) -> list[mp.mpf]:
    """c_0 .. c_{count-1} from the closed forms the TypeScript module uses, in mpmath arithmetic."""
    a = mp.mpf(a.numerator) / a.denominator if isinstance(a, Fraction) else mp.mpf(a)
    out: list[mp.mpf] = []
    for k in range(count):
        if fn in ("sin", "cos"):
            cycle = [mp.sin(a), mp.cos(a), -mp.sin(a), -mp.cos(a)] if fn == "sin" else [mp.cos(a), -mp.sin(a), -mp.cos(a), mp.sin(a)]
            out.append(cycle[k % 4] / mp.factorial(k))
        elif fn == "exp":
            out.append(mp.exp(a) / mp.factorial(k))
        elif fn == "ln1p":
            out.append(mp.log(1 + a) if k == 0 else (-1) ** (k + 1) / (k * (1 + a) ** k))
        elif fn == "geometric":
            out.append(1 / (1 - a) ** (k + 1))
        elif fn == "atan":
            # 1/(1 + x^2) about a has coefficients g_m = (-1)^(m+1) Im((a + i)^-(m+1)); arctan integrates them.
            out.append(mp.atan(a) if k == 0 else (-1) ** k * mp.im(mp.mpc(a, 1) ** (-k)) / k)
        elif fn == "sqrt1p":
            out.append(mp.binomial(mp.mpf(1) / 2, k) * (1 + a) ** (mp.mpf(1) / 2 - k))
        else:
            raise ValueError(fn)
    return out


def radius(fn: str, a: float | mp.mpf) -> float:
    """Distance from a to the nearest complex singularity of f; inf for entire functions."""
    if fn in ("sin", "cos", "exp"):
        return float("inf")
    if fn in ("ln1p", "sqrt1p"):
        return float(1 + mp.mpf(a))
    if fn == "geometric":
        return float(abs(1 - mp.mpf(a)))
    if fn == "atan":
        return float(mp.sqrt(1 + mp.mpf(a) ** 2))
    raise ValueError(fn)


def taylor_value(coefficients: list[mp.mpf], a: mp.mpf, x: mp.mpf, n: int) -> mp.mpf:
    h = x - a
    return mp.fsum(coefficients[k] * h**k for k in range(n + 1))


def lagrange_bound(fn: str, a: mp.mpf, x: mp.mpf, n: int) -> mp.mpf:
    """max |f^(n+1)| between a and x, times |x - a|^(n+1) / (n+1)!; +inf where the interval leaves f's domain."""
    h = abs(x - a)
    lo, hi = min(a, x), max(a, x)
    m = n + 1
    if fn in ("sin", "cos"):
        return h**m / mp.factorial(m)
    if fn == "exp":
        return mp.exp(hi) * h**m / mp.factorial(m)
    if fn == "ln1p":
        return mp.inf if lo <= -1 else (h / (1 + lo)) ** m / m
    if fn == "geometric":
        return mp.inf if hi >= 1 else h**m / (1 - hi) ** (m + 1)
    if fn == "atan":
        nearest = mp.mpf(0) if lo <= 0 <= hi else (lo if lo > 0 else hi)
        return h**m / m * (1 + nearest**2) ** (-mp.mpf(m) / 2)
    if fn == "sqrt1p":
        return mp.inf if lo <= -1 else abs(mp.binomial(mp.mpf(1) / 2, m)) * h**m * (1 + lo) ** (mp.mpf(1) / 2 - m)
    raise ValueError(fn)


def x_points(fn: str) -> list[float]:
    lo, hi = X_RANGES[fn]
    return [lo + (hi - lo) * i / (POINTS - 1) for i in range(POINTS)]


def build() -> dict:
    with mp.workdps(DPS):
        functions: dict[str, dict] = {}
        for fn in FUNCTIONS:
            cases = []
            for a in CENTERS:
                coeffs = [mp.mpf(sp.N(c, DPS)) for c in sympy_coefficients(fn, a)]
                r = radius(fn, mp.mpf(a.numerator) / a.denominator)
                case: dict = {
                    "center": float(a),
                    "radius": None if r == float("inf") else r,
                    "coefficients": [float(c) for c in coeffs],
                }
                if a in VALUE_CENTERS:
                    am = mp.mpf(a.numerator) / a.denominator
                    xs = x_points(fn)
                    case["x"] = xs
                    case["f"] = [float(f_mp(fn, mp.mpf(x))) if in_domain(fn, x) else None for x in xs]
                    case["taylor"] = {str(n): [float(taylor_value(coeffs, am, mp.mpf(x), n)) for x in xs] for n in VALUE_ORDERS}
                    # The point the simulation describes: halfway to the edge of convergence, or 1 from the center.
                    # Computed in doubles exactly as the simulation does, so both sides use the same x.
                    px = float(a) + (r / 2 if r != float("inf") else 1.0)
                    fx = f_mp(fn, mp.mpf(px))
                    case["probe"] = {
                        "x": px,
                        "error": {str(n): float(abs(fx - taylor_value(coeffs, am, mp.mpf(px), n))) for n in VALUE_ORDERS},
                    }
                cases.append(case)
            functions[fn] = {"cases": cases}
    return {
        "description": "Taylor coefficients c_k = f^(k)(a)/k! from exact SymPy derivatives (50 digits), T_n(x) evaluated with them by mpmath, and |f - T_n| at the point the simulation describes.",
        "order": ORDER,
        "functions": functions,
    }
