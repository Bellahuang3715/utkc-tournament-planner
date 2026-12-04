import { describe, expect, it } from "vitest";
import {
  draftIsDirty,
  occupancyChanged,
  occupancySignature,
  scoreSignature,
} from "./score_autosave";

describe("occupancySignature", () => {
  it("treats placeholders and trailing blanks as empty", () => {
    expect(
      occupancySignature([
        { id: "A1" },
        { id: "—" },
        { id: "TBD" },
        { id: "" },
      ]),
    ).toBe("A1");
  });

  it("changes when a later slot is filled or cleared", () => {
    const before = occupancySignature([{ id: "A1" }, { id: "B2" }, { id: "" }]);
    const advanced = [{ id: "A1" }, { id: "B2" }, { id: "A1" }];
    expect(occupancyChanged(before, advanced)).toBe(true);
    expect(occupancyChanged(occupancySignature(advanced), [{ id: "A1" }, { id: "B2" }, { id: "" }])).toBe(
      true,
    );
  });

  it("ignores score edits", () => {
    const saved = occupancySignature([
      { id: "A1", score: "" },
      { id: "B2", score: "" },
    ]);
    expect(
      occupancyChanged(saved, [
        { id: "A1", score: "M" },
        { id: "B2", score: "K" },
      ]),
    ).toBe(false);
  });
});

describe("draftIsDirty", () => {
  const slots = [
    { id: "A1", score: "" },
    { id: "B2", score: "" },
  ];
  const savedOccupancy = occupancySignature(slots);
  const savedScores = scoreSignature(slots);

  it("is clean when nothing changed", () => {
    expect(draftIsDirty(slots, savedOccupancy, savedScores)).toBe(false);
  });

  it("is dirty when a score was typed after the last save", () => {
    expect(
      draftIsDirty(
        [
          { id: "A1", score: "M" },
          { id: "B2", score: "" },
        ],
        savedOccupancy,
        savedScores,
      ),
    ).toBe(true);
  });

  it("is clean again once that score was part of the save", () => {
    const next = [
      { id: "A1", score: "M" },
      { id: "B2", score: "" },
      { id: "A1", score: "" },
    ];
    expect(
      draftIsDirty(next, occupancySignature(next), scoreSignature(next)),
    ).toBe(false);
  });
});
