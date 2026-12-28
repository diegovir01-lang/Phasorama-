"""Checks the friction-track references against what the lessons derive: E + Q kept while friction turns E into heat,
the work -mu m g L of a rough patch, the stopping distance v0^2 / (2 mu g) whatever the mass, the distance h / mu after
a smooth slide and k X^2 / (2 mu m g) after a spring, friction holding the car where tan(alpha) <= mu, and a car that
would cross a hill without friction turning back with it."""

from __future__ import annotations

import json
import math

import pytest

from phasorama_science.friction_track import G, GRID, PRESETS, build, height, measure, slope, symbolic
from phasorama_science.references import _close, path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("friction-track-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)["dop853"]


def params(name: str) -> dict:
    return next(p for n, p in PRESETS if n == name)


def kinds(m: dict, kind: str) -> list[dict]:
    return [e for e in m["events"] if e["kind"] == kind]


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_symbolic_derivations_hold() -> None:
    assert all(symbolic().values())


@pytest.mark.parametrize("p", [p for _n, p in PRESETS] + GRID)
def test_the_energy_and_the_heat_add_up(p: dict) -> None:
    """DOP853 integrates the law and the heat, not the energy: E + Q at the end is E at the start, and Q never falls."""
    m = measure(p)
    scale = max(1.0, abs(m["E0"]), 0.5 * p["m"] * max([abs(s[2]) for s in m["samples"]] + [abs(p["v0"])]) ** 2)
    assert abs(m["E"] + m["final"][3] - m["E0"]) <= 1e-9 * scale
    qs = [s[3] for s in m["samples"]] + [e["Q"] for e in m["events"]]
    assert all(q >= -1e-12 for q in qs)
    assert all(b >= a - 1e-10 * scale for a, b in zip([s[3] for s in m["samples"]], [s[3] for s in m["samples"]][1:]))
    if p["mu"] == 0:
        assert m["final"][3] == 0.0


def test_the_lessons_numbers(stored: dict) -> None:
    patch = preset(stored, "patch")
    leave = kinds(patch, "smooth")[0]
    assert leave["Q"] == pytest.approx(0.2 * G * 4, abs=1e-10)
    assert leave["v"] == pytest.approx(math.sqrt(36 - 2 * 0.2 * G * 4), abs=1e-10)
    stop = preset(stored, "stop")
    assert stop["stop"]["x"] == pytest.approx(36 / (2 * 0.3 * G), abs=1e-10)
    assert stop["stop"]["time"] == pytest.approx(6 / (0.3 * G), abs=1e-10)
    slide = preset(stored, "slide")
    assert slide["stop"]["x"] == pytest.approx(6 + 2 / 0.4, abs=1e-10)
    launch = preset(stored, "launch")
    assert launch["stop"]["x"] == pytest.approx(20 / (0.25 * G), abs=1e-10)
    rough = preset(stored, "rough")
    assert kinds(rough, "pass")[0]["v"] < math.sqrt(2 * G * 5)
    assert -slope(params("stick"), 0.6) < 0.3 and -slope(params("slip"), 0.6) > 0.1
    assert preset(stored, "stick")["final"] == [3.0, 0.6, 0.0, 0.0] and preset(stored, "stick")["stop"]["time"] == 0.0
    assert preset(stored, "slip")["exit"]["side"] == "right"
    hill = preset(stored, "hill")
    assert math.sqrt(2 * G * 4) < 9 and hill["exit"]["side"] == "left"
    assert height(params("hill"), kinds(hill, "turn")[0]["x"]) < 4
    valley = preset(stored, "valley")
    heights = [height(params("valley"), e["x"]) for e in kinds(valley, "turn")]
    assert all(b < a for a, b in zip(heights, heights[1:]))
    assert abs(valley["stop"]["x"] - 6) < 0.5
    smooth = preset(stored, "smooth")
    assert height(params("smooth"), kinds(smooth, "turn")[0]["x"]) == pytest.approx(5.0, abs=1e-10)


def test_grid_covers_the_cases(stored: dict) -> None:
    ms = [g["dop853"] for g in stored["grid"]]
    assert len(GRID) == 60
    found = {e["kind"] for m in ms for e in m["events"]}
    assert found == {"turn", "pass", "touch", "leave", "rough", "smooth", "stop"}
    assert any(m["exit"] and m["exit"]["side"] == "left" for m in ms) and any(m["exit"] and m["exit"]["side"] == "right" for m in ms)
