/**
 * The privacy notice and the consent it asks for (Law 1581 of 2012, Decree 1377 of 2013, GDPR). ADR-023.
 *
 * Nothing here goes live in production until the owner has approved the texts and filled in who is
 * responsible for the data. Until then the privacy page and the waitlist form exist only in previews and
 * local runs, where they can be reviewed.
 */

/** The version of the notice a person accepts; stored with every waitlist row. Change it when the text changes. */
export const CONSENT_VERSION = "2026-12-15.2";

/**
 * Who is responsible for the data: what Decree 1377, art. 13 asks the notice to name (name, domicile, address,
 * email, phone). Given by the owner, never guessed; an empty field shows as pending and keeps the gate shut.
 * The cédula is left out on purpose: the decree does not ask for it, and a published ID number invites fraud.
 */
export interface Controller {
  name: string;
  city: string;
  address: string;
  email: string;
  phone: string;
}
export const CONTROLLER: Controller | null = {
  name: "Diego Virguez",
  city: "Bogotá, Colombia",
  address: "Cra. 55A # 134A-85",
  email: "diegovir01@gmail.com",
  phone: "+57 300 370 1473",
};

/** Whether every detail of the controller is filled in. */
export function controllerComplete(controller: Controller | null): controller is Controller {
  return controller !== null && Object.values(controller).every((v) => v.trim() !== "");
}

/** Set to true only when the owner approves the privacy notice and the consent text. */
export const LEGAL_APPROVED = true;

/** Whether the privacy page and the waitlist form may be shown in this build. */
export function legalLive(vercelEnv: string | undefined, approved = LEGAL_APPROVED, controller: Controller | null = CONTROLLER): boolean {
  return vercelEnv !== "production" || (approved && controllerComplete(controller));
}

/**
 * The terms of service, the refund policy and the privacy notice's section on accounts and payments
 * (ADR-027). Approved by the owner on 2026-12-15 (P-8). Set to true only when the owner approves all three; until then they show only in previews and
 * local runs, and billing cannot go public.
 */
export const BILLING_LEGAL_APPROVED = true;

/** The version of the terms a person accepts when creating an account; kept in the account's metadata. */
export const TERMS_VERSION = "2026-12-15";

/** Whether the terms, the refund policy and the accounts section may be shown in this build. */
export function billingLegalLive(vercelEnv: string | undefined, approved = BILLING_LEGAL_APPROVED): boolean {
  return vercelEnv !== "production" || approved;
}
