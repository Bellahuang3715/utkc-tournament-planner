import { describe, expect, it } from "vitest";
import { circledScoreDisplay, tournamentMkdtScoreInput } from "./score_notation";

describe("tournamentMkdtScoreInput", () => {
  it("keeps allowed MKDT/H/I/- characters and uppercases", () => {
    expect(tournamentMkdtScoreInput("mk")).toBe("MK");
    expect(tournamentMkdtScoreInput("M-K")).toBe("M-K");
  });

  it("accepts circled and hansoku glyphs", () => {
    expect(tournamentMkdtScoreInput("Ⓜ")).toBe("M");
    expect(tournamentMkdtScoreInput("▲")).toBe("H");
  });

  it("keeps each hansoku in the order entered", () => {
    expect(tournamentMkdtScoreInput("HH")).toBe("HH");
    expect(tournamentMkdtScoreInput("HMH")).toBe("HMH");
    expect(tournamentMkdtScoreInput("Ⓜ ▲ ▲")).toBe("MHH");
    expect(tournamentMkdtScoreInput("I")).toBe("I");
  });

  it("strips invalid characters and caps length", () => {
    expect(tournamentMkdtScoreInput("MXK")).toBe("MK");
    expect(tournamentMkdtScoreInput("MKDTMKDTMK")).toHaveLength(8);
  });
});

describe("circledScoreDisplay", () => {
  it("circles the first M/K/D/T/I and shows H as triangle", () => {
    expect(circledScoreDisplay("MH")).toBe("Ⓜ ▲");
    expect(circledScoreDisplay("K-")).toBe("Ⓚ —");
  });

  it("displays repeated hansoku as separate triangles", () => {
    expect(circledScoreDisplay("HH")).toBe("▲ ▲");
    expect(circledScoreDisplay("MHH")).toBe("Ⓜ ▲ ▲");
    expect(circledScoreDisplay("I")).toBe("Ⓘ");
  });

  it("skips leading hansoku when circling the first score", () => {
    expect(circledScoreDisplay("HMK")).toBe("▲ Ⓜ K");
    expect(circledScoreDisplay("HHK")).toBe("▲ ▲ Ⓚ");
    expect(circledScoreDisplay("MHK")).toBe("Ⓜ ▲ K");
  });
});
