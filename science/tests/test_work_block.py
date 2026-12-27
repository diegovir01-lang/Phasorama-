"""Checks the work-block references against what the lessons derive: W = F d cos(phi), the work-energy theorem at every
moment, the braking distance v0^2 / (2 mu_k g), gravity's work over a round trip, the spring's k x0^2 / 2, the compression
v0 sqrt(m / k), and the pull and let go."""

from __future__ import annotations

import json
import math

import pytest

from phasorama_science.references import _close, path_for
from phasorama_science.work_block import G, GRID, PRESETS, build, measure, symbolic


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("work-block-structure").read_text())


def preset(stored: dict, name: str) -> dict:
    return next(p for p in stored["presets"] if p["preset"] == name)["dop853"]


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-9)


def test_symbolic_derivations_hold() -> None:
    assert all(symbolic().values())


@pytest.mark.parametrize("p", [p for _n, p in PRESETS] + GRID)
def test_the_works_add_up_to_the_change_in_kinetic_energy(p: dict) -> None:
    """The four works DOP853 integrates beside the motion sum to K - K0 at the end, and the rope's, gravity's and the
    spring's depend only on where the block is."""
    m = measure(p)
    t, x, v, _a, _P, _N, _f, _S, wF, wg, wf, ws, K = m["final"]
    assert wF + wg + wf + ws == pytest.approx(K - 0.5 * p["m"] * p["v0"] ** 2, abs=1e-8)
    lo, hi = p["x0"], p["x0"] + p["reach"]
    rope = p["F"] * math.cos(math.radians(p["phi"])) * (max(lo, min(hi, x)) - lo) if p["F"] > 0 and p["reach"] > 0 else 0.0
    assert wF == pytest.approx(rope, abs=1e-8)
    assert wg == pytest.approx(-m["along"] * (x - p["x0"]), abs=1e-8)
    assert ws == pytest.approx(0.5 * p["k"] * (min(p["x0"], 0) ** 2 - min(x, 0) ** 2), abs=1e-8)
    assert wf <= 1e-12


def test_the_lessons_numbers(stored: dict) -> None:
    pull = preset(stored, "pull")
    assert pull["releases"][0]["v"] == pytest.approx(math.sqrt(50.0), abs=1e-9)
    assert pull["final"][8] == pytest.approx(50.0, abs=1e-9)
    angle = preset(stored, "angle")
    assert angle["releases"][0]["v"] == pytest.approx(5.0, abs=1e-9) and angle["final"][8] == pytest.approx(25.0, abs=1e-9)
    hold = preset(stored, "hold")
    assert hold["final"][1:3] == [0.0, 0.0] and hold["final"][8] == 0.0
    drag = preset(stored, "drag")
    a = (25 - 0.3 * 5 * G) / 5
    assert drag["final"][1] == pytest.approx(0.5 * a * 16, abs=1e-9)
    assert drag["final"][8] == pytest.approx(25 * 0.5 * a * 16, abs=1e-8)
    letgo = preset(stored, "letgo")
    assert letgo["stops"][0]["x"] == pytest.approx(100 / (0.3 * 5 * G), abs=1e-9)
    brake = preset(stored, "brake")
    assert brake["stops"][0]["x"] == pytest.approx(16 / (2 * 0.4 * G), abs=1e-9) and brake["final"][10] == pytest.approx(-16.0, abs=1e-9)
    updown = preset(stored, "updown")
    up = G * (math.sin(math.radians(30)) + 0.1 * math.cos(math.radians(30)))
    assert updown["turns"][0]["x"] == pytest.approx(25 / (2 * up), abs=1e-9)
    launch = preset(stored, "launch")
    assert launch["contacts"][0]["v"] == pytest.approx(2.0, abs=1e-9) and launch["final"][11] == pytest.approx(1.0, abs=1e-9)
    catch = preset(stored, "catch")
    assert catch["compression"] == pytest.approx(0.3, abs=1e-9) and catch["contacts"][-1]["v"] == pytest.approx(3.0, abs=1e-9)
    bounce = preset(stored, "bounce")
    assert bounce["turns"][1]["x"] == pytest.approx(2.0, abs=1e-9)


def test_grid_covers_the_cases(stored: dict) -> None:
    ms = [g["dop853"] for g in stored["grid"]]
    assert len(GRID) == 60
    assert any(m["stops"] for m in ms) and any(m["turns"] for m in ms)
    assert any(m["releases"] for m in ms) and any(m["contacts"] for m in ms)
    assert any(all(s[2] == 0.0 for s in m["samples"]) for m in ms)
