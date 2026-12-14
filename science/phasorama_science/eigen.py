"""Reference eigenvalues for sim-core's eigen2/eigen3, computed with numpy.linalg.eigvals (LAPACK)."""

from __future__ import annotations

import numpy as np


def sorted_eigvals(m: np.ndarray) -> list[list[float]]:
    """Eigenvalues as [re, im] pairs, sorted by real part descending, then imaginary part descending."""
    vals = np.linalg.eigvals(m)
    pairs = sorted(((float(v.real), float(v.imag)) for v in vals), key=lambda z: (-z[0], -z[1]))
    return [[re + 0.0, im + 0.0] for re, im in pairs]


def lorenz_jacobian(x: float, y: float, z: float, sigma: float, rho: float, beta: float) -> np.ndarray:
    return np.array([[-sigma, sigma, 0.0], [rho - z, -1.0, -x], [y, x, -beta]])


def build() -> dict:
    rng = np.random.default_rng(20261214)
    cases: list[dict] = []
    for n in (2, 3):
        for _ in range(200):
            m = rng.uniform(-10.0, 10.0, size=(n, n))
            cases.append({"n": n, "m": m.flatten().tolist(), "eig": sorted_eigvals(m)})
    # Named cases used in the simulations.
    sigma, rho, beta = 10.0, 28.0, 8.0 / 3.0
    c = np.sqrt(beta * (rho - 1.0))
    for label, point in (("lorenz-origin", (0.0, 0.0, 0.0)), ("lorenz-c+", (c, c, rho - 1.0)), ("lorenz-c-", (-c, -c, rho - 1.0))):
        m = lorenz_jacobian(*point, sigma, rho, beta)
        cases.append({"n": 3, "label": label, "m": m.flatten().tolist(), "eig": sorted_eigvals(m)})
    return {
        "id": "eigen",
        "description": "Random uniform(-10, 10) matrices (seed 20261214) and Lorenz Jacobians; numpy.linalg.eigvals",
        "numpy": np.__version__,
        "tolerance": 1e-9,
        "cases": cases,
    }
