"""Checks the Lorenz references: equilibria, eigenvalues, the Hopf value and the divergence of nearby starts."""

from __future__ import annotations

import json

import numpy as np
import pytest

from phasorama_science.eigen import lorenz_jacobian, sorted_eigvals
from phasorama_science.lorenz import PARAMS, build_divergence, build_equilibria, hopf_rho, separation_rate, solve_divergence
from phasorama_science.references import path_for, scaled_error, solve
from phasorama_science.systems import SYSTEMS, lorenz


def load(name: str) -> dict:
    return json.loads(path_for(name).read_text())


def test_short_horizon_reference_agrees_with_radau() -> None:
    radau = solve(SYSTEMS["lorenz"], method="Radau", rtol=1e-12, atol=1e-12)
    assert scaled_error(np.array(load("lorenz")["states"]), radau) <= 1e-10


def test_equilibria_fixture_is_reproducible() -> None:
    stored, fresh = load("lorenz-equilibria"), build_equilibria()
    assert [(c["sigma"], c["rho"], c["beta"], c["id"], c["point"]) for c in stored["cases"]] == [
        (c["sigma"], c["rho"], c["beta"], c["id"], c["point"]) for c in fresh["cases"]
    ]
    for old, new in zip(stored["cases"], fresh["cases"], strict=True):
        a, b = np.array(old["eig"]), np.array(new["eig"])
        assert float(np.max(np.abs(a - b))) <= 1e-13 * max(1.0, float(np.max(np.abs(a))))


def test_equilibria_are_zeros_of_the_vector_field() -> None:
    for c in load("lorenz-equilibria")["cases"]:
        f = lorenz(c["sigma"], c["rho"], c["beta"])
        scale = max(1.0, *(abs(v) for v in c["point"])) ** 2
        assert np.max(np.abs(f(0.0, np.array(c["point"])))) <= 1e-12 * scale


def test_eigenvalues_are_roots_of_the_characteristic_polynomial() -> None:
    for c in load("lorenz-equilibria")["cases"]:
        coeffs = np.poly(lorenz_jacobian(*c["point"], c["sigma"], c["rho"], c["beta"]))
        scale = max(1.0, max(abs(complex(*z)) for z in c["eig"])) ** 3
        for re, im in c["eig"]:
            assert abs(np.polyval(coeffs, complex(re, im))) <= 1e-9 * scale


@pytest.mark.parametrize(("sigma", "beta"), [p for p in PARAMS if hopf_rho(*p) is not None])
def test_c_plus_loses_stability_at_the_hopf_value(sigma: float, beta: float) -> None:
    rho_h = hopf_rho(sigma, beta)
    assert rho_h is not None

    def pair_real_part(rho: float) -> float:
        c = np.sqrt(beta * (rho - 1.0))
        eig = sorted_eigvals(lorenz_jacobian(c, c, rho - 1.0, sigma, rho, beta))
        return max(re for re, im in eig if im != 0.0)

    assert pair_real_part(rho_h * (1 - 1e-6)) < 0 < pair_real_part(rho_h * (1 + 1e-6))
    assert abs(pair_real_part(rho_h)) < 1e-9


def test_without_hopf_c_plus_stays_stable() -> None:
    sigma, beta = 3.0, 3.0  # sigma <= beta + 1
    assert hopf_rho(sigma, beta) is None
    for rho in (2.0, 28.0, 99.6):
        c = np.sqrt(beta * (rho - 1.0))
        assert max(re for re, _ in sorted_eigvals(lorenz_jacobian(c, c, rho - 1.0, sigma, rho, beta))) < 0


def test_divergence_reference_is_reproducible_and_agrees_with_radau() -> None:
    stored = load("lorenz-divergence")
    assert abs(build_divergence()["rate"] - stored["rate"]) <= 1e-6 * stored["rate"]
    times, radau = solve_divergence("Radau")
    d = np.array(stored["separation"])
    early = d < stored["rateCeiling"]
    assert np.max(np.abs(radau[early] - d[early]) / d[early]) < 1e-3
    assert abs(separation_rate(times, radau) - stored["rate"]) <= 1e-4 * stored["rate"]


def test_the_butterfly_preset_diverges_within_its_run() -> None:
    stored = load("lorenz-divergence")
    assert stored["separation"][0] == pytest.approx(1e-9, rel=1e-6)
    assert stored["rate"] > 0
    assert 5.0 < stored["firstAboveOne"] < 35.0
