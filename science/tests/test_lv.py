"""Checks the Lotka-Volterra references: reproducible, confirmed by a second integrator, and in agreement with
what the lessons derive (averages, conserved quantity, small-oscillation period, the logistic decay of V)."""

from __future__ import annotations

import json

import numpy as np
import pytest
from scipy.integrate import solve_ivp

from phasorama_science.lv import CASES, conserved, cycle, cycle_by_radau, equilibrium, small_period
from phasorama_science.references import path_for, solve
from phasorama_science.systems import SYSTEMS


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("lotka-volterra-cycle").read_text())


def test_fixture_covers_every_case(stored: dict) -> None:
    assert [(c["params"], tuple(c["start"])) for c in stored["cases"]] == [(p, s) for p, s in CASES]


@pytest.mark.parametrize("index", (1, 6, 9))
def test_fixture_is_reproducible(stored: dict, index: int) -> None:
    p, start = CASES[index]
    fresh, old = cycle(p, start), stored["cases"][index]
    for key in ("period", "lag", "meanX", "meanY", "xMin", "yMax"):
        assert fresh[key] == pytest.approx(old[key], rel=1e-10)


@pytest.mark.parametrize("index", (1, 6, 9))
def test_radau_agrees(stored: dict, index: int) -> None:
    p, start = CASES[index]
    other, old = cycle_by_radau(p, start), stored["cases"][index]
    for key in ("period", "lag", "meanX", "meanY", "xMin", "yMax"):
        assert other[key] == pytest.approx(old[key], rel=1e-8), key


def test_orbits_close_and_v_is_constant(stored: dict) -> None:
    for c in stored["cases"]:
        assert c["cycles"] >= 10
        assert c["periodSpread"] <= 1e-9 * c["period"]
        assert c["vDrift"] <= 1e-9


def test_averages_over_a_period_are_the_equilibrium(stored: dict) -> None:
    # (ln x)' = (alpha - f) - beta y integrates to zero over a period, so <y> = (alpha - f)/beta; likewise <x>.
    for c in stored["cases"]:
        xs, ys = equilibrium(c["params"])
        assert c["meanX"] == pytest.approx(xs, rel=1e-10)
        assert c["meanY"] == pytest.approx(ys, rel=1e-10)


def test_period_tends_to_the_linear_one_and_grows_with_the_orbit(stored: dict) -> None:
    base = [c for c in stored["cases"] if c["params"]["fishing"] == 0.0]
    periods = [c["period"] for c in base]
    assert periods == sorted(periods)
    t0 = small_period(base[0]["params"])
    assert t0 == pytest.approx(2.0 * np.pi)
    # The smallest orbit (5 % out) is within 0.03 %, the next (10 % out) within 0.1 %.
    assert abs(base[0]["period"] / t0 - 1) < 3e-4
    assert abs(base[1]["period"] / t0 - 1) < 1e-3
    assert base[-1]["period"] > 1.2 * t0


def test_the_extremes_lie_on_the_same_level_of_v(stored: dict) -> None:
    for c in stored["cases"]:
        p = c["params"]
        xs, ys = equilibrium(p)
        for x, y in ((c["xMin"], ys), (c["xMax"], ys), (xs, c["yMin"]), (xs, c["yMax"])):
            assert conserved(p, x, y) == pytest.approx(c["V"], abs=1e-10)


def test_logistic_v_falls_by_the_integral_of_the_crowding_term() -> None:
    # dV/dt = -(alpha delta / K)(x - x*)^2: integrate it alongside the orbit and compare with V's actual change.
    system = SYSTEMS["lotka-volterra-logistic"]
    p = system.params
    a, b, g, d, K = p["alpha"], p["beta"], p["gamma"], p["delta"], p["capacity"]
    xs = g / d
    ys = a * (1 - xs / K) / b

    def f(_t: float, u: np.ndarray) -> list[float]:
        x, y = u[0], u[1]
        return [x * (a - a * x / K - b * y), y * (d * x - g), -(a * d / K) * (x - xs) ** 2]

    T = system.frames * system.substeps * system.dt
    sol = solve_ivp(f, (0.0, T), [*system.initial, 0.0], method="DOP853", rtol=1e-12, atol=1e-12)
    x, y, lost = sol.y[0, -1], sol.y[1, -1], sol.y[2, -1]
    V = lambda x, y: d * (x - xs * np.log(x)) + b * (y - ys * np.log(y))  # noqa: E731
    assert V(x, y) - V(*system.initial) == pytest.approx(lost, rel=1e-9)
    states = solve(system)
    v = V(states[:, 0], states[:, 1])
    assert np.all(np.diff(v) <= 1e-12)
    assert abs(states[-1, 0] - xs) < 0.01 and abs(states[-1, 1] - ys) < 0.01
