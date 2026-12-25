"""Systems with reference fixtures. Each mirrors a TypeScript model; keep the equations identical."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

import numpy as np

RHS = Callable[[float, np.ndarray], np.ndarray]


@dataclass(frozen=True)
class System:
    id: str
    description: str
    params: dict[str, float]
    initial: tuple[float, ...]
    t0: float
    dt: float
    substeps: int
    frames: int
    rhs: RHS
    # Scaled error the TypeScript run must stay under (written into the fixture).
    tolerance: float = 1e-9

    def times(self) -> np.ndarray:
        # Same formula as sim-core's frameTime: t0 + (k * substeps) * dt, never accumulated.
        return np.array([self.t0 + (k * self.substeps) * self.dt for k in range(self.frames + 1)])


def damped_oscillator(omega: float, zeta: float) -> RHS:
    def f(_t: float, y: np.ndarray) -> np.ndarray:
        return np.array([y[1], -2.0 * zeta * omega * y[1] - omega * omega * y[0]])

    return f


def damped_oscillator_exact(omega: float, zeta: float, x0: float, v0: float, t: np.ndarray) -> np.ndarray:
    """Closed form for the underdamped case (0 <= zeta < 1)."""
    wd = omega * np.sqrt(1.0 - zeta * zeta)
    a = x0
    b = (v0 + zeta * omega * x0) / wd
    e = np.exp(-zeta * omega * t)
    c, s = np.cos(wd * t), np.sin(wd * t)
    x = e * (a * c + b * s)
    v = e * ((-zeta * omega) * (a * c + b * s) + (-a * wd * s + b * wd * c))
    return np.stack([x, v], axis=1)


def van_der_pol(mu: float) -> RHS:
    def f(_t: float, y: np.ndarray) -> np.ndarray:
        return np.array([y[1], mu * (1.0 - y[0] * y[0]) * y[1] - y[0]])

    return f


def pendulum(g: float, length: float, gamma: float) -> RHS:
    """theta'' = -(g/L) sin(theta) - gamma theta'. Same equation as packages/sims/src/pendulum/model.ts."""

    def f(_t: float, y: np.ndarray) -> np.ndarray:
        return np.array([y[1], -(g / length) * np.sin(y[0]) - gamma * y[1]])

    return f


def lorenz(sigma: float, rho: float, beta: float) -> RHS:
    """x' = sigma (y - x), y' = x (rho - z) - y, z' = x y - beta z. Same as packages/sims/src/lorenz/model.ts."""

    def f(_t: float, u: np.ndarray) -> np.ndarray:
        x, y, z = u
        return np.array([sigma * (y - x), x * (rho - z) - y, x * y - beta * z])

    return f


def linear_plane(a: float, b: float, c: float, d: float) -> RHS:
    """x' = a x + b y, y' = c x + d y. Same as packages/sims/src/linear-plane/model.ts."""

    def f(_t: float, u: np.ndarray) -> np.ndarray:
        return np.array([a * u[0] + b * u[1], c * u[0] + d * u[1]])

    return f


def linear_plane_exact(a: float, b: float, c: float, d: float, u0: tuple[float, ...], t: np.ndarray) -> np.ndarray:
    """e^{At} u0 from scipy.linalg.expm, frame by frame: an independent check of the closed form the TS model uses."""
    from scipy.linalg import expm

    A = np.array([[a, b], [c, d]])
    return np.array([expm(A * tk) @ np.array(u0) for tk in t])


def lotka_volterra(alpha: float, beta: float, gamma: float, delta: float, fishing: float, capacity: float | None) -> RHS:
    """x' = alpha x (1 - x/K) - f x - beta x y, y' = delta x y - (gamma + f) y; capacity None drops (1 - x/K).
    Same as packages/sims/src/lotka-volterra/model.ts."""
    crowd = 0.0 if capacity is None else alpha / capacity

    def f(_t: float, u: np.ndarray) -> np.ndarray:
        x, y = u[0], u[1]
        return np.array([x * (alpha - fishing - crowd * x - beta * y), y * (delta * x - (gamma + fishing))])

    return f


