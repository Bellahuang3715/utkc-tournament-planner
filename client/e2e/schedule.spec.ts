import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

// Saving the schedule changes the seeded tournament for the rest of the run.
test.describe.configure({ retries: 0 });

test("organizer saves a court assignment that a public visitor can see", async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(process.env.E2E_SCHEDULE !== "1", "Requires the seeded tournament API");

  const email = "playwright-organizer@example.org";
  const account = {
    localId: "playwright-organizer",
    email,
    displayName: "Playwright Organizer",
    emailVerified: true,
    providerUserInfo: [{ providerId: "password", email }],
  };

  // Substitute only Firebase's identity service. Tournament requests use FastAPI and PostgreSQL.
  await page.route("https://identitytoolkit.googleapis.com/v1/accounts:*", async (route) => {
    const method = new URL(route.request().url()).pathname;
    if (method.endsWith(":signInWithPassword")) {
      // Firebase reads these JWT claims when the app calls getIdTokenResult().
      const issuedAt = Math.floor(Date.now() / 1000);
      const expiresIn = 3600;
      const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
      const payload = Buffer.from(JSON.stringify({
        email,
        sub: account.localId,
        iat: issuedAt,
        auth_time: issuedAt,
        exp: issuedAt + expiresIn,
      })).toString("base64url");
      const unsignedToken = `${header}.${payload}`;
      // This signing key is shared with the CI-only fixture API.
      const signature = createHmac("sha256", "playwright-schedule-fixture-only-key")
        .update(unsignedToken)
        .digest("base64url");
      const idToken = `${unsignedToken}.${signature}`;
      await route.fulfill({
        json: { ...account, idToken, refreshToken: "fixture", expiresIn: String(expiresIn) },
      });
    } else if (method.endsWith(":lookup")) {
      await route.fulfill({ json: { users: [account] } });
    } else {
      await route.abort();
    }
  });

  const publicSchedulePath = "/t/playwright-scorekeeping/schedule";
  const beforePublish = await browser.newPage({ baseURL });
  try {
    await beforePublish.goto(publicSchedulePath);
    await expect(beforePublish.getByText("No schedule has been published yet.")).toBeVisible();
  } finally {
    await beforePublish.close();
  }

  await page.goto("/login");
  await page.getByLabel("Email Address").fill(email);
  await page.getByPlaceholder("Your password", { exact: true }).fill("playwright-password");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/tournaments$/);
  await expect(page.getByText("Playwright Tournament", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /^open$/i }).click();
  await page.locator('a[href$="/schedule"]:visible').click();

  const assign = page.getByRole("button", { name: "Auto-assign courts", exact: true });
  await expect(assign).toBeEnabled();
  page.once("dialog", (dialog) => dialog.accept());
  await assign.click();
  await expect(page.getByText("Unsaved time block changes")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Schedule saved", { exact: true })).toBeVisible();

  // A new visitor session starts without the cached empty timetable.
  const afterPublish = await browser.newPage({ baseURL });
  try {
    await afterPublish.goto(publicSchedulePath);
    await expect(afterPublish.getByText("Court 1", { exact: true })).toBeVisible();
    await expect(afterPublish.getByText("Playwright Individuals – Group 1", { exact: true })).toBeVisible();
  } finally {
    await afterPublish.close();
  }
});
