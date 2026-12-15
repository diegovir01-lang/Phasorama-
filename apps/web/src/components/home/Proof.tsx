import { formatFixed, formatScientific } from "@phasorama/sim-core";
import type { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { HomeProof } from "@/content/home-proof";
import type { hrefs } from "@/lib/learn/catalog";

type T = Awaited<ReturnType<typeof getTranslations>>;

const NBSP = " ";

/**
 * "Checked, not assumed" (ADR-032): the 170° pendulum of the home page, its angle plotted from the simulation's
 * own frames, beside the numbers the simulation and the theory give. Static SVG drawn on the server: no script,
 * nothing that moves, and a fixed aspect ratio, so it cannot shift the page while it loads.
 */
export function Proof({ proof, decimal, labHref, t }: { proof: HomeProof; decimal: "." | ","; labHref: ReturnType<typeof hrefs.lesson>; t: T }) {
  const s = (x: number, digits: number) => `${formatFixed(x, digits, decimal)}${NBSP}s`;
  const amplitude = `${formatFixed(proof.amplitude, 0, decimal)}°`;
  const L = `${formatFixed(proof.L, 0, decimal)}${NBSP}m`;
  // As many decimals as the agreement allows, so the matching digits show; at least 3.
  const digits = Math.max(3, Math.floor(-Math.log10(proof.relative)) - 1);
  const figures = Math.floor(-Math.log10(proof.relative));
  const short = (proof.exact - proof.smallAngle) / proof.exact;
  const pct = decimal === "," ? `${formatFixed(short * 100, 0, decimal)}${NBSP}%` : `${formatFixed(short * 100, 0, decimal)}%`;

  // The plot: time across, angle up, in a viewBox small enough that its text stays legible on a phone.
  // 360 units wide: on a 390 px phone the text is drawn at about 12 px, on a desktop at about 18 px.
  const W = 360;
  const H = 232;
  const m = { left: 38, right: 10, top: 30, bottom: 36 };
  const x = (tt: number) => m.left + (tt / proof.span) * (W - m.left - m.right);
  const y = (deg: number) => m.top + ((180 - deg) / 360) * (H - m.top - m.bottom);
  const path = proof.curve.map(([tt, th], i) => `${i ? "L" : "M"}${x(tt).toFixed(1)} ${y(th).toFixed(1)}`).join("");
  const seconds = Array.from({ length: Math.floor(proof.span) + 1 }, (_, i) => i);
  const angles = [-180, -90, 0, 90, 180];
  const rising = proof.curve.find(([tt, th]) => tt > proof.exact / 2 && th >= 0)?.[0] ?? 0.75 * proof.exact;
  const titleId = "proof-title";
  const descId = "proof-desc";

  return (
    <section aria-labelledby="proof" className="border-t border-border py-12">
      <h2 id="proof" className="font-display text-2xl font-semibold tracking-tight">
        {t("proof.heading")}
      </h2>
      <p className="mt-3 max-w-3xl leading-relaxed text-muted">{t("proof.lead", { L, amplitude })}</p>
      <div className="mt-8 grid items-start gap-8 md:grid-cols-2">
        <figure className="m-0 rounded-2xl border border-border bg-surface p-3 sm:p-4">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${titleId} ${descId}`} className="block h-auto w-full" style={{ aspectRatio: `${W} / ${H}` }}>
            <title id={titleId}>{t("proof.figure.title", { amplitude })}</title>
            <desc id={descId}>{t("proof.figure.desc", { amplitude, measured: s(proof.measured, 3), exact: s(proof.exact, 3), smallAngle: s(proof.smallAngle, 3) })}</desc>
            <g className="text-muted" fontSize="13" fill="currentColor">
              {angles.map((a) => (
                <g key={a}>
                  <line x1={m.left} x2={W - m.right} y1={y(a)} y2={y(a)} stroke="var(--border)" strokeWidth={a === 0 ? 1.5 : 1} />
                  <text x={m.left - 6} y={y(a)} textAnchor="end" dominantBaseline="middle">
                    {a < 0 ? `−${-a}` : a}
                  </text>
                </g>
              ))}
              {seconds.map((sec) => (
                <text key={sec} x={x(sec)} y={H - m.bottom + 16} textAnchor="middle">
                  {sec}
                </text>
              ))}
              <text x={W - m.right} y={H - 4} textAnchor="end">
                {t("proof.figure.axisTime")}
              </text>
              <text x={2} y={13}>
                {t("proof.figure.axisAngle")}
              </text>
            </g>
            {/* The small-angle formula's period: dashed, orange. */}
            <line x1={x(proof.smallAngle)} x2={x(proof.smallAngle)} y1={m.top - 6} y2={H - m.bottom} stroke="var(--series-2)" strokeWidth="2" strokeDasharray="5 4" />
            <text x={x(proof.smallAngle) - 5} y={m.top - 11} fontSize="13" fill="var(--accent)" textAnchor="end">
              T₀ = {s(proof.smallAngle, 2)}
            </text>
            {/* The exact theory's period: solid ink. */}
            <line x1={x(proof.exact)} x2={x(proof.exact)} y1={m.top - 6} y2={H - m.bottom} stroke="var(--ink)" strokeWidth="1.5" />
            <text x={x(proof.exact) - 5} y={m.top - 11} fontSize="13" fill="var(--ink)" textAnchor="end">
              T = {s(proof.exact, 2)}
            </text>
            {/* The simulation, and where it is back at its start. */}
            <path d={path} fill="none" stroke="var(--series-1)" strokeWidth="2.25" strokeLinejoin="round" />
            <circle cx={x(proof.measured)} cy={y(proof.amplitude)} r="5.5" fill="var(--surface)" stroke="var(--series-1)" strokeWidth="2" />
            {/* Its name, just left of where it climbs back through θ = 0, where the curve is steep and the space is empty. */}
            <text x={x(rising) - 7} y={y(0) - 7} fontSize="13" fill="var(--series-1)" textAnchor="end">
              {t("proof.figure.sim")}
            </text>
          </svg>
          <figcaption className="mt-3 text-sm leading-relaxed text-muted">{t("proof.caption")}</figcaption>
        </figure>
        <div>
          <dl className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border">
            {[
              ["smallAngle", s(proof.smallAngle, digits), "text-muted"],
              ["exact", s(proof.exact, digits), "text-ink"],
              ["measured", s(proof.measured, digits), "text-ink"],
              ["relative", formatScientific(proof.relative, 1, decimal), "text-primary"],
            ].map(([key, value, tone]) => (
              <div key={key} className="bg-surface px-4 py-3">
                <dt className="text-sm text-muted">{t(`proof.rows.${key}`)}</dt>
                <dd className={`mt-1 font-mono text-lg tabular-nums break-all ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 leading-relaxed">{t("proof.verdict", { digits: figures, short: pct })}</p>
          <p className="mt-4">
            <Link href={labHref} className="font-bold text-primary underline-offset-4 hover:underline">
              {t("proof.more")} <span aria-hidden="true">→</span>
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
