"""Checks the linear-map references against what the lessons derive: the columns rule, the determinant as an
area, eigenpairs, sigma1 sigma2 = |det|, and a morph that keeps A's eigenvectors."""

from __future__ import annotations

import json

import numpy as np
import pytest

from phasorama_science.linear_maps import ARRIVE, FRAMES, HOLD, PRESETS, VECTORS, build, morph_at
from phasorama_science.references import path_for


@pytest.fixture(scope="module")
def stored() -> dict:
    return json.loads(path_for("linear-maps").read_text())


def matrix(case: dict) -> np.ndarray:
    return np.array(case["m"], dtype=float).reshape(2, 2)


def test_fixture_is_reproducible(stored: dict) -> None:
    # Matrices and images bit for bit; LAPACK's last bits depend on the CPU, so the rest within 1e-13.
    fresh = build()
    assert [c["m"] for c in fresh["cases"]] == [c["m"] for c in stored["cases"]]
    for old, new in zip(stored["cases"], fresh["cases"], strict=True):
        assert new["images"] == old["images"]
        for key in ("det", "trace"):
            assert new[key] == pytest.approx(old[key], abs=1e-13)
        assert np.allclose(new["sigma"], old["sigma"], atol=1e-13)
        assert np.allclose(new["eig"], old["eig"], atol=1e-13)


def test_presets_are_the_laboratorys(stored: dict) -> None:
    named = {c["label"]: c["m"] for c in stored["cases"] if "label" in c}
    for key, m in PRESETS.items():
        assert named[key] == m


def test_images_follow_the_columns(stored: dict) -> None:
    # A (x, y) = x (a, c) + y (b, d): the columns are where e1 and e2 land.
    for case in stored["cases"]:
        a, b, c, d = case["m"]
        for (x, y), image in zip(VECTORS, case["images"], strict=True):
            assert image == pytest.approx([x * a + y * b, x * c + y * d], abs=1e-12)


def test_determinant_is_the_area_of_the_image_of_the_unit_square(stored: dict) -> None:
    for case in stored["cases"]:
        a, b, c, d = case["m"]
        assert case["det"] == pytest.approx(a * d - b * c, abs=1e-12)
        # Shoelace on (0, 0), A e1, A (e1 + e2), A e2: the signed area of the parallelogram.
        pts = [(0.0, 0.0), (a, c), (a + b, c + d), (b, d)]
        shoelace = 0.5 * sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1], strict=True))
        assert shoelace == pytest.approx(case["det"], abs=1e-12)


def test_eigenvalues_solve_the_characteristic_equation(stored: dict) -> None:
    for case in stored["cases"]:
        tr, det = case["trace"], case["det"]
        (r1, i1), (r2, i2) = case["eig"]
        assert r1 + r2 == pytest.approx(tr, abs=1e-12)
        assert complex(r1, i1) * complex(r2, i2) == pytest.approx(det, abs=1e-11)


def test_eigenvectors_are_kept_by_a_and_by_every_stage_of_the_morph(stored: dict) -> None:
    seen = 0
    for case in stored["cases"]:
        A = matrix(case)
        for pair in case.get("directions", []):
            v, lam = np.array(pair["v"]), pair["lambda"]
            assert np.linalg.norm(v) == pytest.approx(1.0, abs=1e-14)
            assert np.allclose(A @ v, lam * v, atol=1e-12)
            for s in (0.25, 0.5, 0.75):
                M = (1 - s) * np.eye(2) + s * A
                assert np.allclose(M @ v, ((1 - s) + s * lam) * v, atol=1e-12)
            seen += 1
    assert seen > 100


def test_stretches_multiply_to_the_determinant(stored: dict) -> None:
    for case in stored["cases"]:
        s1, s2 = case["sigma"]
        a, b, c, d = case["m"]
        assert s1 >= s2 >= 0
        assert s1 * s2 == pytest.approx(abs(case["det"]), abs=1e-12)
        assert s1 * s1 + s2 * s2 == pytest.approx(a * a + b * b + c * c + d * d, abs=1e-11)


def test_the_morph_starts_at_the_identity_and_ends_at_a(stored: dict) -> None:
    assert stored["frames"] == FRAMES
    for entry in stored["morph"]:
        A = np.array(PRESETS[entry["label"]], dtype=float).reshape(2, 2)
        rows = {int(k): (s, x, y) for k, s, x, y in entry["rows"]}
        v = np.array(entry["v"])
        assert rows[0] == (0.0, *v)
        assert rows[round(HOLD * FRAMES)][0] == 0.0
        assert rows[round(ARRIVE * FRAMES)][0] == 1.0
        assert list(rows[FRAMES][1:]) == list(A @ v)
        # In between, each point moves on the straight segment from v to A v.
        for s, x, y in rows.values():
            assert np.allclose([x, y], v + s * (A @ v - v), atol=1e-14)


def test_the_schedule_eases_in_and_out() -> None:
    values = [morph_at(k, FRAMES) for k in range(FRAMES + 1)]
    assert all(b >= a for a, b in zip(values, values[1:], strict=False))
    # Symmetric about the middle of the morph: as fast leaving I as arriving at A.
    k0, k1 = round(HOLD * FRAMES), round(ARRIVE * FRAMES)
    for j in range(k1 - k0 + 1):
        assert morph_at(k0 + j, FRAMES) + morph_at(k1 - j, FRAMES) == pytest.approx(1.0, abs=1e-15)