def driven_oscillator(omega0: float, gamma: float, force: float, omega: float) -> RHS:
    """x'' + gamma x' + omega0^2 x = F cos(omega t), state [x, v]. Same as packages/sims/src/driven-oscillator/model.ts."""
    k = omega0 * omega0

    def f(t: float, u: np.ndarray) -> np.ndarray:
        return np.array([u[1], force * np.cos(omega * t) - gamma * u[1] - k * u[0]])

    return f


def sir(beta: float, gamma: float) -> RHS:
    """s' = -beta s i, i' = beta s i - gamma i, state [s, i] as fractions of the population, time in days.
    Same as packages/sims/src/sir/model.ts."""

    def f(_t: float, u: np.ndarray) -> np.ndarray:
        infections = beta * u[0] * u[1]
        return np.array([-infections, infections - gamma * u[1]])

    return f


def double_well(gamma: float, force: float) -> RHS:
    """x' = y, y' = x - x^3 - gamma y + F, state [x, y]. Same as packages/sims/src/double-well/model.ts."""

    def f(_t: float, u: np.ndarray) -> np.ndarray:
        x, y = u[0], u[1]
        return np.array([y, x - x * x * x - gamma * y + force])

    return f


def coupled_oscillators(omega0: float, kappa: float, gamma: float, force: float, omega: float) -> RHS:
    """x1'' = -w0^2 x1 - kappa (x1 - x2) - gamma x1' + F cos(w t), x2'' = -w0^2 x2 - kappa (x2 - x1) - gamma x2',
    state [x1, v1, x2, v2]. Same as packages/sims/src/coupled-oscillators/model.ts."""
    w2 = omega0 * omega0

    def f(t: float, u: np.ndarray) -> np.ndarray:
        pull = kappa * (u[0] - u[2])
        return np.array([u[1], -w2 * u[0] - pull - gamma * u[1] + force * np.cos(omega * t), u[3], -w2 * u[2] + pull - gamma * u[3]])

    return f


def orbit(mass: float) -> RHS:
    """r'' = -GM r / |r|^3 with GM = 4 pi^2 M (AU and years), state [x, y, vx, vy]. Same as packages/sims/src/orbits/model.ts."""
    k = 4.0 * np.pi * np.pi * mass

    def f(_t: float, u: np.ndarray) -> np.ndarray:
        x, y = u[0], u[1]
        r3 = (x * x + y * y) ** 1.5
        return np.array([u[2], u[3], -k * x / r3, -k * y / r3])

    return f


