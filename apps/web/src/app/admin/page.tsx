import Link from "next/link";
import type { ReactNode } from "react";
import { BarChart } from "@/components/admin/BarChart";
import { OwnVisits } from "@/components/admin/OwnVisits";
import { MIN_PASSWORD } from "@/lib/admin-auth";
import { change, summarizeWaitlist, type Count } from "@/lib/admin-data";
import { adminState, readBilling, readUmami, readWaitlist, type BillingData } from "@/lib/admin-sources";
import { summarizeBilling } from "@/lib/billing/metrics";
import { billingMode, paddleConfig, paddleEnvironment } from "@/lib/billing/mode";
import { formatPrice, PRO_PRICES } from "@/lib/billing/plans";
import { BILLING_LEGAL_APPROVED } from "@/lib/legal";
import { login, logout, syncPrices } from "./actions";

export const dynamic = "force-dynamic";

const PERIODS = [7, 30, 90] as const;
const ROLE: Record<string, string> = {
  hs_student: "Estudiante de colegio",
  uni_student: "Estudiante universitario",
  teacher: "Docente o profesor",
  self_learner: "Aprende por su cuenta",
  other: "Otro",
  none: "Sin indicar",
};
const LOCALE: Record<string, string> = { es: "Español", en: "Inglés" };
const n = (v: number) => new Intl.NumberFormat("es-CO").format(v);
const when = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const duration = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);

/** Everything the panel shows, read once per request, with the moment it was read. */
async function load(days: number) {
  const [list, umami, billing] = await Promise.all([readWaitlist(), readUmami(days), readBilling()]);
  return { list, umami, billing, now: Date.now() };
}

/** The owner's panel (ADR-026): who signed up, who visits, and what is deployed. */
export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const state = await adminState();
  const params = await searchParams;
  if (state === "unconfigured") return <Unconfigured short={Boolean(process.env.ADMIN_PASSWORD)} />;
  if (state === "out") return <Login failed={params.error === "1"} />;

  const days = PERIODS.find((p) => String(p) === params.dias) ?? 30;
  const { list, umami, billing, now } = await load(days);
  const sync = typeof params.sync === "string" ? params.sync : undefined;
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);

  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Panel de Phasorama</h1>
          <p className="mt-1 text-sm text-muted">
            {sha ? <>Versión publicada: <code className="font-mono">{sha}</code> · </> : null}
            {when(new Date(now).toISOString())} (hora de Bogotá)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <nav aria-label="Periodo" className="flex rounded-full border border-border p-1 text-sm">
            {PERIODS.map((p) => (
              <Link key={p} href={`/admin?dias=${p}`} aria-current={p === days ? "page" : undefined} className={`rounded-full px-3 py-1 ${p === days ? "bg-primary text-on-primary" : "hover:bg-surface"}`}>
                {p} días
              </Link>
            ))}
          </nav>
          <form action={logout}>
            <button className="rounded-full border border-border px-4 py-1.5 text-sm hover:bg-surface">Salir</button>
          </form>
        </div>
      </header>

      <Section title="Registro de interesados">
        {list.state === "missing" && <Note>Este despliegue no tiene base de datos (solo producción la tiene).</Note>}
        {list.state === "error" && (
          <Note>
            No se pudo leer la lista (código <code>{list.detail}</code>). Si es <code>42501</code>, falta el permiso de lectura: ejecuta la migración <code>20261215120000_waitlist_read.sql</code> en Supabase.
          </Note>
        )}
        {list.state === "ok" && <Waitlist rows={list.data} now={now} days={days} />}
      </Section>

      <Section title={paddleEnvironment(process.env) === "live" ? "Suscripciones (Paddle, en vivo)" : "Suscripciones (Paddle, modo de prueba)"} id="suscripciones">
        <Billing source={billing} now={now} days={days} sync={sync} />
      </Section>

      <Section title={`Visitas (últimos ${days} días)`}>
        <OwnVisits />
        {umami.state === "missing" && (
          <div className="rounded-xl border border-border bg-surface p-4 text-sm">
            <p>Las visitas, las páginas más vistas, los países y las acciones (play, ejemplos) están en Umami.</p>
            <a href="https://cloud.umami.is" target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-full bg-primary px-4 py-1.5 font-bold text-on-primary">
              Abrir Umami ↗
            </a>
            <p className="mt-3 text-muted">
              Para verlas aquí mismo hace falta una clave de la API de Umami guardada en Vercel como <code>UMAMI_API_KEY</code>; no todos los planes de Umami Cloud la ofrecen.
            </p>
          </div>
        )}
        {umami.state === "error" && <Note>Umami no respondió: {umami.detail}. Las visitas siguen visibles en cloud.umami.is.</Note>}
        {umami.state === "ok" && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Tile label="Visitantes" value={n(umami.data.stats.visitors)} delta={change(umami.data.stats.visitors, umami.data.stats.previous?.visitors)} />
              <Tile label="Visitas" value={n(umami.data.stats.visits)} delta={change(umami.data.stats.visits, umami.data.stats.previous?.visits)} />
              <Tile label="Páginas vistas" value={n(umami.data.stats.pageviews)} delta={change(umami.data.stats.pageviews, umami.data.stats.previous?.pageviews)} />
              <Tile label="Rebote" value={umami.data.stats.visits ? `${Math.round((100 * umami.data.stats.bounces) / umami.data.stats.visits)} %` : "—"} />
              <Tile label="Tiempo por visita" value={umami.data.stats.visits ? duration(umami.data.stats.totaltime / umami.data.stats.visits) : "—"} />
            </div>
            <p className="mt-3 text-sm text-muted">En este momento: {n(umami.data.active)} {umami.data.active === 1 ? "persona" : "personas"} en el sitio. Los cambios son frente a los {days} días anteriores.</p>
            <BarChart data={umami.data.daily} label={`Visitas por día, últimos ${days} días`} unit="visitas" />
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <Ranking title="Páginas más vistas" rows={umami.data.pages} />
              <Ranking title="De dónde llegan" rows={umami.data.referrers} empty="Directo o sin dato" />
              <Ranking title="Países" rows={umami.data.countries} />
              <Ranking title="Acciones (play, ejemplos)" rows={umami.data.events} />
            </div>
          </>
        )}
      </Section>

      <Section title="Accesos directos">
        <ul className="grid gap-2 sm:grid-cols-2">
          <LinkItem href="https://cloud.umami.is" text="Umami: todas las métricas de visitas" />
          <LinkItem href="https://supabase.com/dashboard" text="Supabase: la tabla waitlist (Table Editor)" />
          <LinkItem href="https://search.google.com/search-console" text="Google Search Console: búsquedas e indexación" />
          <LinkItem href="https://vercel.com/dashboard" text="Vercel: despliegues y registros" />
          <LinkItem href="https://github.com/diegovir01-lang/Phasorama-" text="GitHub: el código y las pruebas" />
          <LinkItem href="https://sandbox-vendors.paddle.com" text="Paddle (sandbox): productos, clientes y webhooks" />
          <LinkItem href="/es" text="El sitio público" />
        </ul>
      </Section>
    </main>
  );
}

