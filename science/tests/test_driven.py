"""Checks the driven oscillator references: reproducible, confirmed by a second integrator, and in agreement with
what the lessons derive (the steady amplitude and lag, the power balance, the half-power width, the peak)."""

from __future__ import annotations

import json

import numpy as np
import pytest

from phasorama_science.driven import CASES, driven_by_radau, half_power_points, measure, steady
from phasorama_science.references import path_for, solve
from phasorama_science.systems import SYSTEMS


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("driven-oscillator-response").read_text())


def test_fixture_covers_every_case(stored: dict) -> None:
    assert [(c["params"], c["duration"]) for c in stored["cases"]] == [(p, d) for p, d in CASES]


@pytest.mark.parametrize("index", (0, 2, 7))
def test_fixture_is_reproducible(stored: dict, index: int) -> None:
    p, duration = CASES[index]
    fresh, old = measure(p, duration), stored["cases"][index]["run"]
    for key in ("period", "amplitude", "phase"):
        assert fresh[key] == pytest.approx(old[key], rel=1e-10)


@pytest.mark.parametrize("index", (0, 2, 7))
def test_radau_agrees(stored: dict, index: int) -> None:
    p, duration = CASES[index]
    other, old = driven_by_radau(p, duration), stored["cases"][index]["run"]
    for key in ("period", "amplitude", "phase"):
        assert other[key] == pytest.approx(old[key], rel=1e-7, abs=1e-9), key


def test_long_runs_settle_on_the_steady_amplitude_and_lag(stored: dict) -> None:
    # After 60/gamma the transient is below e^-30 of its size: what is left is x = A cos(omega t - phi).
    for c in stored["cases"]:
        p, long = c["params"], c["long"]
        amplitude, phase = steady(p)
        assert long["period"] == pytest.approx(2 * np.pi / p["omega"], rel=1e-9)
        assert long["amplitude"] == pytest.approx(amplitude, rel=1e-9)
        assert long["phase"] == pytest.approx(phase, abs=1e-8)


def test_the_drive_puts_in_what_the_damping_takes_out(stored: dict) -> None:
    for c in stored["cases"]:
        p, long = c["params"], c["long"]
        amplitude, _ = steady(p)
        expected = 0.5 * p["gamma"] * p["omega"] ** 2 * amplitude**2
        assert long["powerIn"] == pytest.approx(expected, rel=1e-9)
        assert long["powerOut"] == pytest.approx(expected, rel=1e-9)


def test_power_halves_gamma_apart_and_peaks_at_omega0(stored: dict) -> None:
    p0 = {"omega0": 2.0, "gamma": 0.4, "force": 1.0}
    lo, hi = half_power_points(2.0, 0.4)
    assert hi - lo == pytest.approx(0.4, rel=1e-14)
    power = {c["params"]["omega"]: c["long"]["powerIn"] for c in stored["cases"] if c["params"]["gamma"] == 0.4 and c["duration"] == 60.0}
    top = power[2.0]
    assert top == pytest.approx(p0["force"] ** 2 / (2 * p0["gamma"]), rel=1e-9)
    assert power[lo] == pytest.approx(top / 2, rel=1e-9)
    assert power[hi] == pytest.approx(top / 2, rel=1e-9)
    assert all(v < top for w, v in power.items() if w != 2.0)
    # At the half-power points the lag is exactly 45 and 135 degrees.
    lags = {c["params"]["omega"]: c["long"]["phase"] for c in stored["cases"] if c["params"]["gamma"] == 0.4 and c["duration"] == 60.0}
    assert lags[lo] == pytest.approx(np.pi / 4, abs=1e-8)
    assert lags[hi] == pytest.approx(3 * np.pi / 4, abs=1e-8)


def test_amplitude_peaks_below_omega0(stored: dict) -> None:
    # Q = 10: the peak sits at sqrt(omega0^2 - gamma^2/2) = 1.99499..., higher than both neighbours and than omega0.
    near = {round(c["params"]["omega"], 6): c["long"]["amplitude"] for c in stored["cases"] if c["params"]["gamma"] == 0.2 and c["duration"] == 80.0}
    peak = round(float(np.sqrt(4.0 - 0.02)), 6)
    assert near[peak] > max(near[1.98], near[2.01])
    assert near[peak] == pytest.approx(1.0 / (0.2 * np.sqrt(4.0 - 0.01)), rel=1e-9)
    # And slightly above the amplitude at omega0 itself, F/(gamma omega0) = 2.5.
    assert near[peak] > 2.5


def test_runs_still_carry_their_transient(stored: dict) -> None:
    # The beats preset ends with the transient far from dead (gamma = 0.05 over 80 s leaves e^-2 of it); the others
    # have nearly settled. The laboratory compares its own measurement with these run values, not with theory.
    by_gamma = {c["params"]["gamma"]: c for c in stored["cases"][:4]}
    beats = by_gamma[0.05]
    assert abs(beats["run"]["amplitude"] - beats["theory"]["amplitude"]) > 0.05
    for c in stored["cases"][:4]:
        if c["params"]["gamma"] >= 0.2:
            assert c["run"]["amplitude"] == pytest.approx(c["theory"]["amplitude"], rel=5e-3)


def test_trajectory_references_match_the_closed_form() -> None:
    # x = x_p + transient, with x_p the steady swing and the transient e^{At}(u0 - u_p(0)) from the free oscillator.
    for system_id in ("driven-oscillator", "driven-oscillator-beats"):
        system = SYSTEMS[system_id]
        p = system.params
        ref = solve(system)
        t = system.times()
        amplitude, phase = steady(p)
        w0, g, w = p["omega0"], p["gamma"], p["omega"]
        wd = np.sqrt(w0 * w0 - g * g / 4)
        # From rest: transient starts at -u_p(0) = (-A cos phi, -A w sin phi).
        x0 = -amplitude * np.cos(phase)
        v0 = -amplitude * w * np.sin(phase)
        e = np.exp(-g * t / 2)
        xh = e * (x0 * np.cos(wd * t) + (v0 + g / 2 * x0) / wd * np.sin(wd * t))
        x = amplitude * np.cos(w * t - phase) + xh
        assert float(np.max(np.abs(ref[:, 0] - x)) / np.max(np.abs(x))) <= 1e-10
