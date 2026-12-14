"""Checks the Taylor references: exact coefficients, radii of convergence and the Lagrange remainder bound."""

from __future__ import annotations

import json
from fractions import Fraction

import mpmath as mp
import pytest
import sympy as sp

from phasorama_science.references import path_for
from phasorama_science.taylor import (
    CENTERS,
    DPS,
    FUNCTIONS,
    ORDER,
    X_RANGES,
    build,
    closed_form_coefficients,
    f_mp,
    in_domain,
    lagrange_bound,
    radius,
    sympy_coefficients,
)


def load() -> dict:
    return json.loads(path_for("taylor").read_text())


def test_fixture_is_reproducible() -> None:
    assert build() == load()


@pytest.mark.parametrize("fn", FUNCTIONS)
def test_coefficients_at_zero_are_rationals_equal_to_the_closed_forms(fn: str) -> None:
    exact = sympy_coefficients(fn, Fraction(0))
    with mp.workdps(60):
        closed = closed_form_coefficients(fn, Fraction(0), ORDER + 1)
        for k, (c, m) in enumerate(zip(exact, closed, strict=True)):
            assert c.is_Rational, f"{fn} c_{k} = {c}"
            q = Fraction(int(c.p), int(c.q))
            assert abs(m - mp.mpf(q.numerator) / q.denominator) <= mp.mpf(10) ** -55, f"{fn} c_{k}"


@pytest.mark.parametrize("fn", FUNCTIONS)
def test_closed_forms_match_sympy_at_every_center(fn: str) -> None:
    with mp.workdps(50):
        for a in CENTERS:
            exact = [mp.mpf(sp.N(c, 50)) for c in sympy_coefficients(fn, a)]
            closed = closed_form_coefficients(fn, a, ORDER + 1)
            worst = max(abs(x - y) / max(1, abs(y)) for x, y in zip(closed, exact, strict=True))
            assert worst <= mp.mpf(10) ** -45, f"{fn} at {a}: {worst}"


@pytest.mark.parametrize("fn", FUNCTIONS)
def test_radius_agrees_with_the_root_test(fn: str) -> None:
    # Cauchy–Hadamard: 1/R = limsup |c_k|^(1/k). Over k in [300, 400] the estimate overshoots R by a factor
    # (polynomial in k)^(1/k), below 4% for these functions; for entire functions it grows like k/e.
    with mp.workdps(60):
        for a in CENTERS:
            c = closed_form_coefficients(fn, a, 401)
            estimate = 1 / max(abs(c[k]) ** (mp.mpf(1) / k) for k in range(300, 401) if c[k] != 0)
            r = radius(fn, mp.mpf(a.numerator) / a.denominator)
            if r == float("inf"):
                assert estimate > 50, f"{fn} at {a}: {estimate}"
            else:
                assert 0.99 * r <= estimate <= 1.04 * r, f"{fn} at {a}: {estimate} vs {r}"


@pytest.mark.parametrize("fn", FUNCTIONS)
def test_lagrange_bound_holds_for_every_order(fn: str) -> None:
    lo, hi = X_RANGES[fn]
    xs = [lo + (hi - lo) * i / 40 for i in range(41)]
    with mp.workdps(40):
        checked = 0
        for a in CENTERS:
            am = mp.mpf(a.numerator) / a.denominator
            coeffs = closed_form_coefficients(fn, a, ORDER + 1)
            for x in xs:
                if not in_domain(fn, x):
                    continue
                xm = mp.mpf(x)
                fx = f_mp(fn, xm)
                h = xm - am
                partial = mp.mpf(0)
                for n in range(ORDER + 1):
                    partial += coeffs[n] * h**n
                    bound = lagrange_bound(fn, am, xm, n)
                    if bound == mp.inf:
                        continue
                    assert abs(fx - partial) <= bound * (1 + mp.mpf(10) ** -30) + mp.mpf(10) ** -35, f"{fn} a={a} x={x} n={n}"
                    checked += 1
        assert checked > 1000


def test_inside_the_radius_the_error_shrinks_and_outside_it_grows() -> None:
    case = next(c for c in load()["functions"]["ln1p"]["cases"] if c["center"] == 0)
    for i, x in enumerate(case["x"]):
        if case["f"][i] is None or abs(abs(x) - 1) < 0.1:
            continue
        errors = [abs(case["taylor"][n][i] - case["f"][i]) for n in ("1", "5", "20")]
        if abs(x) < 1:
            assert errors[0] > errors[1] > errors[2], f"x = {x}: {errors}"
        else:
            # Just past x = 1 the terms x^k / k still shrink for the first few k, so only compare 5 with 20.
            assert errors[1] < errors[2], f"x = {x}: {errors}"


@pytest.mark.parametrize("fn", FUNCTIONS)
def test_probe_error_is_the_tail_of_the_series(fn: str) -> None:
    """|f - T_n| at the probe equals the sum of the omitted terms, from the closed forms to 200 more terms."""
    with mp.workdps(DPS):
        for case in load()["functions"][fn]["cases"]:
            if "probe" not in case:
                continue
            a = mp.mpf(case["center"])
            x = mp.mpf(case["probe"]["x"])
            if case["radius"] is not None:
                assert abs(x - a) <= mp.mpf(case["radius"]) / 2 * (1 + mp.mpf(10) ** -15)
            coeffs = closed_form_coefficients(fn, a, 241)
            for order, error in case["probe"]["error"].items():
                n = int(order)
                tail = abs(mp.fsum(coeffs[k] * (x - a) ** k for k in range(n + 1, n + 201)))
                assert abs(tail - error) <= mp.mpf(10) ** -14 * tail, (fn, case["center"], n)
