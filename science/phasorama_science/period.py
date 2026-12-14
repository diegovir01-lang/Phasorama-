"""Exact pendulum periods for packages/sims/src/pendulum.

For an undamped pendulum released from rest at amplitude theta0,
    T = 4 sqrt(L/g) K(m),  m = sin^2(theta0 / 2),
where K is the complete elliptic integral of the first kind (SciPy's ellipk, parameter m). The fixture stores
m, K(m) and the ratio T / T0 = 2 K(m) / pi to the small-angle period T0 = 2 pi sqrt(L/g).

`period_by_quadrature` computes the same period from the physics alone, without the elliptic-integral identity:
energy conservation gives dt = d(theta) / omega(theta), so
    T = 4 sqrt(L / (2 g)) * integral_0^theta0 d(theta) / sqrt(cos(theta) - cos(theta0)).
The tests require the two to agree, which checks both the identity and SciPy's ellipk.
"""

from __future__ import annotations

import numpy as np
import scipy
from scipy.integrate import quad
from scipy.special import ellipk

AMPLITUDES_DEG = (1, 5, 10, 20, 30, 45, 60, 90, 120, 150, 160, 170, 175, 179, 179.9)


def period_ratio(theta0: float) -> float:
    """T / T0 for amplitude theta0 (radians)."""
    m = np.sin(theta0 / 2.0) ** 2
    return float(2.0 * ellipk(m) / np.pi)


def period_by_quadrature(theta0: float, g: float = 1.0, length: float = 1.0) -> float:
    # cos(theta) - cos(theta0) = 2 sin((theta0 + theta)/2) sin((theta0 - theta)/2): no cancellation near theta0.
    # The integrand is h(theta) / sqrt(theta0 - theta) with h smooth, which quad's 'alg' weight handles exactly.
    def h(theta: float) -> float:
        d = theta0 - theta
        if d == 0.0:
            return 1.0 / np.sqrt(np.sin(theta0))
        return float(np.sqrt(d / (2.0 * np.sin((theta0 + theta) / 2.0) * np.sin(d / 2.0))))

    integral, _ = quad(h, 0.0, theta0, weight="alg", wvar=(0.0, -0.5), epsabs=0.0, epsrel=1e-13, limit=200)
    return float(4.0 * np.sqrt(length / (2.0 * g)) * integral)


def build() -> dict:
    cases = []
    for deg in AMPLITUDES_DEG:
        theta0 = np.deg2rad(deg)
        m = float(np.sin(theta0 / 2.0) ** 2)
        cases.append({"deg": deg, "theta0": float(theta0), "m": m, "K": float(ellipk(m)), "ratio": period_ratio(theta0)})
    return {
        "id": "pendulum-period",
        "description": "Undamped pendulum period from rest: T / (2 pi sqrt(L/g)) = 2 K(m) / pi, m = sin^2(theta0/2)",
        "scipy": scipy.__version__,
        "numpy": np.__version__,
        "cases": cases,
    }
