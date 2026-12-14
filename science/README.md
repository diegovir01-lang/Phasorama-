# science

The only Python in the repository. It produces reference solutions that the TypeScript simulations are tested against.

- `phasorama_science/systems.py`: each system mirrors a TypeScript model (same equations, same frame times).
- `phasorama_science/references.py`: solves each system with SciPy `solve_ivp` (DOP853, `rtol = atol = 1e-12`) at the frame times and writes `fixtures/<id>.json`. The TypeScript tests require agreement within 1e-9 scaled error (max |error| / max |reference|), so the reference is about 1000 times tighter than the test.
- `phasorama_science/period.py`: `fixtures/pendulum-period.json`, the undamped pendulum's period ratio T / (2π√(L/g)) = 2K(m)/π with m = sin²(θ₀/2), from SciPy's `ellipk`, for 15 amplitudes from 1° to 179.9°. A test recomputes each period by quadrature of the energy integral, without the elliptic identity (agreement 2.4e-13 or better).
- `phasorama_science/eigen.py`: `fixtures/eigen.json`, the eigenvalues of 200 random 2×2 and 200 random 3×3 matrices plus the three Lorenz Jacobians, from `numpy.linalg.eigvals` (LAPACK). The TypeScript closed forms must agree within 1e-9 of max |λ|.
- `phasorama_science/lorenz.py`: `fixtures/lorenz-equilibria.json`, the 66 equilibria of the Lorenz system for three (σ, β) pairs and eight values of ρ, with their Jacobian eigenvalues from NumPy and the Hopf values ρ_H; `fixtures/lorenz-divergence.json`, the butterfly preset's two starts 10⁻⁹ apart solved together, the times, the separation, the growth rate of ln|δ| fitted from 2 s until |δ| reaches 10⁻³, and the first time |δ| ≥ 1. `fixtures/lorenz.json` (from `references.py`) is a 5 s trajectory, compared within 1e-8 because chaos amplifies every difference.
- `phasorama_science/taylor.py`: `fixtures/taylor.json`, the Taylor coefficients of seven functions at five centers up to order 20, from exact SymPy derivatives at the exact double value of each center, evaluated to 50 digits; T₁, T₅ and T₂₀ at 21 points by mpmath; and |f − Tₙ| at the point the simulation describes. Its tests check the closed forms against SymPy, the rationals at a = 0, the radius against the root test, the Lagrange bound in 50-digit arithmetic, and the described error against the sum of the omitted terms.
- `tests/`: checks the fixtures themselves. The damped oscillator matches its closed form (2.2e-12). Van der Pol and both pendulum runs (a damped swing and a spin over the top) agree with an independent implicit method, Radau (4.5e-12 for Van der Pol). Each fixture is reproducible, and every reference eigenvalue makes det(A − λI) vanish. For Lorenz: f vanishes at every equilibrium, the eigenvalues are the roots of the characteristic polynomial, Re λ changes sign at ρ_H (and there is no Hopf value when σ ≤ β + 1), and the divergence agrees with Radau (rate within 3e-7, curve within 1.4e-4).

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest -q
.venv/bin/python -m phasorama_science.references [--check]
```
