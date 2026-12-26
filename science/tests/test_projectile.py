"""Checks the projectile references against what the lessons derive: the parabola's flight time, height and range, the
same range for complementary angles and the best at 45 degrees, Lambert's W for linear drag, the closed form straight up
with quadratic drag, and what drag does to the flight."""

from __future__ import annotations

import json
import math

import pytest

from phasorama_science.projectile import (
    CURVE_ANGLES,
    LINEAR_GRID,
    PRESETS,
    VERTICAL_GRID,
    build,
    linear,
    measure,
    range_at,
    vacuum,
    vertical,
)
from phasorama_science.references import _close, path_for

KEYS = ("time", "range", "apexTime", "apexX", "apexHeight", "impactSpeed", "impactAngle")


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("projectile-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_symbolic_derivations_hold(stored: dict) -> None:
    sym = stored["symbolic"]
    for key, value in sym.items():
        if key != "best45":
            assert value is True, key
    assert "pi/4" in sym["best45"]


@pytest.mark.parametrize("name", [n for n, p in PRESETS if p["law"] != "quadratic" or p["angle"] == 90.0])
def test_dop853_matches_the_closed_forms(stored: dict, name: str) -> None:
    p = preset(stored, name)
    for key in KEYS:
        assert p["dop853"][key] == pytest.approx(p["theory"][key], rel=1e-10, abs=1e-10), key


def test_parabola_numbers_of_the_lessons(stored: dict) -> None:
    basic = preset(stored, "basic")["theory"]
    assert basic["time"] == pytest.approx(2 * 20 * math.sin(math.pi / 4) / 9.81, rel=1e-14)
    assert basic["range"] == pytest.approx(400 / 9.81, rel=1e-14)
    assert basic["apexHeight"] == pytest.approx(100 / 9.81, rel=1e-14)
    cliff = preset(stored, "cliff")["theory"]
    assert cliff["time"] == pytest.approx(math.sqrt(2 * 20 / 9.81), rel=1e-14)
    moon = preset(stored, "moon")["theory"]
    for key in ("time", "range", "apexHeight"):
        assert moon[key] / basic[key] == pytest.approx(9.81 / 1.62, rel=1e-13)


def test_complementary_angles_land_together() -> None:
    p = dict(PRESETS[0][1])
    for a in (15.0, 30.0, 37.0):
        assert range_at(p, a) == pytest.approx(range_at(p, 90.0 - a), rel=1e-11)
        assert range_at(p, a) < range_at(p, 45.0)


def test_best_angle_from_a_height_is_below_45() -> None:
    p = dict(PRESETS[1][1], angle=30.0)
    v = vacuum(p)
    assert v["bestAngle"] < 45.0
    left = range_at(p, v["bestAngle"] - 0.5)
    right = range_at(p, v["bestAngle"] + 0.5)
    best = range_at(p, v["bestAngle"])
    assert best > left and best > right
    assert best == pytest.approx(v["bestRange"], rel=1e-11)


@pytest.mark.parametrize("i", range(len(LINEAR_GRID)))
def test_linear_drag_lands_where_lambert_says(stored: dict, i: int) -> None:
    g = stored["linearGrid"][i]
    for key in KEYS:
        assert g["dop853"][key] == pytest.approx(g["lambert"][key], rel=1e-9, abs=1e-9), key
    assert g["lambert"]["range"] < g["lambert"]["asymptote"]
    no_air = vacuum(g["params"])
    assert g["lambert"]["range"] <= no_air["range"] + 1e-12


@pytest.mark.parametrize("i", range(len(VERTICAL_GRID)))
def test_quadratic_vertical_matches_its_closed_form(stored: dict, i: int) -> None:
    g = stored["verticalGrid"][i]
    for key in KEYS:
        assert g["dop853"][key] == pytest.approx(g["exact"][key], rel=1e-9, abs=1e-9), key
    # Coming down takes longer than going up, and the ball lands slower than it was thrown (from the ground).
    assert g["exact"]["down"] > g["exact"]["apexTime"]
    if g["params"]["height"] == 0:
        assert g["exact"]["impactSpeed"] < g["params"]["speed"]


@pytest.mark.parametrize("name", ["fast", "light"])
def test_quadratic_drag_shortens_the_throw_and_lowers_the_best_angle(stored: dict, name: str) -> None:
    p = preset(stored, name)
    d = p["dop853"]
    assert d["range"] < p["vacuum"]["range"]
    assert d["impactSpeed"] < p["params"]["speed"]
    assert d["impactAngle"] > p["params"]["angle"]
    assert d["time"] - d["apexTime"] > d["apexTime"]
    assert p["best"]["angle"] < 45.0
    assert p["best"]["range"] >= max(p["curve"]) - 1e-9
    assert len(p["curve"]) == len(CURVE_ANGLES)
    assert range_at(p["params"], p["params"]["angle"]) == pytest.approx(d["range"], rel=1e-12)


def test_measure_handles_a_ball_already_on_the_ground() -> None:
    m = measure(dict(PRESETS[0][1], angle=0.0))
    assert m["time"] == 0.0 and m["range"] == 0.0
    assert linear(dict(LINEAR_GRID[0], angle=0.0))["time"] == pytest.approx(0.0, abs=1e-12)
    assert vertical(VERTICAL_GRID[0])["range"] == 0.0
