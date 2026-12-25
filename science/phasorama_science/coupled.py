"""Two coupled oscillators: references for their normal modes, the exchange, and the steady swings under a drive.

    x1'' = -w0^2 x1 - kappa (x1 - x2) - gamma x1' + F cos(w t)
    x2'' = -w0^2 x2 - kappa (x2 - x1) - gamma x2'

Same equations as packages/sims/src/coupled-oscillators/model.ts.

SymPy derives what the lessons state: the stiffness matrix's eigenvalues w0^2 and w0^2 + 2 kappa with eigenvectors
(1, 1) and (1, -1); the normal coordinates q1 = (x1 + x2)/2 and q2 = (x1 - x2)/2, each obeying a single oscillator's
equation with half the push; the total energy as the sum of the two modes' energies; the beat x1 = cos(wbar t)
cos(D t / 2) from mass 1 alone; and the drive frequency sqrt(w0^2 + kappa) at which mass 1 stands still.

NumPy, independently of the modes: the frequencies and shapes from eigh on a grid of (w0, kappa), and the steady
swings by solving the complex 2 x 2 system (K - w^2 + i gamma w) X = (F, 0) on a grid of drive frequencies.

SciPy's DOP853 (rtol = atol = 1e-12) measures each preset's run as the laboratory measures its own, by event location
of the maxima and minima of x1 and x2: the period between the last two maxima and half of last maximum minus last
minimum. For the driven presets it measures again after 60/gamma, when the start is forgotten, and repeats the run
with an implicit method (Radau), which the tests require to agree. For the free presets it keeps the largest drift of
each mode's energy over the run, and for the exchange the share of the energy in each mass at t = pi/D.
"""

from __future__ import annotations

import math

import numpy as np
import scipy
import sympy as sp
from scipy.integrate import solve_ivp

from .systems import coupled_oscillators

RTOL = 1e-12
ATOL = 1e-12

W0 = 2.0
WEAK = 0.42
STRONG = 2.5


def _p(kappa: float, gamma: float = 0.0, force: float = 0.0, omega: float = W0) -> dict:
    return {"omega0": W0, "kappa": kappa, "gamma": gamma, "force": force, "omega": omega}


ABSORBER = math.sqrt(W0 * W0 + STRONG)

# (name, params, start [x1, v1, x2, v2], frames of 0.02 s): the laboratory's presets.
PRESETS: tuple[tuple[str, dict, list[float], int], ...] = (
    ("exchange", _p(WEAK), [1.0, 0.0, 0.0, 0.0], 1600),
    ("together", _p(STRONG), [0.8, 0.0, 0.8, 0.0], 500),
    ("opposite", _p(STRONG), [0.8, 0.0, -0.8, 0.0], 500),
    ("mixed", _p(STRONG), [1.0, 0.0, 0.0, 0.0], 630),
    ("first", _p(STRONG, 0.2, 0.5, W0), [0.0, 0.0, 0.0, 0.0], 3000),
    ("second", _p(STRONG, 0.2, 0.5, 3.0), [0.0, 0.0, 0.0, 0.0], 3000),
    ("absorber", _p(STRONG, 0.2, 0.5, ABSORBER), [0.0, 0.0, 0.0, 0.0], 3000),
)
FRAME = 0.02


def stiffness(p: dict) -> np.ndarray:
    w2, k = p["omega0"] ** 2, p["kappa"]
    return np.array([[w2 + k, -k], [-k, w2 + k]])


def modes(p: dict) -> dict:
    """Frequencies and shapes from NumPy's eigh, shapes scaled so that x1 = 1; with damping, the frequency each swings at."""
    vals, vecs = np.linalg.eigh(stiffness(p))
    order = np.argsort(vals)
    out = []
    for i in order:
        w = float(math.sqrt(vals[i]))
        q = w * w - p["gamma"] ** 2 / 4
        # Without coupling the two frequencies coincide and every shape is a mode: eigh's choice means nothing.
        shape = None if p["kappa"] == 0 else [1.0, float(vecs[1, i] / vecs[0, i])]
        out.append({"omega": w, "damped": math.sqrt(q) if q > 0 else None, "shape": shape})
    return {"modes": out}


def steady(p: dict, w: float) -> list[dict]:
    """The steady swings: solve (K - w^2 I + i gamma w I) X = (F, 0); x = Re(X e^{iwt}) = A cos(wt - phi)."""
    a = stiffness(p).astype(complex) + (-w * w + 1j * p["gamma"] * w) * np.eye(2)
    X = np.linalg.solve(a, np.array([p["force"], 0.0], dtype=complex))
    return [{"amplitude": float(abs(z)), "phase": float((-np.angle(z)) % (2 * math.pi))} for z in X]