function Waitlist({ rows, now, days }: { rows: Parameters<typeof summarizeWaitlist>[0]; now: number; days: number }) {
  const s = summarizeWaitlist(rows, now, days);
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <Tile label="En total" value={n(s.total)} />
        <Tile label="Últimos 7 días" value={n(s.last7)} />
        <Tile label="Últimos 30 días" value={n(s.last30)} />
      </div>
      <BarChart data={s.byDay} label={`Registros por día, últimos ${days} días`} unit="registros" />
      <div className="mt-6 grid gap-6 sm:grid-cols-3">
        <Ranking title="Idioma" rows={s.byLocale.map((c) => ({ ...c, key: LOCALE[c.key] ?? c.key }))} />
        <Ranking title="Perfil" rows={s.byRole.map((c) => ({ ...c, key: ROLE[c.key] ?? c.key }))} />
        <Ranking title="Origen (utm_source)" rows={s.bySource.map((c) => ({ ...c, key: c.key === "direct" ? "Directo" : c.key }))} />
      </div>
      <div className="mt-6 flex items-center justify-between gap-4">
        <h3 className="font-bold">Últimos registros</h3>
        {rows.length > 0 && (
          // A plain link: the route answers with a file to download, not a page to navigate to.
          <a href="/admin/export" download className="rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-on-primary">
            Descargar CSV ({n(rows.length)})
          </a>
        )}
      </div>
      {rows.length === 0 ? (
        <Note>Todavía no hay nadie inscrito.</Note>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
            {rows.slice(0, 50).map((r) => (
              <li key={r.email} className="py-2.5 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                <span className="font-mono break-all">{r.email}</span>
                <span className="mt-0.5 block text-muted sm:mt-0 sm:text-right">
                  {when(r.created_at)} · {LOCALE[r.locale] ?? r.locale} · {ROLE[r.role ?? "none"] ?? r.role}
                  {r.source ? ` · ${r.source}` : ""}
                </span>
              </li>
            ))}
          </ul>
          {rows.length > 50 && <p className="mt-2 text-sm text-muted">Se muestran los 50 más recientes; el CSV tiene todos.</p>}
        </>
      )}
      <p className="mt-4 text-sm text-muted">
        Para borrar a alguien que lo pida: Supabase → Table Editor → waitlist, marca su fila y elige Delete.
      </p>
    </>
  );
}

