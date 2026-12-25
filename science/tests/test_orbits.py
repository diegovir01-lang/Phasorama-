"""Checks the orbits references against what the lessons derive: the circular speed sqrt(GM/r), Kepler's three laws,
the energy -GM/(2a) of an ellipse (vis-viva), the escape speed sqrt 2 times the circular one, and GM = 4 pi^2 for the
Sun in astronomical units and years."""

from __future__ import annotations

import json
import math

import numpy as np
import pytest
from scipy.integrate import solve_ivp

from phasorama_science.orbits import build, circular_speed, elements, escape_speed, gm, kepler_positions
from phasorama_science.references import _close, path_for
from phasorama_science.systems import orbit


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("orbits-structure").read_text())


def test_fixture_is_reproducible(stored: dict) -> None:
    assert _close(build(), stored, 1e-10)


def test_the_algebra_the_lessons_state(stored: dict) -> None:
    s = stored["symbolic"]
    assert s["circularSpeed"] == "sqrt(GM)/sqrt(r)"
    assert s["energy"] == "-GM/(2*a)"
    # The same energy at aphelion: energy and angular momentum agree on the whole ellipse.
    assert s["energyAtAphelion"] == s["energy"]
    assert s["period"] == "2*pi*a**(3/2)/sqrt(GM)"
    assert s["periodSquaredOverCube"] == "4*pi**2/GM"
    assert s["escapeOverCircular"] == "sqrt(2)"
    assert s["gmSun"] == "4*pi**2"
    assert s["gmSunValue"] == pytest.approx(gm(1.0), rel=1e-15)


def test_the_earth_goes_round_in_a_year_at_two_pi_au_per_year() -> None:
    assert circular_speed(1.0, 1.0) == pytest.approx(2 * math.pi, rel=1e-15)
    assert escape_speed(1.0, 1.0) == pytest.approx(2 * math.pi * math.sqrt(2), rel=1e-15)
    el = elements(1.0, [1.0, 0.0, 0.0, 2 * math.pi])
    assert el["eccentricity"] < 1e-15
    assert el["period"] == pytest.approx(1.0, rel=1e-14)


def test_vis_viva_and_the_third_law_on_the_whole_grid(stored: dict) -> None:
    for el in stored["grid"]:
        k = gm(el["mass"])
        x, y, vx, vy = el["start"]
        r = math.hypot(x, y)
        v2 = vx * vx + vy * vy
        if "period" not in el:
            assert el["energy"] >= 0 or el["eccentricity"] >= 1 - 1e-9
            continue
        a = el["semiMajor"]
        # Vis-viva: v^2 = GM (2/r - 1/a).
        assert v2 == pytest.approx(k * (2 / r - 1 / a), rel=1e-12)
        # Third law: T^2/a^3 = 4 pi^2/GM, whatever the start.
        assert el["period"] ** 2 / a**3 == pytest.approx(4 * math.pi**2 / k, rel=1e-12)
        # Perihelion and aphelion straddle a: q + Q = 2a, and both are on the conic p/(1 +- e).
        assert el["periapsis"] + el["apoapsis"] == pytest.approx(2 * a, rel=1e-12)
        assert el["periapsis"] <= r * (1 + 1e-12) and r <= el["apoapsis"] * (1 + 1e-12)
        # The semi-latus rectum is L^2/GM = a(1 - e^2).
        assert el["semiLatus"] == pytest.approx(a * (1 - el["eccentricity"] ** 2), rel=1e-11)


def test_speed_picks_the_shape(stored: dict) -> None:
    by = {}
    for el in stored["grid"]:
        x, y, vx, vy = el["start"]
        if vx == 0:
            by[(el["mass"], x, round(vy / circular_speed(el["mass"], x), 6))] = el
    for (m, r, f), el in by.items():
        if f == 1.0:
            assert el["eccentricity"] < 1e-12
        elif f < 1:
            # Slower than circular: the start is the aphelion, e = 1 - f^2.
            assert el["apoapsis"] == pytest.approx(r, rel=1e-12)
            assert el["eccentricity"] == pytest.approx(1 - f * f, rel=1e-12)
        elif f < math.sqrt(2):
            # Faster, but below escape: the start is the perihelion, e = f^2 - 1.
            assert el["periapsis"] == pytest.approx(r, rel=1e-12)
            assert el["eccentricity"] == pytest.approx(f * f - 1, rel=1e-12)
        else:
            assert el["energy"] > 0 and el["eccentricity"] == pytest.approx(f * f - 1, rel=1e-12)


