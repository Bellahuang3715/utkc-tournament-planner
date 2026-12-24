import { describe, expect, it } from "vitest";

import {
  isDemoEmail,
  needsEmailVerification,
  newDemoCredentials,
} from "./demo_account";

describe("demo_account", () => {
  it("recognizes disposable demo emails", () => {
    expect(isDemoEmail("demo-abc@example.org")).toBe(true);
    expect(isDemoEmail("organizer@example.org")).toBe(false);
    expect(isDemoEmail(null)).toBe(false);
  });

  it("skips verification for verified and demo users", () => {
    expect(
      needsEmailVerification({ email: "a@b.com", emailVerified: true }),
    ).toBe(false);
    expect(
      needsEmailVerification({
        email: "demo-x@example.org",
        emailVerified: false,
      }),
    ).toBe(false);
    expect(
      needsEmailVerification({ email: "a@b.com", emailVerified: false }),
    ).toBe(true);
  });

  it("builds a demo email and a long enough password", () => {
    const creds = newDemoCredentials();
    expect(isDemoEmail(creds.email)).toBe(true);
    expect(creds.password.length).toBeGreaterThanOrEqual(8);
  });
});
