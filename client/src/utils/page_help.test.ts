import { describe, expect, it } from "vitest";
import { pageHelpForPath } from "./page_help";

describe("pageHelpForPath", () => {
  it("explains the organizer brackets page", () => {
    const help = pageHelpForPath("/tournaments/[id]/divisions");
    expect(help?.body).toMatch(/Players or Teams page/);
  });

  it("returns null for unknown routes", () => {
    expect(pageHelpForPath("/not-a-page")).toBeNull();
  });

  it("has no help for non-organizer pages", () => {
    for (const path of ["/", "/login", "/demo", "/scorekeeping", "/join", "/t/[slug]"]) {
      expect(pageHelpForPath(path)).toBeNull();
    }
  });
});
