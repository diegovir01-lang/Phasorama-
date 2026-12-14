"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, passwordConfigured, passwordMatches, SESSION_MS, signSession } from "@/lib/admin-auth";

export async function login(form: FormData): Promise<void> {
  const password = process.env.ADMIN_PASSWORD;
  if (!passwordConfigured(password)) redirect("/admin");
  const given = form.get("password");
  if (typeof given !== "string" || !passwordMatches(given, password)) {
    // A pause per wrong guess; the password's length does the rest.
    await new Promise((r) => setTimeout(r, 800));
    console.warn("admin login failed");
    redirect("/admin?error=1");
  }
  (await cookies()).set(ADMIN_COOKIE, signSession(password, Date.now()), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/admin",
    maxAge: SESSION_MS / 1000,
  });
  redirect("/admin");
}

export async function logout(): Promise<void> {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin");
}
