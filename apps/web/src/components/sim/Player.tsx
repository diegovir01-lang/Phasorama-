"use client";

import { formatClock, formatFixed, frameTime, parseRunConfig, type AnySimModule, type RunConfig, type Theme } from "@phasorama/sim-core";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { CanvasHost, type Paint } from "./CanvasHost";
import { LAB_EVENT, type LabRequest } from "./lab-events";
import { ParamPanel } from "./ParamPanel";
import { track } from "@/lib/analytics";
import {
  advanceFrame,
  controlsFromSchema,
  initialControlsFor,
  initialValues,
  keyToAction,
  playerReducer,
  themeFromCss,
  withInitial,
  type Control,
  type PlayerAction,
  type PlayerState,
} from "@/lib/player";

// The canvas theme comes from the CSS tokens. It is read once and again only when the color scheme changes,
// not on every frame.
let themeCache: Theme | null = null;
function subscribeTheme(notify: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => {
    themeCache = null;
    notify();
  };
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function themeSnapshot(): Theme {
  if (!themeCache) {
    const style = getComputedStyle(document.documentElement);
    themeCache = themeFromCss((name) => style.getPropertyValue(name));
  }
  return themeCache;
}
function useCanvasTheme(): Theme | null {
  return useSyncExternalStore(subscribeTheme, themeSnapshot, () => null);
}

/** Canvas text needs the web fonts loaded first; repaint once they are. */
function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all([document.fonts.load('13px "DM Mono"'), document.fonts.load('14px "Atkinson Hyperlegible"')])
      .catch(() => undefined)
      .then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);
  return ready;
}

export interface PlayerProps {
  /** The simulation. Pages render SimPlayer, which loads it by id. */
  mod: AnySimModule;
  /** The preset shown first. */
  preset: string;
  /** Presets offered as buttons (labels: sims.<id>.presets.<name>). */
  presets?: readonly string[];
  /** The simulation page's player: starting-state controls and layer switches too. The hero shows parameters only. */
  full?: boolean;
  autoplay?: boolean;
  /** Simulated seconds per wall-clock second. */
  speed?: number;
  /** Classes giving the canvas box its aspect ratio; the simulation's draw adapts its layout to it. */
  aspect?: string;
  /** Server-rendered stand-in, shown until the first frame is painted. */
  children?: ReactNode;
  /** A laboratory's player: the simulation's quantitative readout under the controls. */
  readout?: boolean;
  /** Load what the lesson's experiment buttons send (lab-events.ts). One listening player per page. */
  listen?: boolean;
  /** Layers to start with switched off or on; every other layer starts on. The hero turns panels off this way. */
  initialLayers?: Record<string, boolean>;
}

/** What a simulation's readout receives: the current run, and the reader's decimal mark. */
export interface ReadoutProps {
  // The module's own Run type; each readout narrows it to its simulation.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  run: any;
  decimal: "." | ",";
}

interface Setup {
  preset: string;
  params: Record<string, unknown>;
  initial: number[][];
}

function setupFor(mod: AnySimModule, preset: string): Setup {
  const base = mod.presets[preset];
  if (!base) throw new Error(`${mod.id} has no preset ${preset}`);
  return { preset, params: { ...mod.defaults, ...base.params }, initial: (base.initial ?? []).map((s: number[]) => [...s]) };
}

/**
 * Plays a simulation: computes the run once per parameter change, maps the clock to a frame, and calls the
 * module's pure draw. Keyboard: Space/K play-pause, ← → step (Shift ×10), Home/End. With reduced motion it
 * never autoplays and opens on the last frame, the complete picture.
 */
