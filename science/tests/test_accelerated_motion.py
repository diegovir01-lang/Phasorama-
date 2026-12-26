"""Checks the accelerated-motion references against what the lessons derive: x = x0 + v0 t + a t^2/2, v^2 = v0^2 + 2a dx,
the average velocity, braking with and without a reaction time, turning back, a fall, and the chase."""

from __future__ import annotations

import json
import math

import pytest

from phasorama_science.accelerated_motion import GRID, PRESETS, build, measure, symbolic
from phasorama_science.references import _close, path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("accelerated-motion-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)["dop853"]


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_symbolic_derivations_hold() -> None:
    assert all(symbolic().values())


@pytest.mark.parametrize("name,p", PRESETS)
def test_every_sample_follows_the_formulas(name: str, p: dict) -> None:
    """Without a reaction time, a stop or a turn inside the run, x and v are the formulas at every sample."""
    m = measure(p)
    for t, xa, va, xb, vb in m["samples"]:
        if p["reaction"] == 0 and m["stopA"] is None:
            assert xa == pytest.approx(p["x0"] + p["v0"] * t + 0.5 * p["a"] * t * t, abs=1e-9)
            assert va == pytest.approx(p["v0"] + p["a"] * t, abs=1e-9)
        if p["second"]:
            assert xb == pytest.approx(p["xB"] + p["vB"] * t + 0.5 * p["aB"] * t * t, abs=1e-9)


def test_the_lessons_numbers(stored: dict) -> None:
    start = preset(stored, "start")
    assert start["final"][1:3] == pytest.approx([100.0, 20.0], abs=1e-9)
    moving = preset(stored, "moving")
    # The area under v(t): a trapezoid of sides 10 and 22 m/s over 8 s.
    assert moving["final"][1] == pytest.approx((10 + 22) / 2 * 8, abs=1e-9)
    brake = preset(stored, "brake")
    assert brake["stopA"]["time"] == pytest.approx(4.0, abs=1e-9) and brake["stopA"]["x"] == pytest.approx(40.0, abs=1e-9)
    reaction = preset(stored, "reaction")
    assert reaction["stopA"]["x"] == pytest.approx(25 * 1 + 25**2 / 10, abs=1e-9)
    ramp = preset(stored, "ramp")
    assert ramp["turnA"]["time"] == pytest.approx(3.0, abs=1e-9) and ramp["turnA"]["x"] == pytest.approx(9.0, abs=1e-9)
    assert ramp["endReason"] == "ground" and ramp["end"] == pytest.approx(6.0, abs=1e-9)
    drop = preset(stored, "drop")
    assert drop["end"] == pytest.approx(math.sqrt(2 * 45 / 9.81), abs=1e-9)
    assert drop["final"][2] == pytest.approx(-math.sqrt(2 * 9.81 * 45), abs=1e-9)
    throw = preset(stored, "throw")
    assert throw["turnA"]["x"] == pytest.approx(15**2 / (2 * 9.81), abs=1e-9)
    assert throw["end"] == pytest.approx(2 * 15 / 9.81, abs=1e-9)
    chase = preset(stored, "chase")
    assert chase["meetings"][0]["time"] == pytest.approx(16.0, abs=1e-9) and chase["meetings"][0]["x"] == pytest.approx(384.0, abs=1e-8)
    assert chase["equalSpeeds"][0]["time"] == pytest.approx(8.0, abs=1e-9) and chase["equalSpeeds"][0]["gap"] == pytest.approx(96.0, abs=1e-8)


def test_odd_numbers_from_rest(stored: dict) -> None:
    samples = preset(stored, "start")["samples"]
    at = {round(s[0], 6): s[1] for s in samples}
    steps = [at[float(n + 1)] - at[float(n)] for n in range(9)]
    assert steps == pytest.approx([1, 3, 5, 7, 9, 11, 13, 15, 17], abs=1e-9)


def test_timeless_relation_on_the_grid(stored: dict) -> None:
    """v^2 = v0^2 + 2 a (x - x0) at the end of every random run in which A accelerated all along."""
    checked = 0
    for g in stored["grid"]:
        p, m = g["params"], g["dop853"]
        if p["reaction"] == 0 and m["stopA"] is None:
            x, v = m["final"][1], m["final"][2]
            assert v * v == pytest.approx(p["v0"] ** 2 + 2 * p["a"] * (x - p["x0"]), abs=1e-7)
            checked += 1
    assert checked >= 10


def test_grid_covers_the_cases(stored: dict) -> None:
    ms = [g["dop853"] for g in stored["grid"]]
    assert len(GRID) == 60
    assert any(m["endReason"] == "ground" for m in ms) and any(m["endReason"] == "time" for m in ms)
    assert any(m["stopA"] for m in ms) and any(m["turnA"] for m in ms) and any(m["meetings"] for m in ms) and any(m["equalSpeeds"] for m in ms)
