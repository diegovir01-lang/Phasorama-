"""Checks the string references against what the lessons derive: d'Alembert's two halves, harmonics sin(n pi x / L) at
n c / 2L, the start back after 2L/c and upside down and end to end at L/c, the coefficients and their energies, and the
199 points' own equations."""

from __future__ import annotations

import json
import math

import numpy as np
import pytest

from phasorama_science.references import _close, path_for
from phasorama_science.string import (
    CHAIN,
    GRID,
    LENGTH,
    POINTS,
    build,
    chain_matrix,
    coefficient_quad,
    coefficients_closed,
    exact,
    exact_by_series,
    points,
    speed,
    start,
)


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("vibrating-string-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_the_algebra_the_lessons_state(stored: dict) -> None:
    s = stored["symbolic"]
    assert s["dalembert"] and s["halvesFromRest"]
    assert s["modeOmega"] == ["pi*c*n/L"] and s["modeEnds"]
    assert s["dampedSolves"] and s["dampedFromRest"]
    assert s["pluckClosedForm"] and s["bumpClosedForm"] and s["bumpSingular"]
    assert s["pluckEnergy"] == "A**2*L*T/(2*x0*(L - x0))"
    assert s["bumpEnergy"] == "pi**2*A**2*T/(8*w)"
    assert s["harmonicEnergy"] == "pi**2*B**2*T*n**2/(4*L)"
    assert s["exactAtOneSpacing"] and s["firstStep"]


def test_coefficients_by_quadrature_match_the_closed_forms(stored: dict) -> None:
    for case in stored["grid"]:
        closed = coefficients_closed(case["params"], np.arange(1, len(case["coefficients"]) + 1, dtype=float))
        np.testing.assert_allclose(case["coefficients"], closed, rtol=0, atol=1e-13)
    # The bump's tenth harmonic, where the closed form divides 0 by 0: quadrature gives its limit.
    bump = {**GRID[5], "at": 0.37}
    assert coefficient_quad(bump, 10) == pytest.approx(float(coefficients_closed(bump, np.array([10.0]))[0]), abs=1e-14)


def test_missing_harmonics() -> None:
    guitar = next(p for p in GRID if p["shape"] == "pluck" and p["at"] == 0.2)
    B = coefficients_closed(guitar, np.arange(1, 21, dtype=float))
    assert abs(B[4]) < 1e-17 and abs(B[9]) < 1e-17 and abs(B[14]) < 1e-17
    assert np.all(np.abs(np.delete(B, [4, 9, 14, 19])) > 1e-5)
    middle = next(p for p in GRID if p["shape"] == "pluck" and p["at"] == 0.5)
    assert np.all(np.abs(coefficients_closed(middle, np.arange(2, 21, 2, dtype=float))) < 1e-17)


def test_the_harmonics_energies_add_up_to_the_start(stored: dict) -> None:
    for p in stored["presets"]:
        # 20000 harmonics: the pluck's tail, falling as 1/n^2, leaves about 1/40000 of the energy out.
        assert p["harmonicsEnergy"] / p["startEnergy"] == pytest.approx(1, abs=4e-5 if p["params"]["shape"] == "pluck" else 1e-10)
        assert sum(p["shares"]) <= 1 + 1e-12
    # Plucked in the middle, the first harmonic carries 8/π² of the energy.
    assert preset(stored, "pluck")["shares"][0] == pytest.approx(8 / math.pi**2, rel=1e-12)
    assert preset(stored, "fundamental")["shares"] == pytest.approx([1] + [0] * 9, abs=1e-12)


def test_dalembert_is_the_harmonics_sum() -> None:
    x = points()
    for p in (GRID[1], GRID[6], {**GRID[0], "gamma": 0.4}):
        for t in (0.13, 0.5, 1.37):
            series = exact_by_series(p, x, t, 40000)
            # The pluck's series converges as 1/n at its corners: 40000 terms come within about 1e-5 of the height.
            tol = 2e-5 if p["shape"] == "pluck" else 1e-10
            assert np.max(np.abs(exact(p, x, t) - series)) / p["height"] < tol
    # With damping the corrections fall off as 1/n^3: doubling the terms changes nothing.
    p = {**GRID[0], "gamma": 0.4}
    assert np.max(np.abs(exact(p, x, 1.1, 4000) - exact(p, x, 1.1, 8000))) < 1e-12


def test_the_start_comes_back_and_mirrors(stored: dict) -> None:
    for name in ("bump", "offcenter", "pluck", "guitar"):
        p = preset(stored, name)
        params, every = p["params"], p["everyPoint"]
        x = points()[every - 1 :: every]
        y0 = start(params, x)
        states = dict(zip(p["sampleFrames"], p["states"]))
        assert p["period"] == pytest.approx(2 * LENGTH / speed(params))
        np.testing.assert_allclose(states[100], y0, atol=1e-15)
        # At L/c the start is upside down and end to end: -y0(L - x).
        np.testing.assert_allclose(states[50], -start(params, LENGTH - x), atol=1e-15)
    third = preset(stored, "third")
    assert third["period"] == pytest.approx(2 / 3)
    damped = preset(stored, "damped")
    peak = max(abs(v) for v in damped["states"][-1])
    assert peak < 0.05 * math.exp(-0.4 * 10 / 2) * 1.05


def test_the_points_own_frequencies(stored: dict) -> None:
    e = stored["eigen"]
    assert e["formulaError"] < 1e-12 and e["shapeError"] < 1e-9
    assert e["frequencies"][0] == pytest.approx(math.pi, rel=2e-5)
    assert 0 < e["lag"][0] < 1e-4 < e["lag"][1] < 1e-2 < e["lag"][2]


def test_dop853_against_the_points_modes(stored: dict) -> None:
    for case, (_, p) in zip(stored["chain"], CHAIN):
        c, g = speed(p), p["gamma"]
        vals, vecs = np.linalg.eigh(-chain_matrix(c))
        y0 = start(p, points())
        b = vecs.T @ y0
        for t, state in zip(case["times"], case["states"]):
            wd = np.sqrt(vals - g * g / 4)
            D = math.exp(-g * t / 2) * (np.cos(wd * t) + g / (2 * wd) * np.sin(wd * t))
            y = vecs @ (b * D)
            assert np.max(np.abs(np.array(state[:POINTS]) - y)) / p["height"] < 1e-9
