/**
 * A toy simulation used only by the tests: it proves the contract can be implemented end to end
 * (schema, limits, simulate, streaming runner, pure draw) before any real simulation exists.
 */
import { z } from "zod";
import {
  createTrajectoryIntegrator,
  dmath,
  frameTime,
  integrateTrajectory,
  stateAt,
  type Derivative,
  type Run,
  type RunConfig,
  type Runner,
  type SimModule,
} from "../../src/index.js";

export interface OscParams {
  omega: number;
  zeta: number;
}

export interface OscScene {
  equilibrium: readonly [number, number];
}

const schema = z.strictObject({
  omega: z.number().min(0.1).max(20),
  zeta: z.number().min(0).max(2),
});

function rhs({ omega, zeta }: OscParams): Derivative {
  return (_t, y, out) => {
    out[0] = y[1]!;
    out[1] = -2 * zeta * omega * y[1]! - omega * omega * y[0]!;
  };
}

function integrators(config: RunConfig<OscParams>) {
  const f = rhs(config.params);
  return config.initial.map((y0) =>
    createTrajectoryIntegrator({
      f,
      dim: 2,
      y0,
      t0: config.t0 ?? 0,
      dt: config.dt,
      substeps: config.substeps,
      frames: config.frames,
    }),
  );
}

function fmt(x: number, digits: number, decimal: "." | ","): string {
  const s = x.toFixed(digits);
  return decimal === "." ? s : s.replace(".", ",");
}

export const oscillator: SimModule<OscParams, OscScene> = {
  id: "test-oscillator",
  version: "0.0.1",
  meta: {
    subject: "physics",
    level: "university",
    plan: "free",
    slug: { en: "damped-oscillator", es: "oscilador-amortiguado" },
    title: { en: "Damped oscillator", es: "Oscilador amortiguado" },
    equations: ["\\ddot x + 2\\zeta\\omega\\dot x + \\omega^2 x = 0"],
  },
  schema,
  limits: { dim: 2, dt: { min: 1e-5, max: 0.05 }, maxSubsteps: 1000, maxFrames: 20000, maxTrajectories: 3, maxSteps: 5e6 },
  defaults: { omega: 2, zeta: 0.1 },
  presets: {
    default: { params: { omega: 2, zeta: 0.1 }, initial: [[1, 0], [0, 2]], dt: 0.001, substeps: 10, frames: 500 },
  },

  simulate(config): Run<OscParams, OscScene> {
    const f = rhs(config.params);
    return {
      config,
      frameCount: config.frames + 1,
      dim: 2,
      timeline: config.initial.map((y0) =>
        integrateTrajectory({ f, dim: 2, y0, t0: config.t0 ?? 0, dt: config.dt, substeps: config.substeps, frames: config.frames }),
      ),
      scene: { equilibrium: [0, 0] },
    };
  },

  createRunner(config): Runner<OscParams, OscScene> {
    const its = integrators(config);
    const run: Run<OscParams, OscScene> = {
      config,
      frameCount: config.frames + 1,
      dim: 2,
      timeline: its.map((it) => it.timeline),
      scene: { equilibrium: [0, 0] },
    };
    const ready = () => Math.min(...its.map((it) => it.ready));
    return {
      run,
      get ready() {
        return ready();
      },
      advance(maxFrames) {
        for (const it of its) it.advance(maxFrames);
        return ready();
      },
    };
  },

  draw(ctx, run, k, view, theme) {
    const w = view.window ?? { x0: -1.5, x1: 1.5, y0: -2.5, y1: 2.5 };
    const sx = (x: number) => ((x - w.x0) / (w.x1 - w.x0)) * view.width;
    const sy = (y: number) => view.height - ((y - w.y0) / (w.y1 - w.y0)) * view.height;

    ctx.fillStyle = theme.surface;
    ctx.fillRect(0, 0, view.width, view.height);

    // Equilibrium: stable, so filled.
    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    ctx.arc(sx(run.scene.equilibrium[0]), sy(run.scene.equilibrium[1]), 4, 0, dmath.TAU);
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    for (let i = 0; i < run.timeline.length; i++) {
      const color = theme.series[i % 3]!;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let j = 0; j <= k; j++) {
        const s = stateAt(run, i, j);
        if (j === 0) ctx.moveTo(sx(s[0]!), sy(s[1]!));
        else ctx.lineTo(sx(s[0]!), sy(s[1]!));
      }
      ctx.stroke();
      const now = stateAt(run, i, k);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx(now[0]!), sy(now[1]!), 5, 0, dmath.TAU);
      ctx.fill();
    }

    ctx.fillStyle = theme.muted;
    ctx.font = `14px ${theme.fontMono}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const t = fmt(frameTime(run.config, k), view.number.digits, view.number.decimal);
    ctx.fillText(`${view.text["time"] ?? "t"} = ${t}`, 12, 12);
  },
};

export const theme = {
  surface: "#FFFCF6",
  ink: "#211B15",
  muted: "#6B6157",
  grid: "#EAE2D6",
  field: "#DED4C6",
  series: ["#2457C9", "#E0730E", "#BE3D8C"],
  fontSans: "Atkinson Hyperlegible",
  fontMono: "DM Mono",
} as const;

export function defaultConfig(): RunConfig<OscParams> {
  const p = oscillator.presets["default"]!;
  return {
    simId: oscillator.id,
    simVersion: oscillator.version,
    params: p.params!,
    initial: p.initial!,
    seed: 1,
    dt: p.dt!,
    substeps: p.substeps!,
    frames: p.frames!,
  };
}