export function Player({
  mod,
  preset,
  presets,
  full = false,
  autoplay = false,
  speed = 1,
  aspect = "aspect-[3/4]",
  children,
  readout = false,
  listen = false,
  initialLayers,
  Readout,
}: PlayerProps & { Readout?: ComponentType<ReadoutProps> }) {
  const simId = mod.id;
  const t = useTranslations();
  const locale = useLocale();
  const decimal = locale === "es" ? "," : ".";
  const theme = useCanvasTheme();
  const fonts = useFontsReady();

  const [setup, setSetup] = useState<Setup>(() => setupFor(mod, preset));
  const { params, initial } = setup;
  const config = useMemo<RunConfig<unknown>>(
    () => parseRunConfig(mod, { simId: mod.id, simVersion: mod.version, seed: 0, ...mod.presets[setup.preset], params, initial }),
    [mod, setup.preset, params, initial],
  );
  const [layers, setLayers] = useState<Record<string, boolean>>(() => ({
    ...Object.fromEntries((mod.layers ?? []).map((k: string) => [k, true])),
    ...initialLayers,
  }));
  const run = useMemo(() => mod.simulate(config), [mod, config]);
  // Labels drawn inside the canvas (legends), translated; a simulation without them gets an empty record.
  const canvasKey = `sims.${simId}.canvas`;
  const canvasText = useMemo<Record<string, string>>(
    () => (t.has(canvasKey) ? (t.raw(canvasKey) as Record<string, string>) : {}),
    [t, canvasKey],
  );
  // The last frame: config.frames, or earlier for a run that ends by itself (a thrown ball ends where it lands).
  const last = run.frameCount - 1;
  const controls = useMemo(() => controlsFromSchema(mod.schema), [mod]);
  const startControls = useMemo(() => (full ? initialControlsFor(mod.initialControls, initial) : []), [full, mod, initial]);
  const layerControls = useMemo<Control[]>(() => (full ? (mod.layers ?? []).map((key: string) => ({ key, kind: "toggle" as const })) : []), [full, mod]);

  const [state, rawDispatch] = useReducer(
    (s: PlayerState, a: PlayerAction) => playerReducer(s, a, last),
    { k: 0, playing: false },
  );
  const dispatch = rawDispatch;

  // Autoplay once on mount unless the reader prefers reduced motion; then show the complete picture.
  // matchMedia is read here, not through `reduced`: during hydration that still holds the server's value.
  const started = useRef(false);
  const reduced = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    dispatch(reduced.current || !autoplay ? { type: "last" } : { type: "restart" });
  }, [autoplay, dispatch]);

  // A new preset plays from the start (or shows the complete picture under reduced motion); a changed control
  // shows the complete new picture at once.
  const choosePreset = (name: string) => {
    track("preset", { sim: simId, preset: name });
    setSetup(setupFor(mod, name));
    dispatch(reduced.current ? { type: "last" } : { type: "restart" });
  };
  const onParam = (key: string, value: unknown) => {
    setSetup((s) => ({ ...s, params: { ...s.params, [key]: value } }));
    dispatch({ type: "last" });
  };
  const onStart = (key: string, value: unknown) => {
    const control = mod.initialControls?.find((c) => c.key === key);
    if (!control) return;
    setSetup((s) => ({ ...s, initial: withInitial(s.initial, control, value as number) }));
    dispatch({ type: "last" });
  };

  // Pause the clock (not the state) while the player is off screen.
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e?.isIntersecting ?? true));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // An experiment of the lesson asks for a setup: load it, play it, and bring the player into view.
  useEffect(() => {
    if (!listen) return;
    const onRequest = (e: Event) => {
      const request = (e as CustomEvent<LabRequest>).detail;
      if (!request || !mod.presets[request.preset]) return;
      const base = setupFor(mod, request.preset);
      let initial = base.initial;
      for (const [key, value] of Object.entries(request.start ?? {})) {
        const control = mod.initialControls?.find((c) => c.key === key);
        if (control) initial = withInitial(initial, control, value);
      }
      track("experiment", { sim: simId, preset: request.preset });
      setSetup({ preset: request.preset, params: { ...base.params, ...request.params }, initial });
      dispatch(reduced.current ? { type: "last" } : { type: "restart" });
      box.current?.scrollIntoView({ behavior: reduced.current ? "auto" : "smooth", block: "start" });
    };
    window.addEventListener(LAB_EVENT, onRequest);
    return () => window.removeEventListener(LAB_EVENT, onRequest);
  }, [listen, mod, simId, dispatch]);

  // Clock → frame. The fractional position lives in a ref so slow speeds still advance.
  const kRef = useRef(state.k);
  kRef.current = state.k;
  useEffect(() => {
    if (!state.playing || !visible) return;
    let pos = kRef.current;
    let prev = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      pos = advanceFrame(pos, (now - prev) / 1000, speed, config.dt * config.substeps, last);
      prev = now;
      dispatch({ type: "seek", k: Math.floor(pos) });
      if (pos >= last) dispatch({ type: "pause" });
      else raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [state.playing, visible, speed, config, last, dispatch]);

  const [painted, setPainted] = useState(false);
  const onPainted = useCallback(() => setPainted(true), []);
  const paint = useCallback<Paint>(
    (ctx, width, height) => {
      if (!theme) return;
      mod.draw(ctx, run, Math.min(state.k, last), { width, height, layers, text: canvasText, number: { decimal, digits: 2 } }, theme);
    },
    // `fonts` is a dependency on purpose: repaint once the web fonts arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mod, run, state.k, last, decimal, theme, fonts, canvasText, layers],
  );

  // The module formats the values its description needs; without `describe`, the parameters are offered.
  const values =
    mod.describe?.(run, { decimal, digits: 2 }) ??
    Object.fromEntries(controls.filter((c) => c.kind === "range").map((c) => [c.key, formatFixed(params[c.key] as number, 2, decimal)]));
  const description = t(`sims.${simId}.describe`, values);
  // What advances, in the notation of the simulation's lessons: t with its unit, or n, or s (ADR-042).
  const readClock = (k: number) =>
    formatClock(
      mod.clock?.(run, k, { number: { decimal, digits: 2 }, text: canvasText }) ?? {
        symbol: "t",
        value: formatFixed(frameTime(config, k), 1, decimal),
      },
    );
  const clock = readClock(Math.min(state.k, last));
  // The last frame's reading is the widest: reserving its width keeps the slider from shifting as the run plays.
  const clockWidth = `${readClock(last).length}ch`;
  const clockKey = `sims.${simId}.clock`;
  const clockLabel = t.has(clockKey) ? t(clockKey) : t("player.time");

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "BUTTON" || tag === "SELECT") return; // native activation
    if (tag === "INPUT" && e.key !== " " && e.key.toLowerCase() !== "k") return; // sliders keep their arrows
    const action = keyToAction(e.key, e.shiftKey);
    if (!action) return;
    e.preventDefault();
    dispatch(action);
  };

  // Menu options (a function to expand, say) have their own key: sims.<id>.options.<param>.<option>.
  const optionLabel = (key: string, option: string) => t(`sims.${simId}.options.${key}.${option}`);
  const title = t(`sims.${simId}.title`);
  return (
    <div ref={box} role="group" aria-label={title} tabIndex={0} onKeyDown={onKeyDown} className="rounded-2xl">
      <div className={`relative ${aspect} w-full overflow-hidden rounded-2xl border border-border bg-surface`}>
        {!painted && <div className="absolute inset-0">{children}</div>}
        <CanvasHost paint={paint} label={description} onPainted={onPainted} className="absolute inset-0 h-full w-full" />
      </div>

      <div className="mt-4 grid gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!state.playing) track("play", { sim: simId });
              dispatch({ type: "toggle" });
            }}
            aria-label={state.playing ? t("player.pause") : state.k >= last ? t("player.replay") : t("player.play")}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-on-primary hover:opacity-90"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4 fill-current">
              {state.playing ? (
                <path d="M4 3h3v10H4zM9 3h3v10H9z" />
              ) : state.k >= last ? (
                <path d="M8 3a5 5 0 1 1-4.6 3H1.5L4.5 2l3 4H5.6A3 3 0 1 0 8 5z" />
              ) : (
                <path d="M4 2.5v11l9-5.5z" />
              )}
            </svg>
          </button>
          <input
            type="range"
            min={0}
            max={last}
            step={1}
            value={Math.min(state.k, last)}
            aria-label={clockLabel}
            aria-valuetext={clock}
            onChange={(e) => {
              dispatch({ type: "pause" });
              dispatch({ type: "seek", k: Number(e.currentTarget.value) });
            }}
            className="h-6 w-full accent-primary"
          />
          <span style={{ minWidth: clockWidth }} className="shrink-0 text-right font-mono text-sm whitespace-nowrap text-muted tabular-nums">
            {clock}
          </span>
        </div>
        {presets && presets.length > 1 && (
          <div role="group" aria-label={t("player.presets")} className="flex flex-wrap gap-2">
            {presets.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={setup.preset === name}
                onClick={() => choosePreset(name)}
                className="rounded-full border border-border px-3 py-1.5 text-sm text-ink hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
              >
                {t(`sims.${simId}.presets.${name}`)}
              </button>
            ))}
          </div>
        )}
        {full ? (
          <div className="grid gap-6 pt-1 md:grid-cols-3">
            {startControls.length > 0 && (
              <fieldset className="min-w-0">
                <legend className="mb-2 font-mono text-xs tracking-wider text-muted uppercase">{t("player.start")}</legend>
                <ParamPanel controls={startControls} values={initialValues(mod.initialControls, initial)} decimal={decimal} label={(key) => t(`sims.${simId}.initial.${key}`)} onChange={onStart} />
              </fieldset>
            )}
            <fieldset className="min-w-0">
              <legend className="mb-2 font-mono text-xs tracking-wider text-muted uppercase">{t("player.parameters")}</legend>
              <ParamPanel controls={controls} values={params} decimal={decimal} label={(key) => t(`sims.${simId}.params.${key}`)} optionLabel={optionLabel} onChange={onParam} />
            </fieldset>
            {layerControls.length > 0 && (
              <fieldset className="min-w-0">
                <legend className="mb-2 font-mono text-xs tracking-wider text-muted uppercase">{t("player.show")}</legend>
                <ParamPanel
                  controls={layerControls}
                  values={layers}
                  decimal={decimal}
                  label={(key) => t(`sims.${simId}.layers.${key}`)}
                  onChange={(key, value) => setLayers((l) => ({ ...l, [key]: Boolean(value) }))}
                />
              </fieldset>
            )}
          </div>
        ) : (
          <ParamPanel controls={controls} values={params} decimal={decimal} label={(key) => t(`sims.${simId}.params.${key}`)} optionLabel={optionLabel} onChange={onParam} />
        )}
        <p className="hidden text-xs text-muted pointer-fine:block">{t("player.keys")}</p>
      </div>
      {readout && Readout && <Readout run={run} decimal={decimal} />}
    </div>
  );
}
