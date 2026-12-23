"""Driven oscillator references: the swing a run measures, and the steady swing it settles into.

    x'' + gamma x' + omega0^2 x = F cos(omega t)

For each case a SciPy solution (DOP853, rtol = atol = 1e-12) from rest is searched with solve_ivp's event location
for the maxima and minima of x (v falls or rises through zero). Two measurements are kept:

- `run`: over the case's duration, exactly as the laboratory measures its own run: the last two maxima give the
  period, the last maximum and the last minimum the amplitude, and the last maximum's time the lag behind the
  drive, omega t mod 2 pi. These still carry what is left of the transient; the TypeScript measurement of the same
  run must match them.
- `long`: the same measured after 60/gamma, when the transient has fallen below e^-30 of its size, together with
  the average power the drive puts in and the damping takes out over one drive period. `driven_by_radau` repeats
  the run measurement with an implicit method (Radau), which the tests require to agree.

Nothing here quotes a literature constant. The tests compare the long-run numbers with what the lessons derive:
A = F / sqrt((omega0^2 - omega^2)^2 + (gamma omega)^2), tan phi = gamma omega / (omega0^2 - omega^2), power in =
power out = gamma omega^2 A^2 / 2, half power exactly gamma apart in omega, and the peak at sqrt(omega0^2 - gamma^2/2).
"""

from __future__ import annotations

import numpy as np
import scipy
from scipy.integrate import solve_ivp

RTOL = 1e-12
ATOL = 1e-12


def _p(omega0: float, gamma: float, force: float, omega: float) -> dict:
    return {"omega0": omega0, "gamma": gamma, "force": force, "omega": omega}


def half_power_points(omega0: float, gamma: float) -> tuple[float, float]:
    r = float(np.sqrt(gamma * gamma / 4 + omega0 * omega0))
    return r - gamma / 2, r + gamma / 2


_LOW, _HIGH = half_power_points(2.0, 0.4)
_PEAK = float(np.sqrt(4.0 - 0.2 * 0.2 / 2))

# (params, duration in s). The four laboratory presets first, then a sweep across the resonance curve at Q = 5
# (with both half-power points), then three drives about the peak at Q = 10.
CASES: tuple[tuple[dict, float], ...] = (
    (_p(2.0, 0.4, 1.0, 1.5), 40.0),
    (_p(2.0, 0.2, 1.0, 2.0), 60.0),
    (_p(2.0, 0.05, 1.0, 1.8), 80.0),
    (_p(2.0, 0.4, 1.0, 4.0), 30.0),
    *((_p(2.0, 0.4, 1.0, w), 60.0) for w in (0.5, 1.0, _LOW, 1.9, 2.0, _HIGH, 2.5, 3.0)),
    *((_p(2.0, 0.2, 1.0, w), 80.0) for w in (1.98, _PEAK, 2.01)),
)


def steady(p: dict) -> tuple[float, float]:
    a = p["omega0"] ** 2 - p["omega"] ** 2
    b = p["gamma"] * p["omega"]
    return p["force"] / float(np.hypot(a, b)), float(np.arctan2(b, a))


def rhs(p: dict):
    k = p["omega0"] ** 2

    def f(t: float, u: np.ndarray) -> list[float]:
        return [u[1], p["force"] * np.cos(p["omega"] * t) - p["gamma"] * u[1] - k * u[0]]

    return f


def _wrap(phase: float) -> float:
    """omega t mod 2 pi, then a lag past 3 pi / 2 reported as a small lead (negative), as the TypeScript does."""
    phase = phase % (2 * np.pi)
    return phase - 2 * np.pi if phase > 1.5 * np.pi else phase


def _solve(p: dict, span: float, method: str, rtol: float, atol: float):
    def v_down(_t: float, u: np.ndarray) -> float:
        return u[1]

    v_down.direction = -1  # type: ignore[attr-defined]

    def v_up(_t: float, u: np.ndarray) -> float:
        return u[1]

    v_up.direction = 1  # type: ignore[attr-defined]
    # A step cap keeps every extremum resolved: at most a twentieth of the fastest period.
    cap = 2 * np.pi / max(p["omega"], p["omega0"]) / 20
    sol = solve_ivp(rhs(p), (0.0, span), [0.0, 0.0], method=method, rtol=rtol, atol=atol, events=(v_down, v_up), dense_output=True, max_step=cap)
    if not sol.success:
        raise RuntimeError(f"{p}: {sol.message}")
    return sol


def _swing(sol, omega: float) -> dict:
    # A start at rest has v = 0 at t = 0; only extrema after it count.
    tmax, xmax = sol.t_events[0], sol.y_events[0][:, 0]
    tmin, xmin = sol.t_events[1], sol.y_events[1][:, 0]
    keep, keepn = tmax > 1e-9, tmin > 1e-9
    tmax, xmax, tmin, xmin = tmax[keep], xmax[keep], tmin[keepn], xmin[keepn]
    return {
        "period": float(tmax[-1] - tmax[-2]),
        "amplitude": float(0.5 * (xmax[-1] - xmin[-1])),
        "phase": float(_wrap(omega * tmax[-1])),
        "lastMax": float(tmax[-1]),
        "maxima": int(len(tmax)),
    }


def measure(p: dict, duration: float, method: str = "DOP853", rtol: float = RTOL, atol: float = ATOL) -> dict:
    return _swing(_solve(p, duration, method, rtol, atol), p["omega"])


def settled(p: dict) -> dict:
    span = 60.0 / p["gamma"]
    sol = _solve(p, span, "DOP853", RTOL, atol=ATOL)
    out = _swing(sol, p["omega"])
    # One drive period ending at the last maximum: the trapezoid rule is spectrally accurate for a periodic integrand.
    T = 2 * np.pi / p["omega"]
    t = np.linspace(out["lastMax"] - T, out["lastMax"], 4001)
    v = sol.sol(t)[1]
    out["powerIn"] = float(np.trapezoid(p["force"] * np.cos(p["omega"] * t) * v, t) / T)
    out["powerOut"] = float(np.trapezoid(p["gamma"] * v * v, t) / T)
    out["span"] = span
    return out


def build() -> dict:
    cases = []
    for p, duration in CASES:
        amplitude, phase = steady(p)
        cases.append({"params": p, "duration": duration, "run": measure(p, duration), "long": settled(p), "theory": {"amplitude": amplitude, "phase": phase}})
    return {
        "id": "driven-oscillator-response",
        "description": "Driven oscillator from rest: the swing measured over each run and after the transient has died, with the power balance (SciPy DOP853, events)",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__},
        "cases": cases,
    }


def driven_by_radau(p: dict, duration: float) -> dict:
    return measure(p, duration, method="Radau", rtol=1e-12, atol=1e-12)
