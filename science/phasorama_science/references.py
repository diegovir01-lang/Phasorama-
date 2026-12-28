"""Generates and checks reference fixtures.

Each fixture holds a SciPy solve_ivp solution (DOP853, rtol = atol = 1e-12) at the frame times of a
fixed-step run. The TypeScript tests must match it within 1e-9 scaled error, so the reference is computed
about 1000 times tighter than the tolerance and the test measures our error, not SciPy's.

Usage (from science/):  python -m phasorama_science.references [--check]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import scipy
from scipy.integrate import solve_ivp

from .systems import SYSTEMS, System

FIXTURES = Path(__file__).resolve().parent.parent / "fixtures"
RTOL = 1e-12
ATOL = 1e-12


def solve(system: System, method: str = "DOP853", rtol: float = RTOL, atol: float = ATOL) -> np.ndarray:
    t = system.times()
    sol = solve_ivp(system.rhs, (t[0], t[-1]), list(system.initial), method=method, t_eval=t, rtol=rtol, atol=atol)
    if not sol.success:
        raise RuntimeError(f"{system.id}: {sol.message}")
    return sol.y.T


def scaled_error(a: np.ndarray, b: np.ndarray) -> float:
    """max |a - b| over all frames and components, divided by max |b|: the metric the TS tests use."""
    return float(np.max(np.abs(a - b)) / np.max(np.abs(b)))


def build(system: System) -> dict:
    states = solve(system)
    return {
        "id": system.id,
        "description": system.description,
        "params": system.params,
        "initial": list(system.initial),
        "t0": system.t0,
        "dt": system.dt,
        "substeps": system.substeps,
        "frames": system.frames,
        "tolerance": system.tolerance,
        "reference": {
            "method": "DOP853",
            "rtol": RTOL,
            "atol": ATOL,
            "scipy": scipy.__version__,
            "numpy": np.__version__,
        },
        "times": system.times().tolist(),
        "states": states.tolist(),
    }


def path_for(system_id: str) -> Path:
    return FIXTURES / f"{system_id}.json"


def write_eigen(check: bool) -> int:
    from .eigen import build as build_eigen

    data = build_eigen()
    path = path_for("eigen")
    if check:
        stored = json.loads(path.read_text())
        a = np.array([z for c in data["cases"] for z in c["eig"]])
        b = np.array([z for c in stored["cases"] for z in c["eig"]])
        ok = a.shape == b.shape and float(np.max(np.abs(a - b))) <= 1e-12 * float(np.max(np.abs(b)))
        print(f"eigen: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['cases'])} matrices)")
    return 0


def write_period(check: bool) -> int:
    from .period import build as build_period

    data = build_period()
    path = path_for("pendulum-period")
    if check:
        stored = json.loads(path.read_text())
        a = np.array([[c["m"], c["K"], c["ratio"]] for c in data["cases"]])
        b = np.array([[c["m"], c["K"], c["ratio"]] for c in stored["cases"]])
        ok = a.shape == b.shape and float(np.max(np.abs(a - b) / np.abs(b))) <= 1e-14
        print(f"pendulum-period: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['cases'])} amplitudes)")
    return 0


def write_lorenz(check: bool) -> int:
    from .lorenz import build_divergence, build_equilibria

    status = 0
    eq = build_equilibria()
    path = path_for("lorenz-equilibria")
    if check:
        stored = json.loads(path.read_text())
        a = np.array([z for c in eq["cases"] for z in c["eig"]])
        b = np.array([z for c in stored["cases"] for z in c["eig"]])
        ok = a.shape == b.shape and float(np.max(np.abs(a - b))) <= 1e-13 * float(np.max(np.abs(b)))
        print(f"lorenz-equilibria: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        status |= 0 if ok else 1
    else:
        path.write_text(json.dumps(eq, separators=(",", ":")) + "\n")
        print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(eq['cases'])} equilibria)")
    div = build_divergence()
    path = path_for("lorenz-divergence")
    if check:
        stored = json.loads(path.read_text())
        ok = abs(div["rate"] - stored["rate"]) <= 1e-6 * abs(stored["rate"])
        print(f"lorenz-divergence: rate {div['rate']:.6f} vs stored {stored['rate']:.6f} {'ok' if ok else 'MISMATCH'}")
        status |= 0 if ok else 1
    else:
        path.write_text(json.dumps(div, separators=(",", ":")) + "\n")
        print(f"wrote {path.relative_to(FIXTURES.parent)} (rate {div['rate']:.4f}, |delta| > 1 at t = {div['firstAboveOne']})")
    return status


def write_taylor(check: bool) -> int:
    from .taylor import build as build_taylor

    data = build_taylor()
    path = path_for("taylor")
    if check:
        ok = json.loads(path.read_text()) == data
        print(f"taylor: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"taylor: wrote {path.name}")
    return 0


def write_vdp(check: bool) -> int:
    from .vdp import build as build_vdp

    data = build_vdp()
    path = path_for("van-der-pol-cycle")
    if check:
        stored = json.loads(path.read_text())
        a = np.array([[c["period"], c["amplitude"], c["yMax"]] for c in data["cases"]])
        b = np.array([[c["period"], c["amplitude"], c["yMax"]] for c in stored["cases"]])
        ok = a.shape == b.shape and float(np.max(np.abs(a - b) / np.abs(b))) <= 1e-10
        print(f"van-der-pol-cycle: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['cases'])} values of mu)")
    return 0


def write_lv(check: bool) -> int:
    from .lv import build as build_lv

    data = build_lv()
    path = path_for("lotka-volterra-cycle")
    keys = ("period", "lag", "meanX", "meanY", "xMin", "xMax", "yMin", "yMax")
    if check:
        stored = json.loads(path.read_text())
        a = np.array([[c[k] for k in keys] for c in data["cases"]])
        b = np.array([[c[k] for k in keys] for c in stored["cases"]])
        ok = a.shape == b.shape and float(np.max(np.abs(a - b) / np.abs(b))) <= 1e-10
        print(f"lotka-volterra-cycle: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['cases'])} orbits)")
    return 0


def write_driven(check: bool) -> int:
    from .driven import build as build_driven

    data = build_driven()
    path = path_for("driven-oscillator-response")
    rows = lambda d: np.array([[c[part][k] for part in ("run", "long") for k in ("period", "amplitude", "phase")] for c in d["cases"]])
    if check:
        stored = json.loads(path.read_text())
        a, b = rows(data), rows(stored)
        ok = a.shape == b.shape and float(np.max(np.abs(a - b) / np.maximum(np.abs(b), 1e-3))) <= 1e-9
        print(f"driven-oscillator-response: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['cases'])} drives)")
    return 0


def write_sir(check: bool) -> int:
    from .sir import build as build_sir

    data = build_sir()
    path = path_for("sir-outbreak")
    rows = lambda d: np.array([[c[k] if c[k] is not None else 0.0 for k in ("peakTime", "peakI", "sEnd")] for c in d["cases"]])
    if check:
        stored = json.loads(path.read_text())
        a, b = rows(data), rows(stored)
        ok = a.shape == b.shape and float(np.max(np.abs(a - b) / np.maximum(np.abs(b), 1e-3))) <= 1e-9
        print(f"sir-outbreak: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['cases'])} outbreaks)")
    return 0


def write_linear_maps(check: bool) -> int:
    from .linear_maps import build as build_maps

    data = build_maps()
    path = path_for("linear-maps")
    rows = lambda d: np.array([[c["det"], c["trace"], *c["sigma"], *(x for im in c["images"] for x in im)] for c in d["cases"]])
    if check:
        stored = json.loads(path.read_text())
        a, b = rows(data), rows(stored)
        ok = a.shape == b.shape and [c["m"] for c in data["cases"]] == [c["m"] for c in stored["cases"]]
        ok = ok and float(np.max(np.abs(a - b))) <= 1e-12
        print(f"linear-maps: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['cases'])} matrices)")
    return 0


def write_riemann(check: bool) -> int:
    from .riemann import build as build_riemann

    data = build_riemann()
    path = path_for("riemann")
    if check:
        ok = json.loads(path.read_text()) == data
        print(f"riemann: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"riemann: wrote {path.name} ({len(data['sums'])} sums)")
    return 0


def write_logistic_map(check: bool) -> int:
    from .logistic_map import build as build_logistic_map

    data = build_logistic_map()
    path = path_for("logistic-map")
    if check:
        ok = json.loads(path.read_text()) == data
        print(f"logistic-map: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"logistic-map: wrote {path.name} ({len(data['doublings'])} doublings)")
    return 0


def write_double_well(check: bool) -> int:
    from .double_well import build as build_double_well
    from .double_well import matches

    data = build_double_well()
    path = path_for("double-well-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = matches(data, stored, _close)
        print(f"double-well-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"double-well-structure: wrote {path.name} ({len(data['equilibria'])} cases, {len(data['fates'])} fates)")
    return 0


def write_orbits(check: bool) -> int:
    from .orbits import build as build_orbits

    data = build_orbits()
    path = path_for("orbits-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-10)
        print(f"orbits-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"orbits-structure: wrote {path.name} ({len(data['grid'])} grid starts, {len(data['kepler'])} Kepler tables)")
    return 0


def write_coupled(check: bool) -> int:
    from .coupled import build as build_coupled

    data = build_coupled()
    path = path_for("coupled-oscillators-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"coupled-oscillators-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"coupled-oscillators-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['grid'])} grid cases)")
    return 0


def write_string(check: bool) -> int:
    from .string import build as build_string

    data = build_string()
    path = path_for("vibrating-string-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"vibrating-string-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"vibrating-string-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['grid'])} grid starts, {len(data['chain'])} DOP853 runs)")
    return 0


def write_projectile(check: bool) -> int:
    from .projectile import build as build_projectile

    data = build_projectile()
    path = path_for("projectile-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"projectile-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"projectile-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['linearGrid'])} linear and {len(data['verticalGrid'])} vertical launches)")
    return 0


def write_accelerated_motion(check: bool) -> int:
    from .accelerated_motion import build as build_motion

    data = build_motion()
    path = path_for("accelerated-motion-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"accelerated-motion-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"accelerated-motion-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['grid'])} random runs)")
    return 0


def write_newton_block(check: bool) -> int:
    from .newton_block import build as build_block

    data = build_block()
    path = path_for("newton-block-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"newton-block-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"newton-block-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['grid'])} random runs)")
    return 0


def write_work_block(check: bool) -> int:
    from .work_block import build as build_work

    data = build_work()
    path = path_for("work-block-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"work-block-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"work-block-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['grid'])} random runs)")
    return 0


def write_energy_track(check: bool) -> int:
    from .energy_track import build as build_energy

    data = build_energy()
    path = path_for("energy-track-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"energy-track-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"energy-track-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['grid'])} random runs)")
    return 0


def write_friction_track(check: bool) -> int:
    from .friction_track import build as build_friction

    data = build_friction()
    path = path_for("friction-track-structure")
    if check:
        stored = json.loads(path.read_text())
        ok = _close(data, stored, 1e-9)
        print(f"friction-track-structure: regenerated vs stored {'ok' if ok else 'MISMATCH'}")
        return 0 if ok else 1
    path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"friction-track-structure: wrote {path.name} ({len(data['presets'])} presets, {len(data['grid'])} random runs)")
    return 0


def _close(a, b, rel: float) -> bool:
    """Same structure and strings, and every number within rel (relative, or absolute below 1)."""
    if isinstance(a, dict):
        return isinstance(b, dict) and a.keys() == b.keys() and all(_close(a[k], b[k], rel) for k in a if k != "reference")
    if isinstance(a, list):
        return isinstance(b, list) and len(a) == len(b) and all(_close(x, y, rel) for x, y in zip(a, b))
    if isinstance(a, float) or isinstance(b, float):
        return abs(a - b) <= rel * max(1.0, abs(b))
    return a == b


def main(argv: list[str]) -> int:
    check = "--check" in argv
    FIXTURES.mkdir(exist_ok=True)
    status = write_eigen(check)
    status |= write_period(check)
    status |= write_lorenz(check)
    status |= write_taylor(check)
    status |= write_vdp(check)
    status |= write_lv(check)
    status |= write_driven(check)
    status |= write_sir(check)
    status |= write_linear_maps(check)
    status |= write_riemann(check)
    status |= write_logistic_map(check)
    status |= write_double_well(check)
    status |= write_orbits(check)
    status |= write_coupled(check)
    status |= write_string(check)
    status |= write_projectile(check)
    status |= write_accelerated_motion(check)
    status |= write_newton_block(check)
    status |= write_work_block(check)
    status |= write_energy_track(check)
    status |= write_friction_track(check)
    for system in SYSTEMS.values():
        data = build(system)
        path = path_for(system.id)
        if check:
            stored = json.loads(path.read_text())
            err = scaled_error(np.array(data["states"]), np.array(stored["states"]))
            ok = err <= 1e-11
            print(f"{system.id}: regenerated vs stored scaled error {err:.2e} {'ok' if ok else 'MISMATCH'}")
            status |= 0 if ok else 1
        else:
            path.write_text(json.dumps(data, indent=None, separators=(",", ":")) + "\n")
            print(f"wrote {path.relative_to(FIXTURES.parent)} ({len(data['states'])} frames)")
    return status


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
