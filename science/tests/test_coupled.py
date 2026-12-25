"""Checks the coupled-oscillator references against what the lessons derive: the modes at w0 and sqrt(w0^2 + 2 kappa)
with shapes (1, 1) and (1, -1), each mode's energy constant while the masses trade theirs, the whole swing passing from
mass 1 to mass 2 in pi/(w2 - w1), and under a drive two resonances with mass 1 standing still at sqrt(w0^2 + kappa)."""

from __future__ import annotations

import json
import math

import numpy as np
import pytest

from phasorama_science.coupled import PRESETS, build, by_radau, steady
from phasorama_science.references import _close, path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("coupled-oscillators-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_the_algebra_the_lessons_state(stored: dict) -> None:
    s = stored["symbolic"]
    assert s["eigenvalues"] == ["omega0**2", "2*kappa + omega0**2"]
    assert s["shapes"] == {"0": ["1", "1"], "2*kappa": ["1", "-1"]}
    assert s["normalDecouples"] and s["energyIsSumOfModes"] and s["beatIdentity"]
    assert s["antiresonance"] == ["sqrt(kappa + omega0**2)"]


def test_modes_on_the_whole_grid(stored: dict) -> None:
    for case in stored["grid"]:
        w0, kappa = case["omega0"], case["kappa"]
        m1, m2 = case["modes"]
        assert m1["omega"] == pytest.approx(w0, rel=1e-14)
        assert m2["omega"] == pytest.approx(math.sqrt(w0 * w0 + 2 * kappa), rel=1e-14)
        if kappa > 0:
            assert m1["shape"] == pytest.approx([1.0, 1.0], abs=1e-12)
            assert m2["shape"] == pytest.approx([1.0, -1.0], abs=1e-12)


def test_pure_modes_keep_their_shape_and_frequency(stored: dict) -> None:
    for name, mode in (("together", 0), ("opposite", 1)):
        p = preset(stored, name)
        w = p["modes"][mode]["omega"]
        for mass in ("mass1", "mass2"):
            assert p["run"][mass]["period"] == pytest.approx(2 * math.pi / w, rel=1e-10)
            assert p["run"][mass]["amplitude"] == pytest.approx(0.8, rel=1e-10)
        # All the energy in one mode, none in the other, for the whole run.
        assert min(p["run"]["modeEnergy"]) == 0.0
        assert max(p["run"]["modeDrift"]) < 1e-9


def test_the_modes_do_not_trade_energy_while_the_masses_do(stored: dict) -> None:
    for name in ("exchange", "mixed"):
        p = preset(stored, name)
        e1, e2 = p["run"]["modeEnergy"]
        assert e1 > 0 and e2 > 0
        assert max(p["run"]["modeDrift"]) < 1e-9 * (e1 + e2)
    ex = preset(stored, "exchange")["run"]["atTransfer"]
    # After pi/(w2 - w1) = 5 pi s, mass 1 is still and the energy is in mass 2 and the coupling spring.
    assert ex["time"] == pytest.approx(5 * math.pi, rel=1e-12)
    assert ex["mass1"] < 1e-12
    assert ex["mass2"] + ex["coupling"] == pytest.approx(1.0, rel=1e-10)


def test_steady_swings_against_the_modes_formula(stored: dict) -> None:
    r = stored["response"]
    p = r["params"]
    w1 = p["omega0"]
    w2 = math.sqrt(p["omega0"] ** 2 + 2 * p["kappa"])
    for case in r["cases"]:
        w = case["omega"]
        q1 = (p["force"] / 2) / complex(w1 * w1 - w * w, p["gamma"] * w)
        q2 = (p["force"] / 2) / complex(w2 * w2 - w * w, p["gamma"] * w)
        for z, swing in zip((q1 + q2, q1 - q2), case["swings"]):
            assert swing["amplitude"] == pytest.approx(abs(z), rel=1e-12)
            assert swing["phase"] == pytest.approx((-np.angle(z)) % (2 * math.pi), abs=1e-12)


def test_two_resonances_and_mass_one_still_between_them(stored: dict) -> None:
    r = stored["response"]
    a1 = [c["swings"][0]["amplitude"] for c in r["cases"]]
    w = [c["omega"] for c in r["cases"]]
    peaks = [w[i] for i in range(1, len(a1) - 1) if a1[i] > a1[i - 1] and a1[i] > a1[i + 1]]
    assert peaks == [2.0, 3.0]
    p = dict(r["params"])
    wa = math.sqrt(p["omega0"] ** 2 + p["kappa"])
    # Without damping mass 1 stands exactly still at sqrt(w0^2 + kappa).
    undamped = steady({**p, "gamma": 0.0}, wa)
    assert undamped[0]["amplitude"] < 1e-15
    assert undamped[1]["amplitude"] == pytest.approx(p["force"] / p["kappa"], rel=1e-12)


def test_driven_runs_settle_into_the_steady_swing(stored: dict) -> None:
    for name in ("first", "second", "absorber"):
        p = preset(stored, name)
        T = 2 * math.pi / p["params"]["omega"]
        for i, mass in enumerate(("mass1", "mass2")):
            assert p["long"][mass]["amplitude"] == pytest.approx(p["steady"][i]["amplitude"], rel=1e-9)
            assert p["long"][mass]["period"] == pytest.approx(T, rel=1e-9)
            # After 60 s, e^-6 of the transient is left, a few thousandths: the run's own measurement is that close.
            assert p["run"][mass]["amplitude"] == pytest.approx(p["steady"][i]["amplitude"], abs=0.002)


@pytest.mark.parametrize("name", ["exchange", "absorber"])
def test_an_implicit_method_measures_the_same_runs(stored: dict, name: str) -> None:
    radau = by_radau(name)
    dop = preset(stored, name)["run"]
    for mass in ("mass1", "mass2"):
        assert radau[mass]["maxima"] == dop[mass]["maxima"]
        assert radau[mass]["period"] == pytest.approx(dop[mass]["period"], rel=1e-8)
        assert radau[mass]["amplitude"] == pytest.approx(dop[mass]["amplitude"], rel=1e-8, abs=1e-10)


def test_presets_match_the_simulation_module() -> None:
    names = [p[0] for p in PRESETS]
    assert names == ["exchange", "together", "opposite", "mixed", "first", "second", "absorber"]
