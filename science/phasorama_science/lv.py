"""Lotka-Volterra cycle references: period, predator lag and averages over one cycle, for many orbits.

    x' = (alpha - f) x - beta x y,   y' = delta x y - (gamma + f) y

For each case a SciPy solution (DOP853, rtol = atol = 1e-12) of the system augmented with the running integrals
X = int x dt and Y = int y dt runs for several periods. solve_ivp's event location finds the maxima of x (x' falls
through zero) and of y (y' falls through zero); successive maxima of x give the period, X and Y at them the
averages over that period, and the first maximum of y after a maximum of x the predators' lag. `cycle_by_radau`
repeats it with an implicit method (Radau), which the tests require to agree.

Nothing here quotes a literature constant. The tests compare the numbers with what the lessons derive: the
averages over a period equal the equilibrium ((gamma + f)/delta, (alpha - f)/beta) for every orbit, the period
tends to 2 pi / sqrt((alpha - f)(gamma + f)) for small orbits and grows with the orbit, and
V = delta (x - x* ln x) + beta (y - y* ln y) is constant along each orbit.
"""

from __future__ import annotations

import numpy as np
import scipy
from scipy.integrate import solve_ivp

RTOL = 1e-12
ATOL = 1e-12

BASE = {"alpha": 1.0, "beta": 0.5, "gamma": 1.0, "delta": 0.25, "fishing": 0.0}
FISHED = {**BASE, "fishing": 0.3}

# Starts on the prey nullcline y = (alpha - f)/beta are maxima of x: the orbit's widest point is its start.
CASES: tuple[tuple[dict, tuple[float, float]], ...] = (
    *((BASE, (x0, 2.0)) for x0 in (4.2, 4.4, 5.0, 6.0, 7.0, 8.0, 10.0, 12.0, 14.0)),
    (FISHED, (10.0, 2.0)),
    *((FISHED, (x0, 1.4)) for x0 in (6.0, 8.0, 10.0)),
)


def equilibrium(p: dict) -> tuple[float, float]:
    return (p["gamma"] + p["fishing"]) / p["delta"], (p["alpha"] - p["fishing"]) / p["beta"]


def small_period(p: dict) -> float:
    return 2.0 * np.pi / np.sqrt((p["alpha"] - p["fishing"]) * (p["gamma"] + p["fishing"]))


def conserved(p: dict, x: np.ndarray | float, y: np.ndarray | float) -> np.ndarray | float:
    xs, ys = equilibrium(p)
    return p["delta"] * (x - xs * np.log(x)) + p["beta"] * (y - ys * np.log(y))


def rhs(p: dict):
    a = p["alpha"] - p["fishing"]
    c = p["gamma"] + p["fishing"]

    def f(_t: float, u: np.ndarray) -> list[float]:
        x, y = u[0], u[1]
        return [x * (a - p["beta"] * y), y * (p["delta"] * x - c), x, y]

    return f


def cycle(p: dict, start: tuple[float, float], method: str = "DOP853", rtol: float = RTOL, atol: float = ATOL) -> dict:
    a = p["alpha"] - p["fishing"]
    c = p["gamma"] + p["fishing"]
    xs, ys = equilibrium(p)

    def x_max(_t: float, u: np.ndarray) -> float:
        return a - p["beta"] * u[1]  # x' / x: zero on the prey nullcline, falling at a maximum of x

    x_max.direction = -1  # type: ignore[attr-defined]

    def y_max(_t: float, u: np.ndarray) -> float:
        return p["delta"] * u[0] - c

    y_max.direction = -1  # type: ignore[attr-defined]

    def x_min(t: float, u: np.ndarray) -> float:
        return x_max(t, u)

    x_min.direction = 1  # type: ignore[attr-defined]

    def y_min(t: float, u: np.ndarray) -> float:
        return y_max(t, u)

    y_min.direction = 1  # type: ignore[attr-defined]

    # A period is at most a few times the small-oscillation period for these orbits; six of the longest suffice.
    span = 6.0 * 3.0 * small_period(p)
    sol = solve_ivp(rhs(p), (0.0, span), [start[0], start[1], 0.0, 0.0], method=method, rtol=rtol, atol=atol, events=(x_max, y_max, x_min, y_min), dense_output=True)
    if not sol.success:
        raise RuntimeError(f"{p}, {start}: {sol.message}")
    tx, ux = sol.t_events[0], sol.y_events[0]
    # A start on the nullcline is itself a maximum; it may or may not be reported at t = 0, so keep t > 0 only.
    keep = (tx > 1e-9) & (ux[:, 0] > xs)
    tx, ux = tx[keep], ux[keep]
    ty = sol.t_events[1]
    ty = ty[sol.y_events[1][:, 1] > ys]
    periods = np.diff(tx)
    t0, t1 = tx[-2], tx[-1]
    u0, u1 = ux[-2], ux[-1]
    T = t1 - t0
    lag = float(ty[ty > t0][0] - t0)
    # The orbit's extent over that period, at the events, and V along it from the dense output.
    def within(k: int, comp: int) -> float:
        t, u = sol.t_events[k], sol.y_events[k]
        sel = (t >= t0) & (t <= t1)
        return float(u[sel][0, comp])

    grid = np.linspace(t0, t1, 4001)
    xy = sol.sol(grid)[:2]
    v = conserved(p, xy[0], xy[1])
    return {
        "params": p,
        "start": list(start),
        "period": float(T),
        "lag": float(lag),
        "meanX": float((u1[2] - u0[2]) / T),
        "meanY": float((u1[3] - u0[3]) / T),
        "xMax": float(u1[0]),
        "xMin": within(2, 0),
        "yMax": within(1, 1),
        "yMin": within(3, 1),
        "V": float(conserved(p, start[0], start[1])),
        # How much V wanders over that period, and how much successive periods differ: both at the tolerance.
        "vDrift": float(np.max(np.abs(v - conserved(p, start[0], start[1])))),
        "periodSpread": float(np.max(np.abs(periods - periods[-1]))),
        "cycles": int(len(periods)),
    }


def cycle_by_radau(p: dict, start: tuple[float, float]) -> dict:
    return cycle(p, start, method="Radau", rtol=1e-11, atol=1e-11)


def build() -> dict:
    return {
        "id": "lotka-volterra-cycle",
        "description": "Lotka-Volterra orbits: period, predator lag, averages over a period, extent and V (SciPy DOP853, events)",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__},
        "cases": [cycle(p, start) for p, start in CASES],
    }
