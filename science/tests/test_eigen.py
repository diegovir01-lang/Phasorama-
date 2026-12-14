"""Checks the eigenvalue fixture against an independent property: det(A - λI) = 0."""

from __future__ import annotations

import json

import numpy as np

from phasorama_science.eigen import build
from phasorama_science.references import path_for


def test_fixture_is_reproducible() -> None:
    # The matrices come from NumPy's seeded PCG64 and must match bit for bit. The eigenvalues come from
    # LAPACK, whose last bits depend on the CPU and BLAS kernels, so they are compared within 1e-13.
    stored = json.loads(path_for("eigen").read_text())["cases"]
    fresh = build()["cases"]
    assert len(stored) == len(fresh)
    for old, new in zip(stored, fresh, strict=True):
        assert (old["n"], old.get("label"), old["m"]) == (new["n"], new.get("label"), new["m"])
        a, b = np.array(old["eig"]), np.array(new["eig"])
        assert a.shape == b.shape
        assert float(np.max(np.abs(a - b))) <= 1e-13 * max(1.0, float(np.max(np.abs(a))))


def test_eigenvalues_are_roots_of_the_characteristic_polynomial() -> None:
    for case in json.loads(path_for("eigen").read_text())["cases"]:
        n = case["n"]
        m = np.array(case["m"]).reshape(n, n)
        coeffs = np.poly(m)  # characteristic polynomial, leading coefficient 1
        scale = max(1.0, max(abs(complex(*z)) for z in case["eig"])) ** n
        for re, im in case["eig"]:
            assert abs(np.polyval(coeffs, complex(re, im))) <= 1e-9 * scale


def test_lorenz_nontrivial_equilibria_are_saddle_foci() -> None:
    cases = {c.get("label"): c for c in json.loads(path_for("eigen").read_text())["cases"] if c.get("label")}
    for label in ("lorenz-c+", "lorenz-c-"):
        eig = cases[label]["eig"]
        # A complex pair with positive real part and one negative real eigenvalue, for rho = 28.
        assert eig[0][0] > 0 and eig[0][1] > 0 and eig[1][1] < 0 and eig[2][0] < 0 and eig[2][1] == 0
