"""Checks the logistic-map references against what the lessons derive: the fixed points and their multipliers,
the period-2 orbit and its stability edge 1 + sqrt(6), the cascade of doublings and Feigenbaum's delta, the
period-3 window at 1 + sqrt(8), and the Lyapunov exponents."""

from __future__ import annotations

import json
import math

import mpmath as mp
import pytest

from phasorama_science.logistic_map import ACCUMULATION, FEIGENBAUM, build, cycle, lyapunov_float
from phasorama_science.references import path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("logistic-map").read_text())


def test_fixture_is_reproducible(stored: dict) -> None:
    assert build() == stored


def test_the_algebra_of_lessons_2_and_3(stored: dict) -> None:
    s = stored["symbolic"]
    assert s["fixedMultiplier"] == "2 - r"
    assert s["quadratic"] == "r**2*x**2 - r**2*x - r*x + r + 1"
    assert s["cycle2Multiplier"] == "-r**2 + 2*r + 4"
    assert s["cycle2Edge"] == "1 + sqrt(6)"


def test_the_period_2_orbit_maps_onto_itself(stored: dict) -> None:
    for c in stored["cycles2"]:
        r, p, q = c["r"], c["p"], c["q"]
        assert r * p * (1 - p) == pytest.approx(q, abs=1e-14)
        assert r * q * (1 - q) == pytest.approx(p, abs=1e-14)
        assert r * (1 - 2 * p) * r * (1 - 2 * q) == pytest.approx(c["multiplier"], abs=1e-13)
    # Stable at 3.2 (|m| = 0.16) and at 3.4 (|m| = 0.76), as the lessons say.
    assert [abs(c["multiplier"]) < 1 for c in stored["cycles2"]] == [True, True]


def test_the_doublings_are_the_textbook_values(stored: dict) -> None:
    r = stored["doublings"]
    assert r[0] == 3.0
    assert r[1] == pytest.approx(1 + math.sqrt(6), abs=1e-15)
    # Strogatz, Nonlinear Dynamics and Chaos, table 10.2.1.
    for got, book in zip(r[2:5], (3.54409, 3.5644, 3.568759)):
        assert abs(got - book) < 6e-5
    assert all(a < b for a, b in zip(r, r[1:]))


def test_the_gaps_shrink_by_feigenbaums_delta(stored: dict) -> None:
    ratios = stored["ratios"]
    assert ratios[-1] == pytest.approx(FEIGENBAUM, abs=1e-3)
    # Each estimate is closer than the one two steps before it.
    errors = [abs(x - FEIGENBAUM) for x in ratios]
    assert all(errors[k] < errors[k - 2] for k in range(2, len(errors)))
    assert stored["accumulation"] == pytest.approx(ACCUMULATION, abs=1e-9)


def test_the_period_3_window_opens_at_1_plus_sqrt_8(stored: dict) -> None:
    assert stored["onset3"] == pytest.approx(1 + math.sqrt(8), abs=1e-15)


def test_periodic_lyapunov_exponents(stored: dict) -> None:
    by_r = {p["r"]: p for p in stored["periodic"]}
    assert by_r[0.8]["lyapunov"] == pytest.approx(math.log(0.8), abs=1e-15)
    assert by_r[1.8]["lyapunov"] == pytest.approx(math.log(0.2), abs=1e-15)
    assert by_r[2.8]["lyapunov"] == pytest.approx(math.log(0.8), abs=1e-15)
    assert by_r[3.2]["lyapunov"] == pytest.approx(0.5 * math.log(0.16), abs=1e-15)
    assert [by_r[r]["period"] for r in (0.8, 1.8, 2.8, 3.2, 3.5, 3.55, 3.835)] == [1, 1, 1, 2, 4, 8, 3]
    assert all(p["lyapunov"] < 0 for p in stored["periodic"])


def test_lyapunov_is_ln_2_at_r_4() -> None:
    # The float estimate over a million iterations, against the exact value.
    assert lyapunov_float(4.0, n=1_000_000) == pytest.approx(math.log(2), abs=3e-3)


def test_chaotic_exponents_are_positive_and_stable(stored: dict) -> None:
    for c in stored["chaotic"]:
        assert c["lyapunov"] > 0.3
        # A different start gives the same exponent to about 1e-3.
        assert lyapunov_float(c["r"], n=500_000, x=0.6) == pytest.approx(c["lyapunov"], abs=5e-3)


def test_the_stable_cycles_are_cycles() -> None:
    mp.mp.dps = 50
    for r, p in ((mp.mpf("3.5"), 4), (mp.mpf("3.835"), 3)):
        points = cycle(r, p)
        last = points[-1]
        assert abs(r * last * (1 - last) - points[0]) < mp.mpf(10) ** -40


def test_separation_follows_lambda(stored: dict) -> None:
    by = {(s["r"], s["exponent"]): s["first"] for s in stored["separations"]}
    # At r = 4 the separation doubles on average: from 1e-9 to 0.1 takes about log2(1e8) = 26.6 iterations.
    assert abs(by[(4.0, -9)] - math.log(1e8) / math.log(2)) < 3
    lam = next(c["lyapunov"] for c in stored["chaotic"] if c["r"] == 3.7)
    assert abs(by[(3.7, -9)] - math.log(1e8) / lam) < 8
    assert by[(3.7, -12)] > by[(3.7, -9)]
