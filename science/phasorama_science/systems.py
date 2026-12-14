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
}
