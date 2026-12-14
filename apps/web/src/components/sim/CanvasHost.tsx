"use client";

import { useEffect, useRef, useState } from "react";

export type Paint = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

interface Size {
  width: number;
  height: number;
  dpr: number;
}

/**
 * A canvas that fills its box and repaints when `paint` changes or the box or device-pixel ratio changes.
 * The backing store is width × dpr pixels and the context is pre-scaled, so `paint` (and every simulation's
 * pure `draw`) works in CSS pixels and stays sharp on high-density screens.
 */
export function CanvasHost({ paint, label, onPainted, className }: { paint: Paint; label: string; onPainted?: () => void; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const measure = () => {
      const r = canvas.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ width: r.width, height: r.height, dpr: window.devicePixelRatio || 1 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(canvas);
    // Moving the window to a screen with another pixel density changes devicePixelRatio without a resize.
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    mq.addEventListener("change", measure);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", measure);
    };
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !size) return;
    const w = Math.round(size.width * size.dpr);
    const h = Math.round(size.height * size.dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    paint(ctx, size.width, size.height);
    onPainted?.();
  }, [paint, size, onPainted]);

  return <canvas ref={ref} role="img" aria-label={label} className={className} />;
}
