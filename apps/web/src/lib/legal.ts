/**
 * The privacy notice and the consent it asks for (Law 1581 of 2012, Decree 1377 of 2013, GDPR). ADR-023.
 *
 * Nothing here goes live in production until the owner has approved the texts and filled in who is
 * responsible for the data. Until then the privacy page and the waitlist form exist only in previews and
 * local runs, where they can be reviewed.
 */

/** The version of the notice a person accepts; stored with every waitlist row. Change it when the text changes. */
export const CONSENT_VERSION = "2026-12-14";

/** Who is responsible for the data (Decree 1377, art. 13): to be filled in by the owner, never guessed. */
export interface Controller {
  name: string;
  /** Cédula or NIT. */
  id: string;
  city: string;
  address: string;
  email: string;
  phone: string;
}
export const CONTROLLER: Controller | null = null;

/** Set to true only when the owner approves the privacy notice and the consent text. */
export const LEGAL_APPROVED = false;

/** Whether the privacy page and the waitlist form may be shown in this build. */
export function legalLive(vercelEnv: string | undefined, approved = LEGAL_APPROVED, controller: Controller | null = CONTROLLER): boolean {
  return vercelEnv !== "production" || (approved && controller !== null);
}
