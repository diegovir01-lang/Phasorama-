"""Checks the double-well references against what the lessons derive: the equilibria and their kinds, the
thresholds 2 sqrt 2 (spiral or node) and 2/(3 sqrt 3) (the saddle-node), the separatrices leaving the saddle along
its eigenvectors, the energy balance dE/dt = -gamma y^2, and the valleys the starts end in."""

from __future__ import annotations

import json
import math

import numpy as np
import pytest

from phasorama_science.double_well import build, energy, matches, potential
from phasorama_science.references import _close, path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("double-well-structure").read_text())


def test_fixture_is_reproducible(stored: dict) -> None:
    # Separatrices to 1e-6 (their far ends are sensitive to the last bit of a step size), the rest to 1e-10.
    assert matches(build(), stored, _close)


def test_the_algebra_the_lessons_state(stored: dict) -> None:
    s = stored["symbolic"]
    assert s["discriminant"] == "4 - 27*F**2"
    assert s["criticalForce"] == pytest.approx(2 / (3 * math.sqrt(3)), abs=1e-15)
    assert s["foldX"] == pytest.approx([-1 / math.sqrt(3), 1 / math.sqrt(3)], abs=1e-15)
    assert s["nodeFriction"] == pytest.approx(2 * math.sqrt(2), abs=1e-15)
    assert s["valleyEigenvaluesAt3"] == [-2.0, -1.0]
    assert s["humpDeterminant"] == -1.0
    assert s["smallPeriod"] == pytest.approx(math.pi * math.sqrt(2), abs=1e-14)
    # At the saddle-node the merging pair sits at x = -1/sqrt 3 with energy V = 1/12.
    assert s["foldEnergy"] == pytest.approx(1 / 12, abs=1e-15)


def test_three_equilibria_below_the_critical_push_and_one_above(stored: dict) -> None:
    fc = stored["symbolic"]["criticalForce"]
    for case in stored["equilibria"]:
        eqs = case["equilibria"]
        assert len(eqs) == (3 if abs(case["force"]) < fc else 1)
        for e in eqs:
            x = e["x"]
            assert x**3 - x - case["force"] == pytest.approx(0, abs=1e-13)


def test_kinds_follow_trace_and_determinant(stored: dict) -> None:
    for case in stored["equilibria"]:
        g = case["gamma"]
        eqs = case["equilibria"]
        for i, e in enumerate(eqs):
            (r1, i1), (r2, i2) = e["eigenvalues"]
            det = 3 * e["x"] ** 2 - 1
            # Trace -gamma, determinant 3x^2 - 1, whatever the push.
            assert r1 + r2 == pytest.approx(-g, abs=1e-12)
            assert r1 * r2 - i1 * i2 == pytest.approx(det, abs=1e-12)
            if len(eqs) == 3 and i == 1:
                # The hump: one eigenvalue of each sign, a saddle.
                assert det < 0 and r1 > 0 > r2 and i1 == 0
            else:
                # A valley: det > 0. Spiral below 2 sqrt(det), node above; stable for gamma > 0, unstable below 0.
                assert det > 0
                assert (i1 != 0) == (g < 2 * math.sqrt(det))
                if g > 0:
                    assert r1 < 0
                elif g < 0:
                    assert r1 > 0
                else:
                    assert r1 == pytest.approx(0, abs=1e-15) and i1 == pytest.approx(math.sqrt(det), abs=1e-12)


def test_valleys_and_hump_are_the_flat_points_of_the_landscape(stored: dict) -> None:
    for case in stored["equilibria"]:
        F = case["force"]
        for e in case["equilibria"]:
            x = e["x"]
            assert x**3 - x - F == pytest.approx(0, abs=1e-13)  # V'(x) = x^3 - x - F
            assert e["energy"] == pytest.approx(potential(F, x), abs=1e-15)
        if len(case["equilibria"]) == 3:
            left, hump, right = case["equilibria"]
            assert hump["energy"] > max(left["energy"], right["energy"])


def test_separatrices_leave_the_saddle_along_its_eigenvectors(stored: dict) -> None:
    off = stored["offset"]
    for m in stored["manifolds"]:
        g, F, xs = m["gamma"], m["force"], m["saddle"]
        # The unstable vector is (1, lambda+)/|.|, the stable (1, lambda-)/|.|.
        lp = (-g + math.sqrt(g * g + 4 * (1 - 3 * xs * xs))) / 2
        lm = (-g - math.sqrt(g * g + 4 * (1 - 3 * xs * xs))) / 2
        assert m["eigenvector"]["unstable"] == pytest.approx(np.array([1, lp]) / math.hypot(1, lp), abs=1e-14)
        assert m["eigenvector"]["stable"] == pytest.approx(np.array([1, lm]) / math.hypot(1, lm), abs=1e-14)
        for name in ("stable", "unstable"):
            for branch in m[name]:
                (x0, y0), (x1, y1) = branch[0], branch[1]
                assert math.hypot(x0 - xs, y0) == pytest.approx(off, rel=1e-12)
                # Energy along a branch: the unstable branch only loses energy (gamma >= 0), the stable branch,
                # followed backward, only gains it; both start at the hump's energy.
                E = [energy(F, x, y) for x, y in branch]
                Eh = potential(F, xs)
                assert abs(E[0] - Eh) < 1e-11
                d = np.diff(E)
                assert (np.all(d <= 1e-13) if name == "unstable" else np.all(d >= -1e-13))
        # The two unstable branches fall into the two valleys, one each: each ends below the hump's energy, so
        # trapped, on its own side of the hump.
        if g > 0:
            ends = sorted(b[-1] for b in m["unstable"])
            assert ends[0][0] < xs < ends[1][0]
            assert all(energy(F, x, y) < potential(F, xs) for x, y in ends)


def test_energy_falls_by_gamma_times_the_integral_of_y_squared(stored: dict) -> None:
    for d in stored["dissipation"]:
        assert d["E1"] - d["E0"] == pytest.approx(-d["gamma"] * d["integralY2"], abs=1e-10)
    # Without friction the energy is conserved: the valleys are true centers.
    free = [d for d in stored["dissipation"] if d["gamma"] == 0][0]
    assert free["E1"] == pytest.approx(free["E0"], abs=1e-11)


def test_fates_are_the_side_of_the_hump_once_trapped(stored: dict) -> None:
    fates = stored["fates"]
    assert {f["fate"] for f in fates} == {"left", "right"}
    for f in fates:
        F = f["force"]
        hump = sorted(np.roots([1, 0, -1, -F]).real)[1]
        x0, y0 = f["start"]
        # A start below the hump's energy cannot cross it: it ends on its own side, trapped from the start.
        if energy(F, x0, y0) < potential(F, hump):
            assert f["fate"] == ("left" if x0 < hump else "right") and f["trappedAt"] == 0
        else:
            assert f["trappedAt"] > 0
    # The basins depend on the friction: some starts end in another valley at gamma = 0.15 than at 0.3.
    by = {(f["gamma"], f["force"], tuple(f["start"])): f["fate"] for f in fates}
    moved = [s for (g, F, s), v in by.items() if g == 0.15 and by[(0.3, 0.0, s)] != v]
    assert len(moved) >= 3
