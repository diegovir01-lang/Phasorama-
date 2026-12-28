import type { MDXContent } from "mdx/types";
import type { Locale } from "../../lib/learn/model";

type Lesson = () => Promise<{ default: MDXContent }>;

/**
 * Each lesson's prose, per language: content/learn/<unit>/<nn>-<lesson>.<locale>.mdx. Every import is written
 * out so the bundler can see it; a test checks this table against units.ts and the files on disk.
 */
export const LESSONS: Record<string, Record<string, Record<Locale, Lesson>>> = {
  "simple-pendulum": {
    oscillations: {
      en: () => import("../../../../../content/learn/simple-pendulum/01-oscillations.en.mdx"),
      es: () => import("../../../../../content/learn/simple-pendulum/01-oscillations.es.mdx"),
    },
    forces: {
      en: () => import("../../../../../content/learn/simple-pendulum/02-forces.en.mdx"),
      es: () => import("../../../../../content/learn/simple-pendulum/02-forces.es.mdx"),
    },
    equation: {
      en: () => import("../../../../../content/learn/simple-pendulum/03-equation.en.mdx"),
      es: () => import("../../../../../content/learn/simple-pendulum/03-equation.es.mdx"),
    },
    behavior: {
      en: () => import("../../../../../content/learn/simple-pendulum/04-behavior.en.mdx"),
      es: () => import("../../../../../content/learn/simple-pendulum/04-behavior.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/simple-pendulum/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/simple-pendulum/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/simple-pendulum/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/simple-pendulum/06-synthesis.es.mdx"),
    },
  },
  "lorenz-attractor": {
    model: {
      en: () => import("../../../../../content/learn/lorenz-attractor/01-model.en.mdx"),
      es: () => import("../../../../../content/learn/lorenz-attractor/01-model.es.mdx"),
    },
    equilibria: {
      en: () => import("../../../../../content/learn/lorenz-attractor/02-equilibria.en.mdx"),
      es: () => import("../../../../../content/learn/lorenz-attractor/02-equilibria.es.mdx"),
    },
    butterfly: {
      en: () => import("../../../../../content/learn/lorenz-attractor/03-butterfly.en.mdx"),
      es: () => import("../../../../../content/learn/lorenz-attractor/03-butterfly.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/lorenz-attractor/04-lab.en.mdx"),
      es: () => import("../../../../../content/learn/lorenz-attractor/04-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/lorenz-attractor/05-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/lorenz-attractor/05-synthesis.es.mdx"),
    },
  },
  "taylor-polynomials": {
    idea: {
      en: () => import("../../../../../content/learn/taylor-polynomials/01-idea.en.mdx"),
      es: () => import("../../../../../content/learn/taylor-polynomials/01-idea.es.mdx"),
    },
    formula: {
      en: () => import("../../../../../content/learn/taylor-polynomials/02-formula.en.mdx"),
      es: () => import("../../../../../content/learn/taylor-polynomials/02-formula.es.mdx"),
    },
    convergence: {
      en: () => import("../../../../../content/learn/taylor-polynomials/03-convergence.en.mdx"),
      es: () => import("../../../../../content/learn/taylor-polynomials/03-convergence.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/taylor-polynomials/04-lab.en.mdx"),
      es: () => import("../../../../../content/learn/taylor-polynomials/04-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/taylor-polynomials/05-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/taylor-polynomials/05-synthesis.es.mdx"),
    },
  },
  "linear-systems-plane": {
    "phase-plane": {
      en: () => import("../../../../../content/learn/linear-systems-plane/01-phase-plane.en.mdx"),
      es: () => import("../../../../../content/learn/linear-systems-plane/01-phase-plane.es.mdx"),
    },
    eigen: {
      en: () => import("../../../../../content/learn/linear-systems-plane/02-eigen.en.mdx"),
      es: () => import("../../../../../content/learn/linear-systems-plane/02-eigen.es.mdx"),
    },
    complex: {
      en: () => import("../../../../../content/learn/linear-systems-plane/03-complex.en.mdx"),
      es: () => import("../../../../../content/learn/linear-systems-plane/03-complex.es.mdx"),
    },
    map: {
      en: () => import("../../../../../content/learn/linear-systems-plane/04-map.en.mdx"),
      es: () => import("../../../../../content/learn/linear-systems-plane/04-map.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/linear-systems-plane/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/linear-systems-plane/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/linear-systems-plane/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/linear-systems-plane/06-synthesis.es.mdx"),
    },
  },
  "van-der-pol": {
    "self-sustained": {
      en: () => import("../../../../../content/learn/van-der-pol/01-self-sustained.en.mdx"),
      es: () => import("../../../../../content/learn/van-der-pol/01-self-sustained.es.mdx"),
    },
    "limit-cycle": {
      en: () => import("../../../../../content/learn/van-der-pol/02-limit-cycle.en.mdx"),
      es: () => import("../../../../../content/learn/van-der-pol/02-limit-cycle.es.mdx"),
    },
    relaxation: {
      en: () => import("../../../../../content/learn/van-der-pol/03-relaxation.en.mdx"),
      es: () => import("../../../../../content/learn/van-der-pol/03-relaxation.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/van-der-pol/04-lab.en.mdx"),
      es: () => import("../../../../../content/learn/van-der-pol/04-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/van-der-pol/05-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/van-der-pol/05-synthesis.es.mdx"),
    },
  },
  "lotka-volterra": {
    model: {
      en: () => import("../../../../../content/learn/lotka-volterra/01-model.en.mdx"),
      es: () => import("../../../../../content/learn/lotka-volterra/01-model.es.mdx"),
    },
    "closed-orbits": {
      en: () => import("../../../../../content/learn/lotka-volterra/02-closed-orbits.en.mdx"),
      es: () => import("../../../../../content/learn/lotka-volterra/02-closed-orbits.es.mdx"),
    },
    averages: {
      en: () => import("../../../../../content/learn/lotka-volterra/03-averages.en.mdx"),
      es: () => import("../../../../../content/learn/lotka-volterra/03-averages.es.mdx"),
    },
    limits: {
      en: () => import("../../../../../content/learn/lotka-volterra/04-limits.en.mdx"),
      es: () => import("../../../../../content/learn/lotka-volterra/04-limits.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/lotka-volterra/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/lotka-volterra/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/lotka-volterra/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/lotka-volterra/06-synthesis.es.mdx"),
    },
  },
  resonance: {
    driving: {
      en: () => import("../../../../../content/learn/resonance/01-driving.en.mdx"),
      es: () => import("../../../../../content/learn/resonance/01-driving.es.mdx"),
    },
    "amplitude-and-lag": {
      en: () => import("../../../../../content/learn/resonance/02-amplitude-and-lag.en.mdx"),
      es: () => import("../../../../../content/learn/resonance/02-amplitude-and-lag.es.mdx"),
    },
    peak: {
      en: () => import("../../../../../content/learn/resonance/03-peak.en.mdx"),
      es: () => import("../../../../../content/learn/resonance/03-peak.es.mdx"),
    },
    "beats-and-growth": {
      en: () => import("../../../../../content/learn/resonance/04-beats-and-growth.en.mdx"),
      es: () => import("../../../../../content/learn/resonance/04-beats-and-growth.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/resonance/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/resonance/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/resonance/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/resonance/06-synthesis.es.mdx"),
    },
  },
  "linear-maps": {
    columns: {
      en: () => import("../../../../../content/learn/linear-maps/01-columns.en.mdx"),
      es: () => import("../../../../../content/learn/linear-maps/01-columns.es.mdx"),
    },
    determinant: {
      en: () => import("../../../../../content/learn/linear-maps/02-determinant.en.mdx"),
      es: () => import("../../../../../content/learn/linear-maps/02-determinant.es.mdx"),
    },
    eigenvectors: {
      en: () => import("../../../../../content/learn/linear-maps/03-eigenvectors.en.mdx"),
      es: () => import("../../../../../content/learn/linear-maps/03-eigenvectors.es.mdx"),
    },
    composition: {
      en: () => import("../../../../../content/learn/linear-maps/04-composition.en.mdx"),
      es: () => import("../../../../../content/learn/linear-maps/04-composition.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/linear-maps/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/linear-maps/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/linear-maps/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/linear-maps/06-synthesis.es.mdx"),
    },
  },
  "riemann-sums": {
    sums: {
      en: () => import("../../../../../content/learn/riemann-sums/01-sums.en.mdx"),
      es: () => import("../../../../../content/learn/riemann-sums/01-sums.es.mdx"),
    },
    midpoint: {
      en: () => import("../../../../../content/learn/riemann-sums/02-midpoint.en.mdx"),
      es: () => import("../../../../../content/learn/riemann-sums/02-midpoint.es.mdx"),
    },
    errors: {
      en: () => import("../../../../../content/learn/riemann-sums/03-errors.en.mdx"),
      es: () => import("../../../../../content/learn/riemann-sums/03-errors.es.mdx"),
    },
    simpson: {
      en: () => import("../../../../../content/learn/riemann-sums/04-simpson.en.mdx"),
      es: () => import("../../../../../content/learn/riemann-sums/04-simpson.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/riemann-sums/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/riemann-sums/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/riemann-sums/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/riemann-sums/06-synthesis.es.mdx"),
    },
  },
  "equilibria-and-linearization": {
    equilibria: {
      en: () => import("../../../../../content/learn/equilibria-and-linearization/01-equilibria.en.mdx"),
      es: () => import("../../../../../content/learn/equilibria-and-linearization/01-equilibria.es.mdx"),
    },
    jacobian: {
      en: () => import("../../../../../content/learn/equilibria-and-linearization/02-jacobian.en.mdx"),
      es: () => import("../../../../../content/learn/equilibria-and-linearization/02-jacobian.es.mdx"),
    },
    truth: {
      en: () => import("../../../../../content/learn/equilibria-and-linearization/03-truth.en.mdx"),
      es: () => import("../../../../../content/learn/equilibria-and-linearization/03-truth.es.mdx"),
    },
    basins: {
      en: () => import("../../../../../content/learn/equilibria-and-linearization/04-basins.en.mdx"),
      es: () => import("../../../../../content/learn/equilibria-and-linearization/04-basins.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/equilibria-and-linearization/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/equilibria-and-linearization/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/equilibria-and-linearization/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/equilibria-and-linearization/06-synthesis.es.mdx"),
    },
  },
  "logistic-map": {
    model: {
      en: () => import("../../../../../content/learn/logistic-map/01-model.en.mdx"),
      es: () => import("../../../../../content/learn/logistic-map/01-model.es.mdx"),
    },
    fixed: {
      en: () => import("../../../../../content/learn/logistic-map/02-fixed.en.mdx"),
      es: () => import("../../../../../content/learn/logistic-map/02-fixed.es.mdx"),
    },
    doubling: {
      en: () => import("../../../../../content/learn/logistic-map/03-doubling.en.mdx"),
      es: () => import("../../../../../content/learn/logistic-map/03-doubling.es.mdx"),
    },
    chaos: {
      en: () => import("../../../../../content/learn/logistic-map/04-chaos.en.mdx"),
      es: () => import("../../../../../content/learn/logistic-map/04-chaos.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/logistic-map/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/logistic-map/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/logistic-map/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/logistic-map/06-synthesis.es.mdx"),
    },
  },
  sir: {
    model: {
      en: () => import("../../../../../content/learn/sir/01-model.en.mdx"),
      es: () => import("../../../../../content/learn/sir/01-model.es.mdx"),
    },
    threshold: {
      en: () => import("../../../../../content/learn/sir/02-threshold.en.mdx"),
      es: () => import("../../../../../content/learn/sir/02-threshold.es.mdx"),
    },
    "final-size": {
      en: () => import("../../../../../content/learn/sir/03-final-size.en.mdx"),
      es: () => import("../../../../../content/learn/sir/03-final-size.es.mdx"),
    },
    control: {
      en: () => import("../../../../../content/learn/sir/04-control.en.mdx"),
      es: () => import("../../../../../content/learn/sir/04-control.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/sir/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/sir/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/sir/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/sir/06-synthesis.es.mdx"),
    },
  },
  "orbits-and-keplers-laws": {
    circular: {
      en: () => import("../../../../../content/learn/orbits-and-keplers-laws/01-circular.en.mdx"),
      es: () => import("../../../../../content/learn/orbits-and-keplers-laws/01-circular.es.mdx"),
    },
    ellipses: {
      en: () => import("../../../../../content/learn/orbits-and-keplers-laws/02-ellipses.en.mdx"),
      es: () => import("../../../../../content/learn/orbits-and-keplers-laws/02-ellipses.es.mdx"),
    },
    areas: {
      en: () => import("../../../../../content/learn/orbits-and-keplers-laws/03-areas.en.mdx"),
      es: () => import("../../../../../content/learn/orbits-and-keplers-laws/03-areas.es.mdx"),
    },
    energy: {
      en: () => import("../../../../../content/learn/orbits-and-keplers-laws/04-energy.en.mdx"),
      es: () => import("../../../../../content/learn/orbits-and-keplers-laws/04-energy.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/orbits-and-keplers-laws/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/orbits-and-keplers-laws/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/orbits-and-keplers-laws/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/orbits-and-keplers-laws/06-synthesis.es.mdx"),
    },
  },
  "coupled-oscillators-and-normal-modes": {
    coupled: {
      en: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/01-coupled.en.mdx"),
      es: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/01-coupled.es.mdx"),
    },
    modes: {
      en: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/02-modes.en.mdx"),
      es: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/02-modes.es.mdx"),
    },
    superposition: {
      en: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/03-superposition.en.mdx"),
      es: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/03-superposition.es.mdx"),
    },
    driven: {
      en: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/04-driven.en.mdx"),
      es: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/04-driven.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/coupled-oscillators-and-normal-modes/06-synthesis.es.mdx"),
    },
  },
  "waves-on-a-string": {
    rope: {
      en: () => import("../../../../../content/learn/waves-on-a-string/01-rope.en.mdx"),
      es: () => import("../../../../../content/learn/waves-on-a-string/01-rope.es.mdx"),
    },
    equation: {
      en: () => import("../../../../../content/learn/waves-on-a-string/02-equation.en.mdx"),
      es: () => import("../../../../../content/learn/waves-on-a-string/02-equation.es.mdx"),
    },
    harmonics: {
      en: () => import("../../../../../content/learn/waves-on-a-string/03-harmonics.en.mdx"),
      es: () => import("../../../../../content/learn/waves-on-a-string/03-harmonics.es.mdx"),
    },
    fourier: {
      en: () => import("../../../../../content/learn/waves-on-a-string/04-fourier.en.mdx"),
      es: () => import("../../../../../content/learn/waves-on-a-string/04-fourier.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/waves-on-a-string/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/waves-on-a-string/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/waves-on-a-string/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/waves-on-a-string/06-synthesis.es.mdx"),
    },
  },
  "projectile-motion": {
    motions: {
      en: () => import("../../../../../content/learn/projectile-motion/01-motions.en.mdx"),
      es: () => import("../../../../../content/learn/projectile-motion/01-motions.es.mdx"),
    },
    parabola: {
      en: () => import("../../../../../content/learn/projectile-motion/02-parabola.en.mdx"),
      es: () => import("../../../../../content/learn/projectile-motion/02-parabola.es.mdx"),
    },
    linear: {
      en: () => import("../../../../../content/learn/projectile-motion/03-linear.en.mdx"),
      es: () => import("../../../../../content/learn/projectile-motion/03-linear.es.mdx"),
    },
    quadratic: {
      en: () => import("../../../../../content/learn/projectile-motion/04-quadratic.en.mdx"),
      es: () => import("../../../../../content/learn/projectile-motion/04-quadratic.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/projectile-motion/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/projectile-motion/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/projectile-motion/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/projectile-motion/06-synthesis.es.mdx"),
    },
  },
  "uniform-acceleration": {
    velocity: {
      en: () => import("../../../../../content/learn/uniform-acceleration/01-velocity.en.mdx"),
      es: () => import("../../../../../content/learn/uniform-acceleration/01-velocity.es.mdx"),
    },
    position: {
      en: () => import("../../../../../content/learn/uniform-acceleration/02-position.en.mdx"),
      es: () => import("../../../../../content/learn/uniform-acceleration/02-position.es.mdx"),
    },
    stopping: {
      en: () => import("../../../../../content/learn/uniform-acceleration/03-stopping.en.mdx"),
      es: () => import("../../../../../content/learn/uniform-acceleration/03-stopping.es.mdx"),
    },
    falling: {
      en: () => import("../../../../../content/learn/uniform-acceleration/04-falling.en.mdx"),
      es: () => import("../../../../../content/learn/uniform-acceleration/04-falling.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/uniform-acceleration/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/uniform-acceleration/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/uniform-acceleration/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/uniform-acceleration/06-synthesis.es.mdx"),
    },
  },
  "newtons-laws": {
    "first-law": {
      en: () => import("../../../../../content/learn/newtons-laws/01-first-law.en.mdx"),
      es: () => import("../../../../../content/learn/newtons-laws/01-first-law.es.mdx"),
    },
    "second-law": {
      en: () => import("../../../../../content/learn/newtons-laws/02-second-law.en.mdx"),
      es: () => import("../../../../../content/learn/newtons-laws/02-second-law.es.mdx"),
    },
    "third-law": {
      en: () => import("../../../../../content/learn/newtons-laws/03-third-law.en.mdx"),
      es: () => import("../../../../../content/learn/newtons-laws/03-third-law.es.mdx"),
    },
    friction: {
      en: () => import("../../../../../content/learn/newtons-laws/04-friction.en.mdx"),
      es: () => import("../../../../../content/learn/newtons-laws/04-friction.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/newtons-laws/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/newtons-laws/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/newtons-laws/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/newtons-laws/06-synthesis.es.mdx"),
    },
  },
  work: {
    "constant-force": {
      en: () => import("../../../../../content/learn/work/01-constant-force.en.mdx"),
      es: () => import("../../../../../content/learn/work/01-constant-force.es.mdx"),
    },
    "several-forces": {
      en: () => import("../../../../../content/learn/work/02-several-forces.en.mdx"),
      es: () => import("../../../../../content/learn/work/02-several-forces.es.mdx"),
    },
    theorem: {
      en: () => import("../../../../../content/learn/work/03-theorem.en.mdx"),
      es: () => import("../../../../../content/learn/work/03-theorem.es.mdx"),
    },
    "variable-force": {
      en: () => import("../../../../../content/learn/work/04-variable-force.en.mdx"),
      es: () => import("../../../../../content/learn/work/04-variable-force.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/work/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/work/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/work/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/work/06-synthesis.es.mdx"),
    },
  },
  "kinetic-potential-energy": {
    kinetic: {
      en: () => import("../../../../../content/learn/kinetic-potential-energy/01-kinetic.en.mdx"),
      es: () => import("../../../../../content/learn/kinetic-potential-energy/01-kinetic.es.mdx"),
    },
    gravitational: {
      en: () => import("../../../../../content/learn/kinetic-potential-energy/02-gravitational.en.mdx"),
      es: () => import("../../../../../content/learn/kinetic-potential-energy/02-gravitational.es.mdx"),
    },
    elastic: {
      en: () => import("../../../../../content/learn/kinetic-potential-energy/03-elastic.en.mdx"),
      es: () => import("../../../../../content/learn/kinetic-potential-energy/03-elastic.es.mdx"),
    },
    diagrams: {
      en: () => import("../../../../../content/learn/kinetic-potential-energy/04-diagrams.en.mdx"),
      es: () => import("../../../../../content/learn/kinetic-potential-energy/04-diagrams.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/kinetic-potential-energy/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/kinetic-potential-energy/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/kinetic-potential-energy/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/kinetic-potential-energy/06-synthesis.es.mdx"),
    },
  },
  "energy-conservation": {
    heat: {
      en: () => import("../../../../../content/learn/energy-conservation/01-heat.en.mdx"),
      es: () => import("../../../../../content/learn/energy-conservation/01-heat.es.mdx"),
    },
    stopping: {
      en: () => import("../../../../../content/learn/energy-conservation/02-stopping.en.mdx"),
      es: () => import("../../../../../content/learn/energy-conservation/02-stopping.es.mdx"),
    },
    slopes: {
      en: () => import("../../../../../content/learn/energy-conservation/03-slopes.en.mdx"),
      es: () => import("../../../../../content/learn/energy-conservation/03-slopes.es.mdx"),
    },
    power: {
      en: () => import("../../../../../content/learn/energy-conservation/04-power.en.mdx"),
      es: () => import("../../../../../content/learn/energy-conservation/04-power.es.mdx"),
    },
    lab: {
      en: () => import("../../../../../content/learn/energy-conservation/05-lab.en.mdx"),
      es: () => import("../../../../../content/learn/energy-conservation/05-lab.es.mdx"),
    },
    synthesis: {
      en: () => import("../../../../../content/learn/energy-conservation/06-synthesis.en.mdx"),
      es: () => import("../../../../../content/learn/energy-conservation/06-synthesis.es.mdx"),
    },
  },
};