SYSTEMS: dict[str, System] = {
    "damped-oscillator": System(
        id="damped-oscillator",
        description="x'' + 2 zeta omega x' + omega^2 x = 0, state [x, v]",
        params={"omega": 2.0, "zeta": 0.1},
        initial=(1.0, 0.0),
        t0=0.0,
        dt=0.001,
        substeps=10,
        frames=500,
        rhs=damped_oscillator(2.0, 0.1),
    ),
    "van-der-pol": System(
        id="van-der-pol",
        description="x'' - mu (1 - x^2) x' + x = 0, state [x, v]",
        params={"mu": 1.5},
        initial=(0.1, 0.0),
        t0=0.0,
        dt=0.001,
        substeps=10,
        frames=1000,
        rhs=van_der_pol(1.5),
    ),
    # A damped swing from 2.8 rad (about 160 degrees): both the sin(theta) and the damping terms matter.
    "pendulum": System(
        id="pendulum",
        description="theta'' = -(g/L) sin(theta) - gamma theta', state [theta, omega], damped swing",
        params={"g": 9.81, "L": 1.0, "gamma": 0.3},
        initial=(2.8, 0.0),
        t0=0.0,
        dt=0.001,
        substeps=20,
        frames=1000,
        rhs=pendulum(9.81, 1.0, 0.3),
    ),
    # Spinning over the top: theta grows without bound, so the comparison is on the unwrapped angle.
    "pendulum-spin": System(
        id="pendulum-spin",
        description="theta'' = -(g/L) sin(theta) - gamma theta', state [theta, omega], over the top",
        params={"g": 9.81, "L": 1.0, "gamma": 0.1},
        initial=(0.0, 7.0),
        t0=0.0,
        dt=0.001,
        substeps=20,
        frames=1000,
        rhs=pendulum(9.81, 1.0, 0.1),
    ),
    # The laboratory's spiral preset, the damped oscillator x'' + x' + 4x = 0: lambda = -1/2 +- i sqrt(15)/2.
    "linear-plane": System(
        id="linear-plane",
        description="u' = A u, A = [[0, 1], [-4, -1]] (stable spiral), state [x, y]",
        params={"a": 0.0, "b": 1.0, "c": -4.0, "d": -1.0},
        initial=(2.0, 0.0),
        t0=0.0,
        dt=0.002,
        substeps=10,
        frames=500,
        rhs=linear_plane(0.0, 1.0, -4.0, -1.0),
    ),
    # The saddle preset: lambda = 3 along (1, 2) and -1 along (1, -2). The start is just off the incoming line,
    # so the solution first shrinks, then grows like e^(3t).
    "linear-plane-saddle": System(
        id="linear-plane-saddle",
        description="u' = A u, A = [[1, 1], [4, 1]] (saddle), state [x, y]",
        params={"a": 1.0, "b": 1.0, "c": 4.0, "d": 1.0},
        initial=(-1.2, 2.3),
        t0=0.0,
        dt=0.002,
        substeps=10,
        frames=125,
        rhs=linear_plane(1.0, 1.0, 4.0, 1.0),
    ),
    # The driven oscillator's resonance preset: driven at omega = omega0, Q = 10, from rest; the swing builds up.
    "driven-oscillator": System(
        id="driven-oscillator",
        description="x'' + gamma x' + omega0^2 x = F cos(omega t), omega0 = 2, gamma = 0.2, F = 1, omega = 2, state [x, v]",
        params={"omega0": 2.0, "gamma": 0.2, "force": 1.0, "omega": 2.0},
        initial=(0.0, 0.0),
        t0=0.0,
        dt=0.0025,
        substeps=8,
        frames=3000,
        rhs=driven_oscillator(2.0, 0.2, 1.0, 2.0),
    ),
    # The beats preset: light damping, omega close to omega0; the transient and the steady swing beat.
    "driven-oscillator-beats": System(
        id="driven-oscillator-beats",
        description="as driven-oscillator with gamma = 0.05 and omega = 1.8",
        params={"omega0": 2.0, "gamma": 0.05, "force": 1.0, "omega": 1.8},
        initial=(0.0, 0.0),
        t0=0.0,
        dt=0.0025,
        substeps=8,
        frames=4000,
        rhs=driven_oscillator(2.0, 0.05, 1.0, 1.8),
    ),
    # The laboratory's cycles preset, first start: a closed orbit around (4, 2) through the prey maximum (10, 2).
    "lotka-volterra": System(
        id="lotka-volterra",
        description="Lotka-Volterra, alpha = 1, beta = 0.5, gamma = 1, delta = 0.25, state [prey x, predators y]",
        params={"alpha": 1.0, "beta": 0.5, "gamma": 1.0, "delta": 0.25, "fishing": 0.0, "capacity": 10.0, "logistic": 0.0},
        initial=(10.0, 2.0),
        t0=0.0,
        dt=0.005,
        substeps=5,
        frames=1200,
        rhs=lotka_volterra(1.0, 0.5, 1.0, 0.25, 0.0, None),
    ),
    # The limited preset: logistic prey with K = 10, spiraling into (4, 1.2).
    "lotka-volterra-logistic": System(
        id="lotka-volterra-logistic",
        description="Lotka-Volterra with logistic prey, K = 10, otherwise as lotka-volterra, state [x, y]",
        params={"alpha": 1.0, "beta": 0.5, "gamma": 1.0, "delta": 0.25, "fishing": 0.0, "capacity": 10.0, "logistic": 1.0},
        initial=(10.0, 2.0),
        t0=0.0,
        dt=0.005,
        substeps=5,
        frames=1600,
        rhs=lotka_volterra(1.0, 0.5, 1.0, 0.25, 0.0, 10.0),
    ),
    # The laboratory's outbreak preset: R0 = 2.5, five days infectious, one in a thousand infectious at the start.
    "sir": System(
        id="sir",
        description="SIR model, beta = 0.5/day, gamma = 0.2/day (R0 = 2.5), state [s, i] as fractions, 120 days",
        params={"beta": 0.5, "gamma": 0.2},
        initial=(0.999, 0.001),
        t0=0.0,
        dt=0.05,
        substeps=4,
        frames=600,
        rhs=sir(0.5, 0.2),
    ),
    # Chaotic: errors grow about e^(0.9 t), so only a short horizon (5 s) is compared, at 1e-8.
    "lorenz": System(
        id="lorenz",
        description="Lorenz system, sigma = 10, rho = 28, beta = 8/3, state [x, y, z], first 5 s",
        params={"sigma": 10.0, "rho": 28.0, "beta": 8.0 / 3.0},
        initial=(1.0, 1.0, 20.0),
        t0=0.0,
        dt=0.001,
        substeps=10,
        frames=500,
        rhs=lorenz(10.0, 28.0, 8.0 / 3.0),
        tolerance=1e-8,
    ),
    # The double well's laboratory preset: friction 0.3, no push; the start crosses the hump before it settles.
    "double-well": System(
        id="double-well",
        description="Double well with friction, gamma = 0.3, F = 0, state [x, y], 40 time units",
        params={"gamma": 0.3, "force": 0.0},
        initial=(-1.7, 1.0),
        t0=0.0,
        dt=0.005,
        substeps=10,
        frames=800,
        rhs=double_well(0.3, 0.0),
    ),
    # Tilted past the saddle-node (F = 0.4 > 2/(3 sqrt 3)): from rest at x = -1 the ball snaps through to the right.
    "double-well-snap": System(
        id="double-well-snap",
        description="Double well tilted past the saddle-node, gamma = 0.3, F = 0.4, from rest at x = -1, 40 time units",
        params={"gamma": 0.3, "force": 0.4},
        initial=(-1.0, 0.0),
        t0=0.0,
        dt=0.005,
        substeps=10,
        frames=800,
        rhs=double_well(0.3, 0.4),
    ),
    # The orbits laboratory's ellipse preset: from 1 AU at 7.5 AU/yr, faster than circular, so 1 AU is the perihelion.
    "orbits": System(
        id="orbits",
        description="A planet around the Sun, from (1, 0) AU at (0, 7.5) AU/yr, state [x, y, vx, vy], 5 years",
        params={"mass": 1.0},
        initial=(1.0, 0.0, 0.0, 7.5),
        t0=0.0,
        dt=0.0005,
        substeps=20,
        frames=500,
        rhs=orbit(1.0),
    ),
    # The oblique preset: a start that is neither perihelion nor aphelion, so the ellipse is turned.
    "orbits-oblique": System(
        id="orbits-oblique",
        description="A planet around the Sun, from (1, 0) AU at (3, 6) AU/yr, state [x, y, vx, vy], 3 years",
        params={"mass": 1.0},
        initial=(1.0, 0.0, 3.0, 6.0),
        t0=0.0,
        dt=0.0005,
        substeps=20,
        frames=300,
        rhs=orbit(1.0),
    ),
    # The coupled oscillators' exchange preset: weak coupling, mass 1 pulled aside; its swing passes to mass 2 and back.
    "coupled-oscillators": System(
        id="coupled-oscillators",
        description="Two coupled oscillators, omega0 = 2, kappa = 0.42, from x1 = 1 at rest, state [x1, v1, x2, v2], 32 s",
        params={"omega0": 2.0, "kappa": 0.42, "gamma": 0.0, "force": 0.0, "omega": 2.0},
        initial=(1.0, 0.0, 0.0, 0.0),
        t0=0.0,
        dt=0.001,
        substeps=20,
        frames=1600,
        rhs=coupled_oscillators(2.0, 0.42, 0.0, 0.0, 2.0),
    ),
    # The absorber preset: strong coupling, damping, mass 1 driven at sqrt(omega0^2 + kappa), from rest.
    "coupled-oscillators-driven": System(
        id="coupled-oscillators-driven",
        description="Two coupled oscillators, omega0 = 2, kappa = 2.5, gamma = 0.2, mass 1 driven by 0.5 cos(sqrt(6.5) t), from rest, 60 s",
        params={"omega0": 2.0, "kappa": 2.5, "gamma": 0.2, "force": 0.5, "omega": float(np.sqrt(6.5))},
        initial=(0.0, 0.0, 0.0, 0.0),
        t0=0.0,
        dt=0.001,
        substeps=20,
        frames=3000,
        rhs=coupled_oscillators(2.0, 2.5, 0.2, 0.5, float(np.sqrt(6.5))),
    ),
}
