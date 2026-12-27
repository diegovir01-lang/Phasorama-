"""Checks the newton-block references against what the lessons derive: constant velocity with no net force, a = F/m,
a push's lasting velocity F T / m, the stopping distance v0^2 / (2 mu_k g), static friction up to mu_s N, and the slope."""

from __future__ import annotations

import json
import math

import pytest

from phasorama_science.newton_block import G, GRID, PRESETS, build, measure, symbolic
from phasorama_science.references import _close, path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("newton-block-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)["dop853"]


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_symbolic_derivations_hold() -> None:
    assert all(symbolic().values())


@pytest.mark.parametrize("name,p", PRESETS)
def test_newtons_second_law_holds_at_the_end(name: str, p: dict) -> None:
    """m a is the sum of the forces along the surface at the last frame, and N = m g cos(theta)."""
    m = measure(p)
    _t, _x, _v, a, F, f = m["final"]
    assert p["m"] * a == pytest.approx(F - m["along"] + f, abs=1e-9)
    assert m["normal"] == pytest.approx(p["m"] * G * math.cos(math.radians(p["theta"])), abs=1e-12)


def test_the_lessons_numbers(stored: dict) -> None:
    push = preset(stored, "push")
    assert push["final"][1:4] == pytest.approx([40.0, 20.0, 5.0], abs=1e-9)
    coast = preset(stored, "coast")
    assert coast["final"][1:3] == pytest.approx([18.0, 3.0], abs=1e-9)
    nudge = preset(stored, "nudge")
    assert nudge["final"][1:3] == pytest.approx([22.0, 4.0], abs=1e-9)
    rough = preset(stored, "rough")
    assert rough["stops"][0]["time"] == pytest.approx(3 / (0.15 * G), abs=1e-9)
    assert rough["stops"][0]["x"] == pytest.approx(9 / (2 * 0.15 * G), abs=1e-9)
    hold = preset(stored, "hold")
    assert hold["final"][1:3] == [0.0, 0.0] and hold["final"][5] == pytest.approx(-15.0, abs=1e-12)
    slide = preset(stored, "slide")
    assert slide["final"][3] == pytest.approx((25 - 0.3 * 5 * G) / 5, abs=1e-12)
    release = preset(stored, "release")
    v2 = 2 * (25 - 0.3 * 5 * G) / 5
    assert release["stops"][0]["time"] == pytest.approx(2 + v2 / (0.3 * G), abs=1e-9)
    perch = preset(stored, "perch")
    assert perch["final"][1] == 0.0 and perch["final"][5] == pytest.approx(2 * G * math.sin(math.radians(20)), abs=1e-12)
    slope = preset(stored, "slope")
    down = G * (math.sin(math.radians(30)) - 0.4 * math.cos(math.radians(30)))
    assert slope["final"][3] == pytest.approx(-down, abs=1e-12)
    assert slope["final"][1] == pytest.approx(-0.5 * down * 16, abs=1e-9)
    up = preset(stored, "upslope")
    b = G * (math.sin(math.radians(30)) + 0.4 * math.cos(math.radians(30)))
    assert up["turns"][0]["time"] == pytest.approx(6 / b, abs=1e-9) and up["turns"][0]["x"] == pytest.approx(36 / (2 * b), abs=1e-9)


def test_grid_covers_the_cases(stored: dict) -> None:
    ms = [g["dop853"] for g in stored["grid"]]
    assert len(GRID) == 60
    assert any(m["stops"] for m in ms) and any(m["turns"] for m in ms)
    # Some runs never move, some slide all along.
    assert any(all(s[2] == 0.0 for s in m["samples"]) for m in ms)
    assert any(all(s[2] != 0.0 for s in m["samples"][1:]) for m in ms)
