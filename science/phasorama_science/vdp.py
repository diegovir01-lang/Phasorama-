"""Van der Pol limit-cycle references: the period and amplitude of the cycle across mu.

    x' = y,  y' = mu (1 - x^2) y - x

For each mu, a SciPy solution (DOP853, rtol = atol = 1e-12) from (2, 0) runs until the cycle has settled; then
the times of successive maxima of x (y crosses zero going down, found by solve_ivp's event location) give the
period, and x at those maxima the amplitude. `cycle_by_radau` repeats it with an implicit method (Radau), which
the tests require to agree: two unrelated integrators, one answer.

Nothing here quotes a literature constant. The tests compare the numbers with what the lessons derive: the
period 2 pi (1 + mu^2/16) and amplitude 2 for small mu (averaging), and the slope 3 - 2 ln 2 of the period
against mu for large mu (the relaxation-oscillation integral).
"""

from __future__ import annotations

import numpy as np
import scipy
from scipy.integrate import solve_ivp

MUS = (0.1, 0.25, 0.5, 1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 10.0)
RTOL = 1e-12
ATOL = 1e-12


def rhs(mu: float):
    def f(_t: float, u: np.ndarray) -> list[float]:
        return [u[1], mu * (1.0 - u[0] * u[0]) * u[1] - u[0]]

    return f


def cycle(mu: float, method: str = "DOP853", rtol: float = RTOL, atol: float = ATOL) -> dict:
    """Period, amplitude (max x) and max y of the limit cycle, after the start (2, 0) has settled on it."""

    def x_max(_t: float, u: np.ndarray) -> float:
        return u[1]

    x_max.direction = -1  # type: ignore[attr-defined]

    def y_max(_t: float, u: np.ndarray) -> float:
        # y' = 0: the top of the cycle in the phase plane.
        return mu * (1.0 - u[0] * u[0]) * u[1] - u[0]

    y_max.direction = -1  # type: ignore[attr-defined]

    # The transient from (2, 0) dies within a few periods (a period is at most about 2 pi + 1.7 mu); fifteen
    # leave the last two equal to the tolerance, which `settled` records.
    span = 15.0 * (2.0 * np.pi + 1.7 * mu)
    sol = solve_ivp(rhs(mu), (0.0, span), [2.0, 0.0], method=method, rtol=rtol, atol=atol, events=(x_max, y_max))
    if not sol.success:
        raise RuntimeError(f"mu = {mu}: {sol.message}")
    tx, ux = sol.t_events[0], sol.y_events[0]
    # y falling through zero is a maximum of x; on the cycle every one has x > 0 (the start sits exactly on one).
    keep = ux[:, 0] > 0
    tx, ux = tx[keep], ux[keep]
    periods = np.diff(tx)
    ty, uy = sol.t_events[1], sol.y_events[1]
    ytop = uy[uy[:, 1] > 0][-1, 1]
    return {
        "mu": mu,
        "period": float(periods[-1]),
        "amplitude": float(ux[-1, 0]),
        "yMax": float(ytop),
        # How far the last two periods differ: the transient has died when this is at the tolerance.
        "settled": float(abs(periods[-1] - periods[-2])),
        "cycles": int(len(periods)),
    }


def cycle_by_radau(mu: float) -> dict:
    return cycle(mu, method="Radau", rtol=1e-11, atol=1e-11)


def build() -> dict:
    return {
        "id": "van-der-pol-cycle",
        "description": "Van der Pol limit cycle: period, amplitude (max x) and max y, for several mu (SciPy DOP853, events)",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__},
        "cases": [cycle(mu) for mu in MUS],
    }
