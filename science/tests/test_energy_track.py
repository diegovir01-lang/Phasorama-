"""Checks the energy-track references against what the lessons derive: E = K + U_g + U_e kept along any track, the speed
sqrt(2 g h) at the bottom whatever the shape or the mass, the height v^2 / (2 g) reached, the spring's k x^2 / 2 and the
speed it gives, the compression sqrt(2 m g h / k), and a car trapped below a hill or carried over it."""

from __future__ import annotations

import json
import math

import pytest

from phasorama_science.energy_track import G, GRID, PRESETS, build, height, measure, symbolic
from phasorama_science.references import _close, path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("energy-track-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)["dop853"]


def params(name: str) -> dict:
    return next(p for n, p in PRESETS if n == name)


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_symbolic_derivations_hold() -> None:
    assert all(symbolic().values())


@pytest.mark.parametrize("p", [p for _n, p in PRESETS] + GRID)
def test_the_energy_is_kept(p: dict) -> None:
    """DOP853 integrates the law along the track, not the energy: E at the end is E at the start."""
    m = measure(p)
    scale = max(1.0, abs(m["E0"]), 0.5 * p["m"] * max(abs(s[2]) for s in m["samples"]) ** 2)
    assert abs(m["E"] - m["E0"]) <= 1e-10 * scale
    for t in m["turns"]:
        if t["x"] >= 0:
            assert p["m"] * G * (height(p, t["x"]) - p["href"]) == pytest.approx(m["E0"], abs=1e-8 * scale)


def test_the_lessons_numbers(stored: dict) -> None:
    v5 = math.sqrt(2 * G * 5)
    for name in ("slide", "drop", "valley"):
        assert abs(preset(stored, name)["passes"][0]["v"]) == pytest.approx(v5, abs=1e-10)
    assert preset(stored, "drop")["passes"][0]["time"] < preset(stored, "slide")["passes"][0]["time"]
    valley = preset(stored, "valley")
    assert valley["turns"][0]["x"] == pytest.approx(9.0, abs=1e-10)
    zero = preset(stored, "zero")
    assert zero["final"] == pytest.approx(valley["final"], abs=1e-12) and zero["E0"] == pytest.approx(0.0, abs=1e-12)
    climb = preset(stored, "climb")
    assert height(params("climb"), climb["turns"][0]["x"]) == pytest.approx(36 / (2 * G), abs=1e-10)
    assert climb["exit"]["side"] == "left" and abs(climb["exit"]["v"]) == pytest.approx(6.0, abs=1e-10)
    launch = preset(stored, "launch")
    assert launch["leaves"][0]["v"] == pytest.approx(math.sqrt(40), abs=1e-10)
    assert launch["leaves"][0]["time"] == pytest.approx(math.pi / 2 * math.sqrt(1 / 1000), abs=1e-12)
    launchup = preset(stored, "launchup")
    assert height(params("launchup"), launchup["turns"][0]["x"]) == pytest.approx(20 / G, abs=1e-10)
    bounce = preset(stored, "bounce")
    assert bounce["compression"] == pytest.approx(math.sqrt(2 * G * 2 / 200), abs=1e-10)
    trapped = preset(stored, "trapped")
    assert all(height(params("trapped"), t["x"]) == pytest.approx(100 / (2 * G), abs=1e-10) for t in trapped["turns"])
    over = preset(stored, "over")
    hill = next(e for e in over["passes"] if e["x"] == 6)
    assert hill["v"] == pytest.approx(math.sqrt(144 - 2 * G * 6), abs=1e-10)
    perch = preset(stored, "perch")
    assert perch["final"] == [4.0, 6.0, 0.0] and perch["turns"] == [] and perch["passes"] == []


def test_grid_covers_the_cases(stored: dict) -> None:
    ms = [g["dop853"] for g in stored["grid"]]
    assert len(GRID) == 60
    assert any(m["turns"] for m in ms) and any(m["passes"] for m in ms) and any(m["touches"] for m in ms)
    assert any(m["exit"] and m["exit"]["side"] == "left" for m in ms) and any(m["exit"] and m["exit"]["side"] == "right" for m in ms)
    assert any(m["exit"] is None for m in ms)
