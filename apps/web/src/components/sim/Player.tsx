"use client";

import { formatFixed, frameTime, parseRunConfig, type AnySimModule, type Theme } from "@phasorama/sim-core";
import { registry, type SimId } from "@phasorama/sims";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { CanvasHost, type Paint } from "./CanvasHost";
import { ParamPanel } from "./ParamPanel";
import { advanceFrame, controlsFromSchema, keyToAction, playerReducer, themeFromCss, type PlayerAction, type PlayerState } from "@/lib/player";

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
  simId: SimId;
  preset: string;
  autoplay?: boolean;
  /** Simulated seconds per wall-clock second. */
  speed?: number;
  /** Server-rendered stand-in, shown until the first frame is painted. */
  children?: ReactNode;
}

/**
 * Plays a simulation: computes the run once per parameter change, maps the clock to a frame, and calls the
 * module's pure draw. Keyboard: Space/K play-pause, ← → step (Shift ×10), Home/End. With reduced motion it
 * never autoplays and opens on the last frame, the complete picture.
 */
export function Player({ simId, preset, autoplay = false, speed = 1, children }: PlayerProps) {
  const mod: AnySimModule = registry[simId];
  const t = useTranslations();
  const locale = useLocale();
  const decimal = locale === "es" ? "," : ".";
  const theme = useCanvasTheme();
  const fonts = useFontsReady();

  const base = mod.presets[preset];
  if (!base) throw new Error(`${simId} has no preset ${preset}`);
  const [params, setParams] = useState<Record<string, unknown>>(() => ({ ...mod.defaults, ...base.params }));
  const config = useMemo(
    () => parseRunConfig(mod, { simId: mod.id, simVersion: mod.version, seed: 0, ...base, params }),
    [mod, base, params],
  );
  const run = useMemo(() => mod.simulate(config), [mod, config]);
  // Labels drawn inside the canvas (legends), translated; a simulation without them gets an empty record.
  const canvasKey = `sims.${simId}.canvas`;
  const canvasText = useMemo<Record<string, string>>(
    () => (t.has(canvasKey) ? (t.raw(canvasKey) as Record<string, string>) : {}),
    [t, canvasKey],
  );
  const last = config.frames;
  const controls = useMemo(() => controlsFromSchema(mod.schema), [mod]);

  const [state, rawDispatch] = useReducer(
    (s: PlayerState, a: PlayerAction) => playerReducer(s, a, last),
    { k: 0, playing: false },
  );
  const dispatch = rawDispatch;

  // Autoplay once on mount unless the reader prefers reduced motion; then show the complete picture.
  // matchMedia is read here, not through `reduced`: during hydration that still holds the server's value.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    dispatch(prefersReduced || !autoplay ? { type: "last" } : { type: "restart" });
  }, [autoplay, dispatch]);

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
      mod.draw(ctx, run, Math.min(state.k, last), { width, height, text: canvasText, number: { decimal, digits: 2 } }, theme);
    },
    // `fonts` is a dependency on purpose: repaint once the web fonts arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mod, run, state.k, last, decimal, theme, fonts, canvasText],
  );

  // The module formats the values its description needs; without `describe`, the parameters are offered.
  const values =
    mod.describe?.(run, { decimal, digits: 2 }) ??
    Object.fromEntries(controls.filter((c) => c.kind === "range").map((c) => [c.key, formatFixed(params[c.key] as number, 2, decimal)]));
  const description = t(`sims.${simId}.describe`, values);
  const time = formatFixed(frameTime(config, Math.min(state.k, last)), 1, decimal);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "BUTTON" || tag === "SELECT") return; // native activation
    if (tag === "INPUT" && e.key !== " " && e.key.toLowerCase() !== "k") return; // sliders keep their arrows
    const action = keyToAction(e.key, e.shiftKey);
    if (!action) return;
    e.preventDefault();
    dispatch(action);
  };

  const title = t(`sims.${simId}.title`);
  return (
    <div ref={box} role="group" aria-label={title} tabIndex={0} onKeyDown={onKeyDown} className="rounded-2xl">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-border bg-surface">
        {!painted && <div className="absolute inset-0">{children}</div>}
        <CanvasHost paint={paint} label={description} onPainted={onPainted} className="absolute inset-0 h-full w-full" />
      </div>

      <div className="mt-4 grid gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => dispatch({ type: "toggle" })}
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
            aria-label={t("player.time")}
            aria-valuetext={`t = ${time}`}
            onChange={(e) => {
              dispatch({ type: "pause" });
              dispatch({ type: "seek", k: Number(e.currentTarget.value) });
            }}
            className="h-6 w-full accent-primary"
          />
          <span className="min-w-[4.5rem] text-right font-mono text-sm text-muted tabular-nums">t = {time}</span>
        </div>
        <ParamPanel
          controls={controls}
          values={params}
          decimal={decimal}
          label={(key) => t(`sims.${simId}.params.${key}`)}
          onChange={(key, value) => {
            setParams((p) => ({ ...p, [key]: value }));
            dispatch({ type: "last" }); // the complete new portrait, at once
          }}
        />
        <p className="hidden text-xs text-muted pointer-fine:block">{t("player.keys")}</p>
      </div>
    </div>
  );
}
