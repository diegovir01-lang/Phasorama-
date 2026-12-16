"""Checks the Van der Pol limit-cycle reference: reproducible, settled, confirmed by a second integrator, and in
agreement with what the lessons derive for small and large mu."""

from __future__ import annotations

import json

import numpy as np
import pytest

from phasorama_science.references import path_for
from phasorama_science.vdp import MUS, cycle, cycle_by_radau


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("van-der-pol-cycle").read_text())


def cases(stored: dict) -> dict[float, dict]:
    return {c["mu"]: c for c in stored["cases"]}


def test_fixture_covers_every_mu(stored: dict) -> None:
    assert [c["mu"] for c in stored["cases"]] == list(MUS)


@pytest.mark.parametrize("mu", (0.25, 4.0))
def test_fixture_is_reproducible(stored: dict, mu: float) -> None:
    fresh, old = cycle(mu), cases(stored)[mu]
    for key in ("period", "amplitude", "yMax"):
        assert fresh[key] == pytest.approx(old[key], rel=1e-10)


def test_every_cycle_has_settled(stored: dict) -> None:
    # The last two periods agree: what is measured is the cycle, not the approach to it.
    for c in stored["cases"]:
        assert c["settled"] <= 1e-8 * c["period"], c["mu"]
        assert c["cycles"] >= 10


@pytest.mark.parametrize("mu", (0.5, 4.0))
def test_an_implicit_integrator_finds_the_same_cycle(stored: dict, mu: float) -> None:
    radau, ref = cycle_by_radau(mu), cases(stored)[mu]
    assert radau["period"] == pytest.approx(ref["period"], rel=1e-9)
    assert radau["amplitude"] == pytest.approx(ref["amplitude"], rel=1e-9)


def test_small_mu_matches_averaging(stored: dict) -> None:
    # Lesson 2: amplitude 2 and period 2 pi, with the period growing as 2 pi (1 + mu^2/16).
    for mu, c in cases(stored).items():
        if mu > 0.5:
            continue
        assert abs(c["amplitude"] - 2.0) <= mu**2 / 50
        assert abs(c["period"] - 2.0 * np.pi * (1.0 + mu**2 / 16.0)) <= 2.0 * np.pi * mu**4 / 300.0


def test_amplitude_stays_near_two(stored: dict) -> None:
    for c in stored["cases"]:
        assert 2.0 < c["amplitude"] < 2.03


def test_large_mu_period_approaches_the_relaxation_slope(stored: dict) -> None:
    # Lesson 3: T ~ (3 - 2 ln 2) mu for large mu. The ratio T/mu falls toward that slope from above.
    slope = 3.0 - 2.0 * np.log(2.0)
    big = [(mu, c["period"] / mu) for mu, c in cases(stored).items() if mu >= 1.0]
    ratios = [r for _, r in big]
    assert all(a > b for a, b in zip(ratios, ratios[1:]))
    assert all(r > slope for r in ratios)
    assert cases(stored)[10.0]["period"] / 10.0 < 1.2 * slope


def test_period_grows_with_mu(stored: dict) -> None:
    periods = [c["period"] for c in stored["cases"]]
    assert all(a < b for a, b in zip(periods, periods[1:]))