const MODE: Record<string, string> = {
  off: "Apagadas: nadie ve precios ni cuentas, y todas las simulaciones están abiertas.",
  owner: "Solo tú: los precios, la cuenta y el bloqueo Pro funcionan únicamente en este navegador (mientras tengas la sesión del panel).",
  preview: "Vitrina: todo el mundo ve la página de precios (lo que pide la revisión de Paddle), y cualquiera puede crear cuenta, pero solo tú puedes pagar; para los demás, todo sigue abierto.",
  public: "Públicas: todo el mundo ve precios y cuentas, y Pro está bloqueado para quien no paga.",
};
const SETTING: Record<string, string> = { ok: "✓ configurada", missing: "✗ falta", wrong: "✗ es del otro entorno de Paddle: rechazada" };
const usd = (minor: number) => formatPrice(Math.round(minor), ",");

/** Subscriptions (ADR-027): how billing is set up, the price sync, the numbers and the latest Paddle events. */
function Billing({ source, now, days, sync }: { source: Awaited<ReturnType<typeof readBilling>>; now: number; days: number; sync: string | undefined }) {
  const mode = billingMode(process.env);
  const config = paddleConfig(process.env);
  return (
    <>
      <dl className="grid gap-x-6 gap-y-2 rounded-xl border border-border bg-surface p-4 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="font-bold">Estado (variable BILLING)</dt>
        <dd>{MODE[mode]}</dd>
        <dt className="font-bold">Paddle</dt>
        <dd>{config.environment === "sandbox" ? "Sandbox: pagos de prueba, ningún cobro real." : "EN VIVO: cobros reales a tarjetas reales."}</dd>
        <dt className="font-bold">PADDLE_API_KEY</dt>
        <dd>{SETTING[config.apiKey]}</dd>
        <dt className="font-bold">PADDLE_WEBHOOK_SECRET</dt>
        <dd>{SETTING[config.webhookSecret]}</dd>
        <dt className="font-bold">NEXT_PUBLIC_PADDLE_CLIENT_TOKEN</dt>
        <dd>{SETTING[config.clientToken]}</dd>
        <dt className="font-bold">Textos legales</dt>
        <dd>{BILLING_LEGAL_APPROVED ? "Aprobados: términos y reembolsos publicados." : "Borradores sin aprobar: no se publican y las suscripciones no pueden abrirse al público."}</dd>
      </dl>

      {sync?.startsWith("ok-") && (
        <Note>
          Precios sincronizados con Paddle. Nuevos: {sync.split("-")[1]}; archivados: {sync.split("-")[2]}.
        </Note>
      )}
      {sync === "missing" && <Note>Para sincronizar hacen falta PADDLE_API_KEY y la base de datos.</Note>}
      {sync?.startsWith("error-") && <Note>La sincronización falló: {decodeURIComponent(sync.slice(6))}.</Note>}

      {source.state === "missing" && <Note>Este despliegue no tiene base de datos (solo producción la tiene).</Note>}
      {source.state === "error" && (
        <Note>
          No se pudieron leer las suscripciones (código <code>{source.detail}</code>). Si es <code>42P01</code> o <code>PGRST205</code>, falta ejecutar la migración <code>20261215130000_accounts_billing.sql</code> en Supabase.
        </Note>
      )}
      {source.state === "ok" && <BillingNumbers data={source.data} now={now} days={days} />}

      <form action={syncPrices} className="mt-4 flex flex-wrap items-center gap-3">
        <button className="rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-on-primary">Sincronizar precios con Paddle</button>
        <span className="text-sm text-muted">
          Crea en Paddle el producto Pro con {usd(PRO_PRICES.month)}/mes y {usd(PRO_PRICES.year)}/año (los valores de <code>plans.ts</code>). Repetirlo no cambia nada.
        </span>
      </form>
    </>
  );
}

