import { describe, expect, it } from "vitest";
import { isOwnerPreview, passwordConfigured, signSession, verifySession } from "../src/lib/admin-auth";
import { linkOrigin, safeNext } from "../src/lib/auth-links";
import { submitSignIn, type SendLink } from "../src/lib/billing/account";
import { registry } from "@phasorama/sims";
import { LEGACY_SIM_PAGES, legacyRedirect, lockedPath, proLessonAt } from "../src/lib/billing/gate";
import { BILLING_LEGAL_APPROVED, billingLegalLive, CONSENT_VERSION, TERMS_VERSION } from "../src/lib/legal";

describe("Pro gate", () => {
  const taylor = "/learn/mathematics/differential-calculus/taylor-polynomials";
  const taylorEs = "/aprender/matematicas/calculo-diferencial/polinomios-de-taylor";
  it("catches every spelling of a Pro lesson's address and nothing else", () => {
    for (const path of [
      `/en${taylor}/the-formula-and-its-error`,
      `/es${taylorEs}/la-formula-y-su-error`,
      `/es${taylor}/the-formula-and-its-error`,
      `/en${taylorEs}/la-formula-y-su-error`,
      `/en${taylor}/laboratory/`,
      `/es${taylorEs}/laboratorio`,
      `/en/learn/x/y/polinomios-de-taylor/synthesis-and-assessment`,
    ]) {
      expect(proLessonAt(path), path).toMatchObject({ unitId: "taylor-polynomials" });
    }
    expect(proLessonAt(`/es${taylorEs}/hasta-donde-llega-una-serie`)).toEqual({ locale: "es", unitId: "taylor-polynomials" });
    for (const path of [
      `/en${taylor}/approximating-with-polynomials`, // the preview lesson
      `/es${taylorEs}/aproximar-con-polinomios`,
      `/en${taylor}`, // the unit page
      `/en${taylor}/unknown-lesson`,
      "/en/learn/physics/classical-mechanics/simple-pendulum/laboratory",
      "/es/aprender/sistemas-complejos/teoria-del-caos/atractor-de-lorenz/laboratorio",
      "/en",
      "/en/pricing",
      `/fr${taylor}/laboratory`,
      `/en${taylor}/%E0%A4%A`,
    ]) {
      expect(proLessonAt(path), path).toBeNull();
    }
    expect(lockedPath("es", "taylor-polynomials")).toBe("/es/locked/taylor-polynomials");
  });

  it("sends the old simulation pages to their unit's laboratory, in the same language", () => {
    expect(legacyRedirect("/en/simulations/pendulum")).toBe("/en/learn/physics/classical-mechanics/simple-pendulum/laboratory");
    expect(legacyRedirect("/es/simulaciones/pendulo")).toBe("/es/aprender/fisica/mecanica-clasica/pendulo-simple/laboratorio");
    expect(legacyRedirect("/es/simulaciones/atractor-de-lorenz/")).toBe("/es/aprender/sistemas-complejos/teoria-del-caos/atractor-de-lorenz/laboratorio");
    expect(legacyRedirect("/en/simulations/taylor-polynomials")).toBe(`/en${taylor}/laboratory`);
    for (const path of ["/en/simulations/unknown", "/en/simulations", "/en/learn", "/fr/simulations/pendulum"]) expect(legacyRedirect(path), path).toBeNull();
  });

  it("knows every old slug the simulations had", () => {
    for (const { slugs } of LEGACY_SIM_PAGES) {
      const sim = Object.values(registry).find((m) => slugs.includes(m.meta.slug.en));
      expect(sim, slugs.join()).toBeDefined();
      expect([...slugs].sort()).toEqual([sim!.meta.slug.en, sim!.meta.slug.es].sort());
    }
  });
});

describe("owner preview cookie", () => {
  const PW = "a-long-enough-password-for-tests";
  const NOW = 1_765_800_000_000;
  it("is a separate key: neither cookie opens the other's door", () => {
    expect(passwordConfigured(PW)).toBe(true);
    const preview = signSession(PW, NOW, "owner-preview");
    const admin = signSession(PW, NOW);
    expect(isOwnerPreview(preview, PW, NOW)).toBe(true);
    expect(isOwnerPreview(admin, PW, NOW)).toBe(false);
    expect(verifySession(preview, PW, NOW)).toBe(false);
    expect(isOwnerPreview(preview, "short", NOW)).toBe(false);
    expect(isOwnerPreview(preview, undefined, NOW)).toBe(false);
  });
});

describe("sign-in links", () => {
  it("only sends people back to a page of this site", () => {
    expect(safeNext("/es/cuenta")).toBe("/es/cuenta");
    expect(safeNext("/en/account")).toBe("/en/account");
    for (const bad of [null, "", "//evil.example", "https://evil.example", "/en/../admin", "/admin", "/en/account?x=1", "/\\evil.example"]) {
      expect(safeNext(bad), String(bad)).toBe("/en/account");
    }
    expect(linkOrigin("https://www.phasorama.site", "https://www.phasorama.site")).toBe("https://www.phasorama.site");
    expect(linkOrigin("http://localhost:3000", "https://www.phasorama.site")).toBe("http://localhost:3000");
    expect(linkOrigin("https://evil.example", "https://www.phasorama.site")).toBe("https://www.phasorama.site");
    expect(linkOrigin("https://www.phasorama.site.evil.example", "https://www.phasorama.site")).toBe("https://www.phasorama.site");
    expect(linkOrigin(null, "https://www.phasorama.site")).toBe("https://www.phasorama.site");
  });

  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  const sent: Parameters<SendLink>[0][] = [];
  const send: SendLink = async (request) => {
    sent.push(request);
    return "sent";
  };

  it("sends a link only with a valid email and the terms accepted, recording which texts", async () => {
    expect(await submitSignIn(form({ email: "a@b.co", consent: "yes" }), { visible: false, send })).toMatchObject({ status: "unavailable" });
    expect(await submitSignIn(form({ email: "a@b.co", consent: "yes" }), { visible: true, send: null })).toMatchObject({ status: "unavailable" });
    expect(await submitSignIn(form({ email: "not an email", consent: "yes" }), { visible: true, send })).toMatchObject({ status: "invalid-email" });
    expect(await submitSignIn(form({ email: "a@b.co" }), { visible: true, send })).toEqual({ status: "consent", email: "a@b.co", consent: false });
    expect(sent).toEqual([]);
    expect(await submitSignIn(form({ email: "  Ana@Example.COM ", consent: "yes", locale: "es" }), { visible: true, send })).toEqual({ status: "sent" });
    expect(sent).toEqual([{ email: "ana@example.com", locale: "es", metadata: { locale: "es", terms_version: TERMS_VERSION, privacy_version: CONSENT_VERSION } }]);
    expect(await submitSignIn(form({ email: "a@b.co", consent: "yes" }), { visible: true, send: async () => "rate" })).toMatchObject({ status: "rate" });
  });
});

describe("billing legal texts", () => {
  it("are approved (P-8, 2026-12-15), so production shows them", () => {
    expect(BILLING_LEGAL_APPROVED).toBe(true);
    expect(billingLegalLive("production")).toBe(true);
  });

  it("would stay drafts, shown only outside production, without approval", () => {
    expect(billingLegalLive("production", false)).toBe(false);
    expect(billingLegalLive("preview", false)).toBe(true);
    expect(billingLegalLive(undefined, false)).toBe(true);
  });
});
