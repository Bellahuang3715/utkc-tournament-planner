import { describe, expect, it } from "vitest";
import {
  completedGroupCount,
  groupsCompletedLabel,
  matchesCompletedLabel,
} from "./score_progress";

describe("groupsCompletedLabel", () => {
  it("uses a fraction of completed groups", () => {
    expect(groupsCompletedLabel(1, 8)).toBe("1/8 groups completed");
    expect(groupsCompletedLabel(1, 1)).toBe("1/1 group completed");
  });

  it("handles empty divisions", () => {
    expect(groupsCompletedLabel(0, 0)).toBe("No groups yet");
  });
});

describe("matchesCompletedLabel", () => {
  it("uses a fraction of completed matches", () => {
    expect(matchesCompletedLabel(1, 4)).toBe("1/4 matches completed");
    expect(matchesCompletedLabel(1, 1)).toBe("1/1 match completed");
  });
});

describe("completedGroupCount", () => {
  it("counts completed groups when the list is present", () => {
    expect(
      completedGroupCount([
        { status: "completed" },
        { status: "in_progress" },
        { status: "completed" },
      ]),
    ).toBe(2);
  });

  it("falls back when groups are omitted", () => {
    expect(completedGroupCount(undefined, 3)).toBe(3);
  });
});