function BillingNumbers({ data, now, days }: { data: BillingData; now: number; days: number }) {
  const s = summarizeBilling(data.subscriptions, data.prices, data.accounts, now, days);
  const active = data.prices.filter((p) => p.active);
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Cuentas creadas" value={n(s.accounts)} />
        <Tile label="Con Pro" value={n(s.pro)} />
        <Tile label="Conversión a Pro" value={s.conversion === null ? "—" : `${s.conversion.toFixed(1).replace(".", ",")} %`} />
        <Tile label={paddleEnvironment(process.env) === "live" ? "Ingreso mensual" : "Ingreso mensual (prueba)"} value={usd(s.mrrMinor)} />
        <Tile label="Mensuales / anuales" value={`${n(s.monthly)} / ${n(s.yearly)}`} />
        <Tile label={`Nuevas (${days} días)`} value={n(s.started)} />
        <Tile label={`Canceladas (${days} días)`} value={n(s.canceled)} />
        <Tile label="Pago fallido" value={n(s.pastDue)} />
      </div>
      <p className="mt-3 text-sm text-muted">
        {s.ending > 0 ? `${n(s.ending)} con cancelación programada (conservan Pro hasta el fin del periodo). ` : ""}
        El ingreso mensual cuenta las suscripciones activas, con las anuales divididas entre 12. Precios activos:{" "}
        {active.length ? active.map((p) => `${p.billing_interval === "year" ? "anual" : "mensual"} ${usd(p.amount_minor)} (${p.provider_price_id})`).join(" · ") : "ninguno todavía; usa el botón de sincronizar."}
      </p>
      <h3 className="mt-6 font-bold">Últimos avisos de Paddle</h3>
      {data.events.length === 0 ? (
        <Note>Todavía no llega ninguno. Llegan cuando alguien paga, renueva o cancela.</Note>
      ) : (
        <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
          {data.events.map((e) => (
            <li key={e.event_id} className="py-2.5 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
              <span className="font-mono">{e.event_type}</span>
              <span className="mt-0.5 block text-muted sm:mt-0 sm:text-right">
                {when(e.occurred_at)} · {e.subscription_id ?? "—"} · {e.error ? `✗ ${e.error}` : e.processed_at ? "✓ aplicado" : "pendiente"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section className="mt-10 scroll-mt-6" id={id}>
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Tile({ label, value, delta }: { label: string; value: string; delta?: number | null }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
      {delta != null && (
        <p className="mt-1 text-xs text-muted">
          {delta >= 0 ? "▲" : "▼"} {Math.abs(Math.round(delta))} % vs. periodo anterior
        </p>
      )}
    </div>
  );
}

function Ranking({ title, rows, empty = "—" }: { title: string; rows: Count[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Sin datos todavía.</p>
      ) : (
        <ul className="mt-2 space-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.key || "∅"} className="relative flex justify-between gap-3 rounded-md px-2 py-1">
              <span aria-hidden className="absolute inset-y-0 left-0 rounded-md" style={{ width: `${(100 * r.count) / max}%`, background: "color-mix(in srgb, var(--series-1) 16%, transparent)" }} />
              <span className="relative truncate">{r.key || empty}</span>
              <span className="relative font-mono">{n(r.count)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="mt-2 rounded-xl border border-border bg-surface p-4 text-sm">{children}</p>;
}

function LinkItem({ href, text }: { href: string; text: string }) {
  return (
    <li>
      <a href={href} className="block rounded-xl border border-border bg-surface px-4 py-3 text-sm hover:border-primary" {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {text} {href.startsWith("http") ? "↗" : ""}
      </a>
    </li>
  );
}

function Login({ failed }: { failed: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <h1 className="font-display text-2xl font-semibold">Panel de Phasorama</h1>
      <form action={login} className="mt-6 space-y-3">
        <label htmlFor="password" className="block font-bold">
          Contraseña
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required minLength={MIN_PASSWORD} aria-invalid={failed || undefined} className="w-full rounded-xl border border-muted bg-ground px-4 py-3" />
        {failed && (
          <p role="alert" className="text-sm">
            Contraseña incorrecta.
          </p>
        )}
        <button className="w-full rounded-full bg-primary px-5 py-3 font-bold text-on-primary">Entrar</button>
      </form>
    </main>
  );
}

/** Says whether the password is missing or too short, never anything else about it. */
function Unconfigured({ short }: { short: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
      <h1 className="font-display text-2xl font-semibold">Panel de Phasorama</h1>
      <p className="mt-4">
        El panel está apagado:{" "}
        {short ? (
          <>
            la variable <code>ADMIN_PASSWORD</code> existe, pero tiene menos de {MIN_PASSWORD} caracteres.
          </>
        ) : (
          <>
            este despliegue no tiene la variable <code>ADMIN_PASSWORD</code>.
          </>
        )}{" "}
        Se configura en Vercel, en Settings → Environment Variables (Production), y se aplica al volver a publicar.
      </p>
    </main>
  );
}
