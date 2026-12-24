"""SIR outbreak references: when the infections peak, how high, and how many are left susceptible at the end.

    s' = -beta s i,   i' = beta s i - gamma i,   r = 1 - s - i      (fractions of the population, days)

For each case a SciPy solution (DOP853, rtol = atol = 1e-12) runs until the infections are gone (i below 1e-13 of
the population, or 4000 days). solve_ivp's event location finds the peak, where i' changes sign, which happens
where s falls through gamma/beta; the time of the event, i there, and s at the end are recorded, with the largest
drift of H = s + i - ln(s)/R0 along the way. `outbreak_by_radau` repeats it with an implicit method (Radau),
which the tests require to agree.

Nothing here quotes a literature constant. The tests compare the numbers with what the lessons derive: the peak
height s0 + i0 - (1 + ln(R0 s0))/R0, the final-size equation ln(s_inf/s0) = -R0 (s0 + i0 - s_inf) (solved by
Brent's method, independently of the integration), H constant, and the peak time scaling as 1/gamma when R0 is
held fixed.
"""

from __future__ import annotations

import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.optimize import brentq

RTOL = 1e-12
ATOL = 1e-12
END = 1e-13

# (beta, gamma), (s0, i0): the laboratory's presets, and others across R0 from 1.2 to 8.
CASES: tuple[tuple[dict, tuple[float, float]], ...] = (
    ({"beta": 0.5, "gamma": 0.2}, (0.999, 0.001)),
    ({"beta": 0.5, "gamma": 0.2}, (0.599, 0.001)),
    ({"beta": 0.5, "gamma": 0.2}, (0.9, 0.1)),
    ({"beta": 0.5, "gamma": 0.2}, (0.7, 0.3)),
    ({"beta": 0.3, "gamma": 0.2}, (0.999, 0.001)),
    ({"beta": 0.25, "gamma": 0.1}, (0.999, 0.001)),
    ({"beta": 0.24, "gamma": 0.2}, (0.99, 0.01)),
    ({"beta": 0.8, "gamma": 0.1}, (0.9999, 0.0001)),
    ({"beta": 1.2, "gamma": 0.4}, (0.5, 0.005)),
)
# Starts that never grow (R0 s0 <= 1): the infections only fall, and there is no peak after the start.
FADING: tuple[tuple[dict, tuple[float, float]], ...] = (
    ({"beta": 0.5, "gamma": 0.2}, (0.349, 0.001)),
    ({"beta": 0.15, "gamma": 0.2}, (0.99, 0.01)),
)


def r0(p: dict) -> float:
    return p["beta"] / p["gamma"]


def conserved(p: dict, s: np.ndarray | float, i: np.ndarray | float) -> np.ndarray | float:
    return s + i - np.log(s) / r0(p)


def peak_formula(p: dict, s0: float, i0: float) -> float:
    R = r0(p)
    return s0 + i0 - (1.0 + np.log(R * s0)) / R


def final_formula(p: dict, s0: float, i0: float) -> float:
    """The root of ln(x/s0) + R0 (s0 + i0 - x) = 0 in (0, min(s0, 1/R0)], by Brent's method."""
    R = r0(p)
    g = lambda x: np.log(x / s0) + R * (s0 + i0 - x)  # noqa: E731
    hi = min(s0, 1.0 / R)
    if g(hi) <= 0:
        return hi
    return float(brentq(g, 1e-300, hi, xtol=1e-16, rtol=4 * np.finfo(float).eps, maxiter=500))


def rhs(p: dict):
    def f(_t: float, u: np.ndarray) -> list[float]:
        infections = p["beta"] * u[0] * u[1]
        return [-infections, infections - p["gamma"] * u[1]]

    return f


def outbreak(p: dict, start: tuple[float, float], method: str = "DOP853", rtol: float = RTOL, atol: float = ATOL) -> dict:
    level = p["gamma"] / p["beta"]

    def at_peak(_t: float, u: np.ndarray) -> float:
        return u[0] - level  # i' = i (beta s - gamma): changes sign where s falls through gamma/beta

    at_peak.direction = -1  # type: ignore[attr-defined]

    def gone(_t: float, u: np.ndarray) -> float:
        return u[1] - END

    gone.terminal = True  # type: ignore[attr-defined]
    gone.direction = -1  # type: ignore[attr-defined]

    sol = solve_ivp(rhs(p), (0.0, 4000.0), list(start), method=method, rtol=rtol, atol=atol, events=(at_peak, gone), dense_output=True)
    if not sol.success:
        raise RuntimeError(f"{p}, {start}: {sol.message}")
    peaks = sol.t_events[0]
    s_end, i_end = sol.y[0, -1], sol.y[1, -1]
    grid = np.linspace(0.0, sol.t[-1], 20001)
    si = sol.sol(grid)
    drift = float(np.max(np.abs(conserved(p, si[0], si[1]) - conserved(p, start[0], start[1]))))
    # s keeps falling a little after i drops below END: what is left to fall is at most R0 s * (the i still to
    # recover, about i_end), far below the tolerance, so s at the end stands for s_inf.
    return {
        "params": p,
        "start": list(start),
        "peakTime": float(peaks[0]) if len(peaks) else None,
        "peakI": float(sol.y_events[0][0][1]) if len(peaks) else None,
        "sEnd": float(s_end),
        "iEnd": float(i_end),
        "days": float(sol.t[-1]),
        "hDrift": drift,
    }


def outbreak_by_radau(p: dict, start: tuple[float, float]) -> dict:
    return outbreak(p, start, method="Radau", rtol=1e-11, atol=1e-13)


def build() -> dict:
    return {
        "id": "sir-outbreak",
        "description": "SIR outbreaks: peak time and height, susceptible share at the end and drift of H (SciPy DOP853, events)",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "end": END, "scipy": scipy.__version__, "numpy": np.__version__},
        "cases": [outbreak(p, start) for p, start in CASES + FADING],
    }
