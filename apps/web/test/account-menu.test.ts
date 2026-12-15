import { describe, expect, it } from "vitest";
import { initialOf, menuStart, OWNER_HINT_COOKIE } from "../src/lib/billing/menu";

const session = "sb-avkpnsrwualkhvrhnluo-auth-token=base64-abc";

describe("account icon", () => {
  it("shows nothing while billing is off, whatever the cookies", () => {
    expect(menuStart("off", session)).toBe("none");
    expect(menuStart("off", `${OWNER_HINT_COOKIE}=1`)).toBe("none");
  });

  it("asks the server only when a Supabase session cookie is there", () => {
    expect(menuStart("public", session)).toBe("ask");
    expect(menuStart("owner", `theme=dark; ${session}`)).toBe("ask");
    // Large sessions are split into numbered chunks.
    expect(menuStart("public", "sb-abc-auth-token.0=base64-x; sb-abc-auth-token.1=y")).toBe("ask");
    expect(menuStart("public", "sb-abc-auth-token-code-verifier=x")).toBe("signin");
  });

  it("offers sign-in to everyone when public, and to the owner's browser alone when it is the owner's", () => {
    expect(menuStart("public", "")).toBe("signin");
    expect(menuStart("preview", "")).toBe("signin");
    expect(menuStart("owner", "")).toBe("none");
    expect(menuStart("owner", "other=1")).toBe("none");
    expect(menuStart("owner", `a=1; ${OWNER_HINT_COOKIE}=1`)).toBe("signin");
  });

  it("puts the email's first letter or digit on the icon", () => {
    expect(initialOf("diego@example.com")).toBe("D");
    expect(initialOf("élan@example.com")).toBe("É");
    expect(initialOf("_42@example.com")).toBe("4");
    expect(initialOf(null)).toBe("?");
    expect(initialOf("")).toBe("?");
  });
});