def symbolic() -> dict:
    w0, k, g, F, w, t = sp.symbols("omega0 kappa gamma F omega t", positive=True)
    K = sp.Matrix([[w0**2 + k, -k], [-k, w0**2 + k]])
    vals = sorted(K.eigenvals().keys(), key=lambda e: sp.count_ops(e))
    vecs = {}
    for val, _mult, basis in K.eigenvects():
        v = basis[0] / basis[0][0]
        vecs[sp.simplify(val - w0**2)] = [sp.simplify(v[0]), sp.simplify(v[1])]

    # Normal coordinates: q1'' and q2'' from the equations of motion, in terms of q1, q2 only.
    q1, q2, r1, r2 = sp.symbols("q1 q2 r1 r2")
    x1, x2, v1, v2 = q1 + q2, q1 - q2, r1 + r2, r1 - r2
    a1 = -(w0**2) * x1 - k * (x1 - x2) - g * v1 + F * sp.cos(w * t)
    a2 = -(w0**2) * x2 - k * (x2 - x1) - g * v2
    q1dd = sp.expand((a1 + a2) / 2)
    q2dd = sp.expand((a1 - a2) / 2)
    decoupled1 = sp.simplify(q1dd - (-(w0**2) * q1 - g * r1 + F / 2 * sp.cos(w * t))) == 0
    decoupled2 = sp.simplify(q2dd - (-(w0**2 + 2 * k) * q2 - g * r2 + F / 2 * sp.cos(w * t))) == 0

    # Energy: masses plus coupling equals the two modes' energies.
    energy = v1**2 / 2 + v2**2 / 2 + w0**2 * (x1**2 + x2**2) / 2 + k * (x1 - x2) ** 2 / 2
    modes_energy = (r1**2 + w0**2 * q1**2) + (r2**2 + (w0**2 + 2 * k) * q2**2)
    energy_split = sp.simplify(sp.expand(energy - modes_energy)) == 0

    # From mass 1 alone at rest: x1 = (cos w1 t + cos w2 t)/2 = cos(wbar t) cos(D t / 2).
    w1, w2 = sp.symbols("omega1 omega2", positive=True)
    beat = sp.simplify(sp.expand_trig((sp.cos(w1 * t) + sp.cos(w2 * t)) / 2 - sp.cos((w1 + w2) / 2 * t) * sp.cos((w2 - w1) / 2 * t))) == 0

    # Undamped steady swing of mass 1: X1 = (F/2)(1/(w1^2 - w^2) + 1/(w2^2 - w^2)); zero where its numerator is.
    X1 = F / 2 * (1 / (w0**2 - w**2) + 1 / (w0**2 + 2 * k - w**2))
    num = sp.numer(sp.together(X1))
    roots = [r for r in sp.solve(sp.Eq(num, 0), w) if r.is_positive is not False]
    return {
        "eigenvalues": [str(v) for v in vals],
        "shapes": {str(key): [str(c) for c in val] for key, val in vecs.items()},
        "normalDecouples": bool(decoupled1 and decoupled2),
        "energyIsSumOfModes": bool(energy_split),
        "beatIdentity": bool(beat),
        "antiresonance": [str(r) for r in roots],
    }


def _solve(p: dict, start: list[float], span: float, method: str = "DOP853"):
    rhs = coupled_oscillators(p["omega0"], p["kappa"], p["gamma"], p["force"], p["omega"])

    def ev(i: int, direction: int):
        def f(_t: float, u: np.ndarray) -> float:
            return u[i]

        f.direction = direction  # type: ignore[attr-defined]
        return f

    fastest = max(math.sqrt(p["omega0"] ** 2 + 2 * p["kappa"]), p["omega"])
    sol = solve_ivp(
        rhs,
        (0.0, span),
        start,
        method=method,
        rtol=RTOL,
        atol=ATOL,
        events=(ev(1, -1), ev(1, 1), ev(3, -1), ev(3, 1)),
        dense_output=True,
        max_step=2 * math.pi / fastest / 20,
    )
    if not sol.success:
        raise RuntimeError(f"{p}: {sol.message}")
    return sol


