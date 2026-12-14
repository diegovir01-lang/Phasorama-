"""Lorenz references: equilibria and their eigenvalues across rho, and the divergence of two nearby starts.

Mirrors packages/sims/src/lorenz/model.ts. Nothing here quotes a literature constant: the Hopf value is the
closed form sigma (sigma + beta + 3) / (sigma - beta - 1), and the growth rate of the separation is measured
on our own SciPy solution with the same definition the TypeScript test uses.
"""

from __future__ import annotations

import numpy as np
import scipy
from scipy.integrate import solve_ivp

from .eigen import lorenz_jacobian, sorted_eigvals

# (sigma, beta) pairs: the classic one, a larger sigma, and one with sigma <= beta + 1 (no Hopf bifurcation).
PARAMS = ((10.0, 8.0 / 3.0), (16.0, 4.0), (3.0, 3.0))
RHOS = (0.5, 2.0, 10.0, 20.0, 24.0, 28.0, 50.0, 99.6)


def hopf_rho(sigma: float, beta: float) -> float | None:
    return sigma * (sigma + beta + 3.0) / (sigma - beta - 1.0) if sigma > beta + 1.0 else None


def equilibria(sigma: float, rho: float, beta: float) -> list[tuple[str, tuple[float, float, float]]]:
    out = [("origin", (0.0, 0.0, 0.0))]
    if rho > 1.0:
        c = float(np.sqrt(beta * (rho - 1.0)))
        out += [("cPlus", (c, c, rho - 1.0)), ("cMinus", (-c, -c, rho - 1.0))]
    return out


def build_equilibria() -> dict:
    cases = []
    for sigma, beta in PARAMS:
        for rho in RHOS:
            for eq_id, point in equilibria(sigma, rho, beta):
                m = lorenz_jacobian(*point, sigma, rho, beta)
                cases.append({"sigma": sigma, "rho": rho, "beta": beta, "id": eq_id, "point": list(point), "eig": sorted_eigvals(m)})
    return {
        "id": "lorenz-equilibria",
        "description": "Lorenz equilibria and numpy.linalg.eigvals of the Jacobian at each, for several (sigma, rho, beta)",
        "numpy": np.__version__,
        "tolerance": 1e-12,
        "hopf": [{"sigma": s, "beta": b, "rho": hopf_rho(s, b)} for s, b in PARAMS],
        "cases": cases,
    }


# The "butterfly" preset: start A = (1, 1, 20), start B = A + (1e-9, 0, 0), frames every 0.01 s for 40 s.
DIVERGENCE = {"sigma": 10.0, "rho": 28.0, "beta": 8.0 / 3.0, "start": (1.0, 1.0, 20.0), "delta": 1e-9, "frame": 0.01, "frames": 4000}


def lorenz6(sigma: float, rho: float, beta: float):
    def f(_t: float, u: np.ndarray) -> np.ndarray:
        x, y, z, X, Y, Z = u
        return np.array([sigma * (y - x), x * (rho - z) - y, x * y - beta * z, sigma * (Y - X), X * (rho - Z) - Y, X * Y - beta * Z])

    return f


def separation_rate(times: np.ndarray, d: np.ndarray, start: float = 2.0, ceiling: float = 1e-3) -> float:
    """Least-squares slope of ln|delta| against t, for t >= start and before |delta| first reaches ceiling."""
    end = int(np.argmax(d >= ceiling)) if (d >= ceiling).any() else len(d)
    t, dd = times[:end], d[:end]
    mask = (t >= start) & (dd > 0)
    return float(np.polyfit(t[mask], np.log(dd[mask]), 1)[0])


def solve_divergence(method: str = "DOP853") -> tuple[np.ndarray, np.ndarray]:
    p = DIVERGENCE
    x, y, z = p["start"]
    u0 = [x, y, z, x + p["delta"], y, z]
    # The TypeScript frame times: (k * substeps) * dt, never accumulated.
    times = np.array([(k * 10) * 0.001 for k in range(p["frames"] + 1)])
    sol = solve_ivp(lorenz6(p["sigma"], p["rho"], p["beta"]), (0.0, times[-1]), u0, method=method, t_eval=times, rtol=1e-12, atol=1e-12)
    if not sol.success:
        raise RuntimeError(sol.message)
    u = sol.y.T
    return times, np.linalg.norm(u[:, 3:] - u[:, :3], axis=1)


def build_divergence() -> dict:
    times, d = solve_divergence()
    return {
        "id": "lorenz-divergence",
        "description": "Distance between two Lorenz starts 1e-9 apart (the butterfly preset), DOP853 rtol = atol = 1e-12",
        "params": {k: DIVERGENCE[k] for k in ("sigma", "rho", "beta")},
        "start": list(DIVERGENCE["start"]),
        "delta": DIVERGENCE["delta"],
        "scipy": scipy.__version__,
        "rate": separation_rate(times, d),
        "rateFrom": 2.0,
        "rateCeiling": 1e-3,
        "rateTolerance": 0.05,
        "firstAboveOne": float(times[int(np.argmax(d >= 1.0))]),
        "times": times.tolist(),
        "separation": d.tolist(),
    }
