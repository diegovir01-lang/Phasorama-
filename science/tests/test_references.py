"""Checks that the committed reference fixtures are themselves trustworthy."""

from __future__ import annotations

import json

import numpy as np
import pytest

from phasorama_science.references import build, path_for, scaled_error, solve
from phasorama_science.systems import SYSTEMS, damped_oscillator_exact


def load(system_id: str) -> dict:
    return json.loads(path_for(system_id).read_text())


@pytest.mark.parametrize("system_id", sorted(SYSTEMS))
def test_fixture_matches_definition(system_id: str) -> None:
    system = SYSTEMS[system_id]
    data = load(system_id)
    assert data["params"] == system.params
    assert data["initial"] == list(system.initial)
    assert (data["dt"], data["substeps"], data["frames"]) == (system.dt, system.substeps, system.frames)
    assert data["times"] == system.times().tolist()
    assert len(data["states"]) == system.frames + 1


@pytest.mark.parametrize("system_id", sorted(SYSTEMS))
def test_fixture_is_reproducible(system_id: str) -> None:
    regenerated = np.array(build(SYSTEMS[system_id])["states"])
    assert scaled_error(regenerated, np.array(load(system_id)["states"])) <= 1e-11


def test_damped_oscillator_reference_matches_closed_form() -> None:
    system = SYSTEMS["damped-oscillator"]
    p = system.params
    exact = damped_oscillator_exact(p["omega"], p["zeta"], *system.initial, system.times())
    assert scaled_error(np.array(load(system.id)["states"]), exact) <= 1e-11


def test_van_der_pol_reference_agrees_with_an_independent_method() -> None:
    # No closed form: compare with an implicit method (Radau) at the same tolerance.
    system = SYSTEMS["van-der-pol"]
    radau = solve(system, method="Radau", rtol=1e-12, atol=1e-12)
    assert scaled_error(np.array(load(system.id)["states"]), radau) <= 1e-10


def test_closed_form_satisfies_the_equation() -> None:
    # Guards the closed form itself: x'' + 2 zeta omega x' + omega^2 x = 0, checked by finite differences.
    omega, zeta = 2.0, 0.1
    t = np.linspace(0.5, 4.5, 9)
    h = 1e-4
    x = lambda tt: damped_oscillator_exact(omega, zeta, 1.0, 0.0, tt)[:, 0]  # noqa: E731
    d1 = (x(t + h) - x(t - h)) / (2 * h)
    d2 = (x(t + h) - 2 * x(t) + x(t - h)) / (h * h)
    assert np.max(np.abs(d2 + 2 * zeta * omega * d1 + omega**2 * x(t))) < 1e-5