def _swing(sol, mass: int) -> dict:
    """Period between the last two maxima and half of last maximum minus last minimum, as measureSwing does."""
    i = 2 * mass
    tmax, xmax = sol.t_events[i], sol.y_events[i][:, 2 * mass] if len(sol.t_events[i]) else np.array([])
    tmin, xmin = sol.t_events[i + 1], sol.y_events[i + 1][:, 2 * mass] if len(sol.t_events[i + 1]) else np.array([])
    keep, keepn = tmax > 1e-9, tmin > 1e-9
    tmax, xmax, tmin, xmin = tmax[keep], xmax[keep], tmin[keepn], xmin[keepn]
    return {
        "period": float(tmax[-1] - tmax[-2]) if len(tmax) >= 2 else None,
        "amplitude": float(0.5 * (xmax[-1] - xmin[-1])) if len(tmax) and len(xmin) else None,
        "maxima": int(len(tmax)),
        "firstMax": float(tmax[0]) if len(tmax) else None,
    }


def _mode_energies(p: dict, u: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    w2 = p["omega0"] ** 2
    q1, r1 = (u[0] + u[2]) / 2, (u[1] + u[3]) / 2
    q2, r2 = (u[0] - u[2]) / 2, (u[1] - u[3]) / 2
    return r1 * r1 + w2 * q1 * q1, r2 * r2 + (w2 + 2 * p["kappa"]) * q2 * q2


def _mass_energies(p: dict, u: np.ndarray) -> tuple[float, float, float]:
    w2 = p["omega0"] ** 2
    e1 = 0.5 * u[1] ** 2 + 0.5 * w2 * u[0] ** 2
    e2 = 0.5 * u[3] ** 2 + 0.5 * w2 * u[2] ** 2
    c = 0.5 * p["kappa"] * (u[0] - u[2]) ** 2
    return float(e1), float(e2), float(c)


def measure(name: str, p: dict, start: list[float], frames: int, method: str = "DOP853") -> dict:
    span = frames * FRAME
    sol = _solve(p, start, span, method)
    out: dict = {"mass1": _swing(sol, 0), "mass2": _swing(sol, 1)}
    if p["force"] == 0:
        t = np.linspace(0.0, span, 4001)
        u = sol.sol(t)
        m1, m2 = _mode_energies(p, u)
        out["modeEnergy"] = [float(m1[0]), float(m2[0])]
        out["modeDrift"] = [float(np.max(np.abs(m1 - m1[0]))), float(np.max(np.abs(m2 - m2[0])))]
        md = modes(p)["modes"]
        gap = md[1]["omega"] - md[0]["omega"]
        if gap > 0 and math.pi / gap <= span and min(out["modeEnergy"]) > 0:
            e1, e2, c = _mass_energies(p, sol.sol(math.pi / gap))
            total = sum(_mass_energies(p, np.array(start)))
            out["atTransfer"] = {"time": math.pi / gap, "mass1": e1 / total, "mass2": e2 / total, "coupling": c / total}
    return out


def settled(p: dict) -> dict:
    span = 60.0 / p["gamma"]
    sol = _solve(p, [0.0, 0.0, 0.0, 0.0], span)
    return {"span": span, "mass1": _swing(sol, 0), "mass2": _swing(sol, 1)}


def build() -> dict:
    presets = []
    for name, p, start, frames in PRESETS:
        entry = {"preset": name, "params": p, "start": start, "frames": frames, **modes(p), "run": measure(name, p, start, frames)}
        if p["force"] > 0:
            entry["steady"] = steady(p, p["omega"])
            entry["long"] = settled(p)
        presets.append(entry)
    grid = []
    for w0 in (0.5, 1.0, 2.0, 3.0):
        for kappa in (0.0, 0.42, 1.0, 2.5, 4.0):
            p = {"omega0": w0, "kappa": kappa, "gamma": 0.0, "force": 0.0, "omega": 1.0}
            grid.append({"omega0": w0, "kappa": kappa, **modes(p)})
    drive = _p(STRONG, 0.2, 0.5)
    response = [{"omega": round(0.1 * i, 10), "swings": steady({**drive, "omega": 0.1 * i}, 0.1 * i)} for i in range(1, 51)]
    return {
        "id": "coupled-oscillators-structure",
        "description": "Two coupled oscillators: modes and normal coordinates (SymPy), frequencies (NumPy eigh), steady swings (complex solve), each preset measured on a DOP853 run",
        "reference": {"method": "DOP853", "rtol": RTOL, "atol": ATOL, "scipy": scipy.__version__, "numpy": np.__version__, "sympy": sp.__version__},
        "symbolic": symbolic(),
        "presets": presets,
        "grid": grid,
        "response": {"params": drive, "cases": response},
    }


def by_radau(name: str) -> dict:
    for n, p, start, frames in PRESETS:
        if n == name:
            return measure(n, p, start, frames, method="Radau")
    raise KeyError(name)
