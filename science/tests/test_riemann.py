"""Checks the Riemann-sum references against what the lessons derive: the sums of x^2 in closed form,
T = (L + R)/2 and S = (2M + T)/3, Simpson exact on cubics, the leading error terms and the orders."""

from __future__ import annotations

import json
import math
from fractions import Fraction

import mpmath as mp
import pytest
import sympy as sp

from phasorama_science.references import path_for
from phasorama_science.riemann import FUNCTIONS, N_LIST, ORDER, RULES, build, exact, rule_sum


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("riemann").read_text())


def sums_of(stored: dict, fn: str, rule: str) -> dict[int, dict]:
    return {s["n"]: s for s in stored["sums"] if s["fn"] == fn and s["rule"] == rule}


def test_fixture_is_reproducible(stored: dict) -> None:
    assert build() == stored


def test_exact_integrals_are_the_lessons() -> None:
    assert exact("square") == sp.Rational(8, 3)
    assert exact("sine") == 2
    assert exact("cubic") == -2
    assert exact("force") == 3
    assert exact("sqrt") == sp.Rational(2, 3)
    assert sp.simplify(exact("gauss") - sp.sqrt(sp.pi) * sp.erf(2) / 2) == 0
    # Independently of SymPy's integrator: mpmath's quadrature of the Gaussian.
    mp.mp.dps = 30
    assert abs(mp.quad(lambda t: mp.exp(-(t**2)), [0, 2]) - mp.sqrt(mp.pi) / 2 * mp.erf(2)) < mp.mpf(10) ** -25


def test_sums_of_x_squared_in_closed_form(stored: dict) -> None:
    # h = 2/n and sum_{i<n} i^2 = (n - 1) n (2n - 1)/6 give L_n = 8/3 - 4/n + 4/(3n^2); the others follow.
    closed = {
        "left": lambda n: Fraction(8, 3) - Fraction(4, n) + Fraction(4, 3 * n * n),
        "right": lambda n: Fraction(8, 3) + Fraction(4, n) + Fraction(4, 3 * n * n),
        "midpoint": lambda n: Fraction(8, 3) - Fraction(2, 3 * n * n),
        "trapezoid": lambda n: Fraction(8, 3) + Fraction(4, 3 * n * n),
        "simpson": lambda n: Fraction(8, 3),
    }
    for rule, form in closed.items():
        for n, s in sums_of(stored, "square", rule).items():
            assert s["sum"] == pytest.approx(float(form(n)), rel=1e-15, abs=1e-15), (rule, n)
    assert float(closed["left"](4)) == 1.75
    assert float(closed["right"](4)) == 3.75
    assert float(closed["midpoint"](4)) == 2.625


def test_trapezoid_is_the_mean_of_left_and_right_and_simpson_blends_midpoint_and_trapezoid() -> None:
    mp.mp.dps = 40
    for fn in FUNCTIONS:
        for n in (1, 3, 8, 50):
            L, R, M, T, S = (rule_sum(fn, r, n) for r in RULES)
            assert abs(T - (L + R) / 2) < mp.mpf(10) ** -35
            assert abs(S - (2 * M + T) / 3) < mp.mpf(10) ** -35


def test_simpson_is_exact_for_the_square_and_the_cubic(stored: dict) -> None:
    for fn in ("square", "cubic"):
        for s in sums_of(stored, fn, "simpson").values():
            assert abs(s["error"]) < 1e-30


def test_leading_terms_describe_the_errors(stored: dict) -> None:
    # For the smooth functions, wherever the leading term is not zero, it carries the error at n = 256 to within 1 %.
    for fn in ("square", "sine", "cubic", "gauss", "force"):
        for rule in RULES:
            s = sums_of(stored, fn, rule)[256]
            if s["leading"] is None or s["leading"] == 0 or abs(s["error"]) < 1e-30:
                continue
            assert s["error"] / s["leading"] == pytest.approx(1, abs=0.01), (fn, rule)


def test_the_left_sum_of_sqrt_approaches_its_leading_term_slowly(stored: dict) -> None:
    # Its next term is of order h^1.5, so the ratio closes in on 1 only as h^0.5 shrinks.
    e = sums_of(stored, "sqrt", "left")
    gaps = [abs(e[n]["error"] / e[n]["leading"] - 1) for n in (16, 64, 256)]
    assert gaps[0] > gaps[1] > gaps[2]
    assert gaps[2] < 0.03


def test_the_trapezoid_error_is_minus_twice_the_midpoint_error(stored: dict) -> None:
    for fn in ("square", "sine", "cubic", "gauss", "force"):
        m = sums_of(stored, fn, "midpoint")[256]["error"]
        t = sums_of(stored, fn, "trapezoid")[256]["error"]
        assert t / m == pytest.approx(-2, abs=0.01), fn


def order(stored: dict, fn: str, rule: str, n: int) -> float:
    e = sums_of(stored, fn, rule)
    return math.log2(e[n]["error"] / e[2 * n]["error"])


def test_orders_one_two_two_four(stored: dict) -> None:
    for fn in ("square", "gauss", "force"):
        for rule in RULES:
            if fn == "square" and rule == "simpson":
                continue
            assert order(stored, fn, rule, 128) == pytest.approx(ORDER[rule], abs=0.02), (fn, rule)


def test_equal_ends_make_the_left_sum_second_order(stored: dict) -> None:
    # sin 0 = sin pi: the leading term (h/2)(f(b) - f(a)) vanishes, and the left sum is the trapezoid sum.
    assert stored["functions"]["sine"]["jumps"]["f"] == 0
    for rule in ("left", "right"):
        assert order(stored, "sine", rule, 128) == pytest.approx(2, abs=0.01)
    left = sums_of(stored, "sine", "left")
    trap = sums_of(stored, "sine", "trapezoid")
    for n in N_LIST:
        assert left[n]["sum"] == pytest.approx(trap[n]["sum"], abs=1e-15)


def test_an_infinite_derivative_slows_the_rules(stored: dict) -> None:
    # sqrt(x): f'(0) is infinite. The left sum keeps order 1; the midpoint, trapezoid and Simpson rules fall to 1.5.
    jumps = stored["functions"]["sqrt"]["jumps"]
    assert jumps["f1"] is None and jumps["f3"] is None
    assert order(stored, "sqrt", "left", 128) == pytest.approx(1, abs=0.05)
    for rule in ("midpoint", "trapezoid", "simpson"):
        assert order(stored, "sqrt", rule, 128) == pytest.approx(1.5, abs=0.02), rule