def test_scipy_follows_keplers_solution(stored: dict) -> None:
    for case in stored["kepler"]:
        sol = solve_ivp(orbit(case["mass"]), (0.0, case["times"][-1]), case["start"], method="DOP853", rtol=1e-12, atol=1e-12, t_eval=case["times"])
        got = sol.y[:2].T
        scale = max(1.0, float(np.abs(case["positions"]).max()))
        assert float(np.abs(got - np.array(case["positions"])).max()) < 1e-8 * scale, case["preset"]


def test_the_period_scipy_times_is_keplers(stored: dict) -> None:
    for case in stored["periods"]:
        el = elements(case["mass"], case["start"])
        assert case["period"] == pytest.approx(el["period"], rel=1e-10), case["preset"]


def test_equal_areas_in_equal_times() -> None:
    # The comet sweeps the same area in a tenth of its period near the Sun and far from it.
    start = [0.3, 0.0, 0.0, 15.8]
    el = elements(1.0, start)
    T = el["period"]
    times = np.linspace(0, T, 2001)
    sol = solve_ivp(orbit(1.0), (0, T), start, method="DOP853", rtol=1e-12, atol=1e-12, t_eval=times, dense_output=True)
    x, y, vx, vy = sol.y
    rate = 0.5 * (x * vy - y * vx)
    assert float(np.abs(rate - el["angularMomentum"] / 2).max()) < 1e-9
    # Integrate the swept area over two tenths of the period: one around perihelion, one around aphelion.
    def swept(t0: float, t1: float) -> float:
        tt = np.linspace(t0, t1, 4001)
        u = sol.sol(tt)
        return float(np.trapezoid(0.5 * (u[0] * u[3] - u[1] * u[2]), tt))

    near = swept(0, T / 10)
    far = swept(T / 2, T / 2 + T / 10)
    assert near == pytest.approx(far, rel=1e-9)
    # And a tenth of the ellipse's area pi a b.
    a = el["semiMajor"]
    b = a * math.sqrt(1 - el["eccentricity"] ** 2)
    assert near == pytest.approx(math.pi * a * b / 10, rel=1e-9)


def test_the_heavier_star_turns_the_earths_circle_into_an_ellipse(stored: dict) -> None:
    heavy = next(p for p in stored["presets"] if p["preset"] == "heavy")
    earth, circle = heavy["elements"]
    # With GM doubled, 2 pi AU/yr at 1 AU is slower than circular (2 pi sqrt 2): 1 AU is the aphelion, e = 1/2.
    assert earth["eccentricity"] == pytest.approx(0.5, abs=1e-14)
    assert earth["apoapsis"] == pytest.approx(1.0, abs=1e-14)
    assert earth["periapsis"] == pytest.approx(1 / 3, abs=1e-14)
    assert circle["eccentricity"] < 1e-14
    assert circle["period"] == pytest.approx(1 / math.sqrt(2), rel=1e-14)


def test_escape_at_sqrt_two_times_circular(stored: dict) -> None:
    escape = next(p for p in stored["presets"] if p["preset"] == "escape")
    parabola, hyperbola = escape["elements"]
    assert parabola["eccentricity"] == pytest.approx(1.0, abs=1e-14)
    assert abs(parabola["energy"]) < 1e-12
    assert "period" not in parabola and "period" not in hyperbola
    assert hyperbola["energy"] > 0
    # Far away the hyperbola keeps a speed sqrt(2E).
    assert hyperbola["asymptoticSpeed"] == pytest.approx(math.sqrt(10**2 - 2 * gm(1.0)), rel=1e-14)


def test_keplers_equation_is_solved_to_the_digits() -> None:
    # Half a period after perihelion the planet is at aphelion, on the far side of the star.
    el = elements(1.0, [1.0, 0.0, 0.0, 7.5])
    [[x, y]] = kepler_positions(1.0, [1.0, 0.0, 0.0, 7.5], [el["period"] / 2])
    assert x == pytest.approx(-el["apoapsis"], rel=1e-14)
    assert abs(y) < 1e-12
