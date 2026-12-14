# science

The only Python in the repository. It produces reference solutions that the TypeScript simulations are tested against.

- `phasorama_science/systems.py`: each system mirrors a TypeScript model (same equations, same frame times).
- `phasorama_science/references.py`: solves each system with SciPy `solve_ivp` (DOP853, `rtol = atol = 1e-12`) at the frame times and writes `fixtures/<id>.json`. The TypeScript tests require agreement within 1e-9 scaled error (max |error| / max |reference|), so the reference is about 1000 times tighter than the test.
- `tests/`: checks the fixtures themselves. The damped oscillator matches its closed form (2.2e-12). Van der Pol agrees with an independent implicit method, Radau (4.5e-12). Each fixture is reproducible.

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest -q
.venv/bin/python -m phasorama_science.references [--check]
```
