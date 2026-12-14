/**
 * The owner's panel login (ADR-026): one password, kept in the ADMIN_PASSWORD environment variable (Vercel,
 * Production, Sensitive), and a session cookie signed with a key derived from it. Changing the password ends
 * every session. Nothing here is stored in the database.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "phasorama_admin";
export const SESSION_MS = 12 * 60 * 60 * 1000;
/** Shorter passwords leave the panel disabled: with no rate limiter, length is what stops guessing. */
export const MIN_PASSWORD = 16;

export function passwordConfigured(password: string | undefined): password is string {
  return typeof password === "string" && password.length >= MIN_PASSWORD;
}

const digest = (s: string) => createHash("sha256").update(s, "utf8").digest();

/** Constant-time comparison (both sides hashed first, so lengths match). */
export function passwordMatches(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

const sessionKey = (password: string) => digest(`phasorama/admin-session/v1\0${password}`);
const mac = (password: string, expires: number) => createHmac("sha256", sessionKey(password)).update(String(expires)).digest("base64url");

/** "<expiry ms>.<HMAC>": nothing secret inside, only proof that the server issued it before the expiry. */
export function signSession(password: string, now: number): string {
  const expires = now + SESSION_MS;
  return `${expires}.${mac(password, expires)}`;
}

export function verifySession(token: string | undefined, password: string, now: number): boolean {
  if (!token) return false;
  const match = /^(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return false;
  const expires = Number(match[1]);
  if (!(expires > now && expires <= now + SESSION_MS)) return false;
  return timingSafeEqual(Buffer.from(match[2]!), Buffer.from(mac(password, expires)));
}
