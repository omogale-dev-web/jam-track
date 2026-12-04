export interface Standing {
  name: string;
  score: number;
  accuracy: number;
  correct: number;
  incorrect: number;
  seconds: number;
}

/** Ranks by score; equal scores share a rank. */
export function rank(rows: Standing[]) {
  const sorted = [...rows].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const best = sorted[0]?.score ?? 0;
  return sorted.map((row) => {
    const position = 1 + sorted.filter((o) => o.score > row.score).length;
    const behind = Math.round((best - row.score) * 100) / 100;
    const tied = sorted.filter((o) => o.score === row.score).length > 1;
    const relative =
      sorted.length === 1 ? "Only submission so far"
      : behind === 0 ? (tied ? "Joint highest" : "Highest score")
      : `${behind} marks behind the top`;
    return { ...row, position, relative };
  });
}
