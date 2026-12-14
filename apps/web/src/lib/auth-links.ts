/** Where the sign-in link may send the visitor afterwards: a page of this site in one of its languages, nothing else. */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(en|es)(\/[a-z0-9-]+)*$/.test(next) ? next : "/en/account";
}

/**
 * The origin the sign-in email links back to: the one the visitor is on when it is this site or a local
 * run, else the production site. Supabase also checks it against its own list of allowed redirect URLs.
 */
export function linkOrigin(origin: string | null | undefined, site: string): string {
  return origin && /^(https:\/\/(www\.)?phasorama\.site|http:\/\/localhost:\d{2,5})$/.test(origin) ? origin : site;
}
