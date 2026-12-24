"""Checks the SIR references: reproducible, confirmed by a second integrator, and in agreement with what the
lessons derive (the peak's height, the final-size equation, the conserved H, and how the peak time scales)."""

from __future__ import annotations

import json

import numpy as np
import pytest

from phasorama_science.references import path_for, solve
from phasorama_science.sir import CASES, FADING, conserved, final_formula, outbreak, outbreak_by_radau, peak_formula, r0
from phasorama_science.systems import SYSTEMS


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("sir-outbreak").read_text())


def test_fixture_covers_every_case(stored: dict) -> None:
    assert [(c["params"], tuple(c["start"])) for c in stored["cases"]] == [(p, s) for p, s in CASES + FADING]


@pytest.mark.parametrize("index", (0, 4, 8))
def test_fixture_is_reproducible(stored: dict, index: int) -> None:
    p, start = CASES[index]
    fresh, old = outbreak(p, start), stored["cases"][index]
    for key in ("peakTime", "peakI", "sEnd"):
        assert fresh[key] == pytest.approx(old[key], rel=1e-10), key


@pytest.mark.parametrize("index", (0, 1, 4, 7))
def test_radau_agrees(stored: dict, index: int) -> None:
    p, start = CASES[index]
    other, old = outbreak_by_radau(p, start), stored["cases"][index]
    for key in ("peakTime", "peakI", "sEnd"):
        assert other[key] == pytest.approx(old[key], rel=1e-7), key


def test_peak_height_is_the_formula(stored: dict) -> None:
    for c in stored["cases"][: len(CASES)]:
        s0, i0 = c["start"]
        assert c["peakI"] == pytest.approx(peak_formula(c["params"], s0, i0), rel=1e-10), c["start"]


def test_final_size_solves_the_final_size_equation(stored: dict) -> None:
    for c in stored["cases"]:
        s0, i0 = c["start"]
        assert c["sEnd"] == pytest.approx(final_formula(c["params"], s0, i0), rel=1e-8, abs=1e-12), (c["params"], c["start"])


def test_h_is_conserved(stored: dict) -> None:
    for c in stored["cases"]:
        assert c["hDrift"] < 1e-9, (c["params"], c["start"])


def test_starts_below_the_threshold_never_peak(stored: dict) -> None:
    for c in stored["cases"][len(CASES) :]:
        s0, _ = c["start"]
        assert r0(c["params"]) * s0 <= 1
        assert c["peakTime"] is None and c["peakI"] is None


def test_peak_is_where_s_is_one_over_r0() -> None:
    # The event is located on s = gamma/beta; check it against i' = 0 on the dense solution.
    p, start = CASES[0]
    c = outbreak(p, start)
    from scipy.integrate import solve_ivp

    from phasorama_science.sir import rhs

    sol = solve_ivp(rhs(p), (0.0, c["peakTime"]), list(start), method="DOP853", rtol=1e-12, atol=1e-12)
    s, i = sol.y[:, -1]
    assert s == pytest.approx(p["gamma"] / p["beta"], rel=1e-9)
    assert p["beta"] * s * i - p["gamma"] * i == pytest.approx(0.0, abs=1e-10)


def test_same_r0_twice_as_slow_peaks_twice_as_late(stored: dict) -> None:
    fast = stored["cases"][0]
    slow = stored["cases"][5]
    assert r0(fast["params"]) == pytest.approx(r0(slow["params"]))
    assert slow["peakTime"] == pytest.approx(2 * fast["peakTime"], rel=1e-9)
    assert slow["peakI"] == pytest.approx(fast["peakI"], rel=1e-10)
    assert slow["sEnd"] == pytest.approx(fast["sEnd"], rel=1e-10)


def test_overshoot_passes_the_herd_threshold(stored: dict) -> None:
    # Infected in all, s0 + i0 - s_inf, exceeds 1 - 1/R0 whenever the epidemic grows from a fully susceptible start.
    for c in stored["cases"][: len(CASES)]:
        s0, i0 = c["start"]
        if s0 + i0 < 0.99:
            continue
        assert s0 + i0 - c["sEnd"] > 1 - 1 / r0(c["params"])


def test_trajectory_reference_keeps_h_and_the_population() -> None:
    system = SYSTEMS["sir"]
    states = solve(system)
    p = system.params
    h = conserved(p, states[:, 0], states[:, 1])
    assert np.max(np.abs(h - h[0])) < 1e-10
    assert np.all(states >= 0) and np.all(states.sum(axis=1) <= 1 + 1e-12)
