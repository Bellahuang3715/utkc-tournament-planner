/** Circled M/K/D/T/I for score display. */
const CIRCLED = { M: "Ⓜ", K: "Ⓚ", D: "Ⓓ", T: "Ⓣ", I: "Ⓘ" } as const;

const RAW: Record<string, string> = {
  ...Object.fromEntries(Object.entries(CIRCLED).map(([k, v]) => [v, k])),
  "▲": "H",
  "—": "-",
  "–": "-",
};

const ALLOWED = new Set(["M", "K", "D", "T", "H", "I", "-"]);

function normalizeChar(ch: string): string {
  if (RAW[ch]) return RAW[ch];
  if (ch === "-") return "-";
  return ch.toUpperCase();
}

/** Circle the first M/K/D/T/I and show each H as ▲. */
export function circledScoreDisplay(score: string) {
  const marks = Array.from(score || "");
  const firstScoreIndex = marks.findIndex((ch) => ch in CIRCLED);
  return marks
    .map((ch, i) => {
      if (ch === "H") return "▲";
      if (ch === "-") return "—";
      if (i === firstScoreIndex) return CIRCLED[ch as keyof typeof CIRCLED];
      return ch;
    })
    .join(" ");
}

const MAX_SCORE_CHARS = 8;

/** Allow M/K/D/T/H/I/`-` (circled + ▲ accepted) — `scoreInputTransform`. */
export function tournamentMkdtScoreInput(input = "") {
  const noSpaces = String(input).replace(/\s+/g, "");
  let first = "";
  if (noSpaces) {
    const c0 = normalizeChar(noSpaces[0]);
    first = ALLOWED.has(c0) ? c0 : "";
  }
  const rest = Array.from(noSpaces.slice(1))
    .map(normalizeChar)
    .filter((ch) => ALLOWED.has(ch))
    .join("");
  return (first + rest).slice(0, MAX_SCORE_CHARS);
}
