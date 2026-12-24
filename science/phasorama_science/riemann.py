"""Riemann sums and numerical integration for packages/sims/src/riemann.

Six functions, each on its own interval:

    x^2 on [0, 2]        sin x on [0, pi]       x^3 - 3x on [0, 2]
    exp(-x^2) on [0, 2]  4 / x^2 on [1, 4]      sqrt(x) on [0, 1]

[a, b] is cut into n strips of width h = (b - a) / n, with nodes x_i = a + i h and middles m_i = a + (i + 1/2) h.
The five rules, per strip:

    left        h f(x_i)
    right       h f(x_{i+1})
    midpoint    h f(m_i)
    trapezoid   h (f(x_i) + f(x_{i+1})) / 2
    Simpson     h (f(x_i) + 4 f(m_i) + f(x_{i+1})) / 6   (a parabola on each strip; some books call this S_2n)

The exact integrals come from SymPy (the Gaussian's is sqrt(pi)/2 erf 2). The sums are computed in 40-digit
mpmath arithmetic, so the fixture holds what the rules give without rounding, and the TypeScript tests measure
only the rounding of the shipped code. For the leading terms of the errors I - S_n, the fixture stores the jumps
f(b) - f(a), f'(b) - f'(a) and f'''(b) - f'''(a) from SymPy's derivatives (null where one is infinite):

    left  (h/2) [f]     right  -(h/2) [f]     midpoint  (h^2/24) [f']     trapezoid  -(h^2/12) [f']
    Simpson  -(h^4/2880) [f''']

The tests check what the lessons derive: the closed forms of the sums of x^2, T = (L + R)/2, S = (2M + T)/3,
Simpson exact on cubics, the leading terms, and the orders 1, 2, 2, 4 (2 for the left sum of sin on [0, pi],
where f(a) = f(b); 1.5 for the last three rules on sqrt(x), whose derivative is infinite at 0).
"""

from __future__ import annotations

import mpmath as mp
import sympy as sp

DPS = 40
RULES = ("left", "right", "midpoint", "trapezoid", "simpson")
ORDER = {"left": 1, "right": 1, "midpoint": 2, "trapezoid": 2, "simpson": 4}
N_LIST = (1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 32, 50, 64, 100, 128, 256)

_x = sp.Symbol("x", positive=True)
FUNCTIONS: dict[str, tuple[sp.Expr, sp.Expr, sp.Expr]] = {
    "square": (_x**2, sp.Integer(0), sp.Integer(2)),
    "sine": (sp.sin(_x), sp.Integer(0), sp.pi),
    "cubic": (_x**3 - 3 * _x, sp.Integer(0), sp.Integer(2)),
    "gauss": (sp.exp(-(_x**2)), sp.Integer(0), sp.Integer(2)),
    "force": (4 / _x**2, sp.Integer(1), sp.Integer(4)),
    "sqrt": (sp.sqrt(_x), sp.Integer(0), sp.Integer(1)),
}


def exact(fn: str) -> sp.Expr:
    f, a, b = FUNCTIONS[fn]
    return sp.simplify(sp.integrate(f, (_x, a, b)))


def jump(fn: str, order: int) -> mp.mpf | None:
    """The k-th derivative's jump f^(k)(b) - f^(k)(a); None when it is infinite (sqrt at 0)."""
    f, a, b = FUNCTIONS[fn]
    d = sp.diff(f, _x, order)
    ends = []
    for end in (a, b):
        v = sp.limit(d, _x, end, "+" if end == a else "-")
        if not v.is_finite:
            return None
        ends.append(v)
    return mp.mpf(sp.N(ends[1] - ends[0], DPS + 10))


def rule_sum(fn: str, rule: str, n: int) -> mp.mpf:
    f, a, b = FUNCTIONS[fn]
    lam = sp.lambdify(_x, f, "mpmath")
    A = mp.mpf(sp.N(a, DPS + 10))
    B = mp.mpf(sp.N(b, DPS + 10))
    h = (B - A) / n
    total = mp.mpf(0)
    for i in range(n):
        x0 = A + i * h
        x1 = A + (i + 1) * h
        xm = A + (2 * i + 1) * h / 2
        if rule == "left":
            total += lam(x0)
        elif rule == "right":
            total += lam(x1)
        elif rule == "midpoint":
            total += lam(xm)
        elif rule == "trapezoid":
            total += (lam(x0) + lam(x1)) / 2
        else:
            total += (lam(x0) + 4 * lam(xm) + lam(x1)) / 6
    return h * total


def leading(fn: str, rule: str, n: int, jumps: dict[str, mp.mpf | None]) -> mp.mpf | None:
    f, a, b = FUNCTIONS[fn]
    h = (mp.mpf(sp.N(b, DPS + 10)) - mp.mpf(sp.N(a, DPS + 10))) / n
    key, coefficient = {
        "left": ("f", h / 2),
        "right": ("f", -h / 2),
        "midpoint": ("f1", h**2 / 24),
        "trapezoid": ("f1", -(h**2) / 12),
        "simpson": ("f3", -(h**4) / 2880),
    }[rule]
    j = jumps[key]
    return None if j is None else coefficient * j


def build() -> dict:
    mp.mp.dps = DPS
    functions = {}
    sums = []
    for fn, (f, a, b) in FUNCTIONS.items():
        I = exact(fn)
        I_mp = mp.mpf(sp.N(I, DPS + 10))
        jumps = {"f": jump(fn, 0), "f1": jump(fn, 1), "f3": jump(fn, 3)}
        functions[fn] = {
            "a": float(sp.N(a, 20)),
            "b": float(sp.N(b, 20)),
            "formula": str(f),
            "exactExpr": str(I),
            "exact": float(I_mp),
            "exactDigits": mp.nstr(I_mp, 30),
            "jumps": {k: (None if v is None else float(v)) for k, v in jumps.items()},
        }
        for rule in RULES:
            for n in N_LIST:
                s = rule_sum(fn, rule, n)
                lead = leading(fn, rule, n, jumps)
                sums.append(
                    {
                        "fn": fn,
                        "rule": rule,
                        "n": n,
                        "sum": float(s),
                        "error": float(I_mp - s),
                        "leading": None if lead is None else float(lead),
                    }
                )
    return {
        "id": "riemann",
        "description": "Left, right, midpoint, trapezoid and Simpson sums of six functions in 40-digit mpmath; exact integrals and derivative jumps from SymPy",
        "sympy": sp.__version__,
        "mpmath": mp.__version__,
        "functions": functions,
        "sums": sums,
    }
