"""Linear map references: what NumPy (LAPACK) says of each 2x2 matrix the laboratory can show.

For each matrix A = [[a, b], [c, d]]: the determinant (numpy.linalg.det), the trace, the eigenvalues
(numpy.linalg.eigvals), unit eigenvectors for real distinct eigenvalues (numpy.linalg.eig, with the first nonzero
component made positive), the singular values (numpy.linalg.svd) and the images A v of a few vectors.

The morph the laboratory plays, M(s) = (1 - s) I + s A, is recorded at chosen frames of a 300-frame run: the
fraction s from the eased schedule (held at 0 for the first tenth, 3u^2 - 2u^3 between, held at 1 from 65 %), and
M(s) v. The tests check what the lessons derive instead of trusting either side: det is the area of the image of
the unit square, A v = x (a, c) + y (b, d), each eigenpair satisfies A v = lambda v, sigma1 sigma2 = |det|, and
M(s) keeps the eigenvectors of A with eigenvalues (1 - s) + s lambda.
"""

from __future__ import annotations

import numpy as np

# The laboratory's presets, then matrices for each eigen-structure, then random slider settings.
PRESETS: dict[str, list[float]] = {
    "columns": [2, -1, 1, 1],
    "shear": [1, 1, 0, 1],
    "stretch": [2, 0, 0, 0.5],
    "reflection": [0, 1, 1, 0],
    "singular": [1, 2, 0.5, 1],
    "eigen": [2, 1, 1, 2],
    "rotation": [1, -1, 1, 1],
    "shearturn": [0, -1, 1, 1],
    "turnshear": [1, -1, 1, 0],
}
SPECIAL: dict[str, list[float]] = {
    "quarter-turn": [0, -1, 1, 0],
    "scalar": [2, 0, 0, 2],
    "zero": [0, 0, 0, 0],
    "projection": [1, 0, 0, 0],
    "saddle": [1, 1, 4, 1],
    "lower-shear": [1, 0, -1.5, 1],
}
VECTORS: list[list[float]] = [[1, 0], [0, 1], [1, 1], [2, 1], [2, -1], [1, 0.5], [-1.3, 0.7]]
FRAMES = 300
CHECK_FRAMES = (0, 30, 31, 60, 112, 150, 194, 195, 300)
HOLD = 0.1
ARRIVE = 0.65


def morph_at(k: int, frames: int) -> float:
    if frames <= 0:
        return 1.0
    k0, k1 = round(HOLD * frames), round(ARRIVE * frames)
    if k <= k0:
        return 0.0
    if k >= k1:
        return 1.0
    u = (k - k0) / (k1 - k0)
    return u * u * (3 - 2 * u)


def random_cases(n: int = 200) -> list[list[float]]:
    rng = np.random.default_rng(20261224)
    return [[round(float(x), 1) + 0.0 for x in rng.integers(-30, 31, size=4) / 10] for _ in range(n)]


def describe(m: list[float]) -> dict:
    A = np.array(m, dtype=float).reshape(2, 2)
    vals = np.linalg.eigvals(A)
    pairs = sorted(((float(v.real), float(v.imag)) for v in vals), key=lambda z: (-z[0], -z[1]))
    out: dict = {
        "m": m,
        "det": float(np.linalg.det(A)),
        "trace": float(np.trace(A)),
        "eig": [[re + 0.0, im + 0.0] for re, im in pairs],
        "sigma": [float(s) for s in np.linalg.svd(A, compute_uv=False)],
        "images": [[float(x) for x in A @ np.array(v)] for v in VECTORS],
    }
    w, V = np.linalg.eig(A)
    if np.all(np.abs(w.imag) < 1e-12) and abs(w[0].real - w[1].real) > 1e-9:
        dirs = []
        for lam, vec in sorted(zip(w.real, V.real.T, strict=True), key=lambda z: -z[0]):
            vec = vec / np.linalg.norm(vec)
            if vec[0] < 0 or (vec[0] == 0 and vec[1] < 0):
                vec = -vec
            dirs.append({"lambda": float(lam), "v": [float(vec[0]) + 0.0, float(vec[1]) + 0.0]})
        out["directions"] = dirs
    return out


def morph(m: list[float], v: list[float]) -> list[list[float]]:
    A = np.array(m, dtype=float).reshape(2, 2)
    rows = []
    for k in CHECK_FRAMES:
        s = morph_at(k, FRAMES)
        M = (1 - s) * np.eye(2) + s * A
        x, y = M @ np.array(v, dtype=float)
        rows.append([k, s, float(x), float(y)])
    return rows


def build() -> dict:
    named = [{"label": k, **describe(v)} for k, v in (PRESETS | SPECIAL).items()]
    rand = [describe(m) for m in random_cases()]
    return {
        "id": "linear-maps",
        "description": "Presets, special and random (seed 20261224, entries in -3..3 by 0.1) 2x2 matrices; numpy.linalg",
        "numpy": np.__version__,
        "vectors": VECTORS,
        "frames": FRAMES,
        "cases": named + rand,
        "morph": [{"label": k, "v": [1.0, 1.0], "rows": morph(v, [1.0, 1.0])} for k, v in PRESETS.items()],
    }
