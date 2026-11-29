import { describe, expect, it } from "vitest";
import { createStudyRounds, DESKTOP_PAIRS_PER_ROUND, MOBILE_PAIRS_PER_ROUND } from "./matching";

describe("createStudyRounds", () => {
  it.each([
    { pairsPerRound: DESKTOP_PAIRS_PER_ROUND, tileCounts: [16, 16, 6] },
    { pairsPerRound: MOBILE_PAIRS_PER_ROUND, tileCounts: [8, 8, 8, 8, 6] },
  ])("includes every pair once with a limit of $pairsPerRound pairs per group", ({ pairsPerRound, tileCounts }) => {
    const words = Array.from({ length: 19 }, (_, index) => ({
      id: String(index),
      english: `Term ${index}`,
      vietnamese: `Nghĩa ${index}`,
    }));

    const rounds = createStudyRounds(words, pairsPerRound);

    expect(rounds.map((round) => round.length)).toEqual(tileCounts);
    expect(rounds.flat().map((tile) => tile.id).sort()).toEqual(
      words.flatMap(({ id }) => [`${id}-en`, `${id}-vi`]).sort(),
    );
    for (const round of rounds) {
      for (const tile of round) {
        expect(round.some((other) => other.wordId === tile.wordId && other.language !== tile.language)).toBe(true);
      }
    }
  });

  it("puts indistinguishable labels in different groups", () => {
    const rounds = createStudyRounds([
      { id: "1", english: "brave", vietnamese: "Dũng cảm" },
      { id: "2", english: "courageous", vietnamese: " dũng  cảm " },
      { id: "3", english: "BRAVE", vietnamese: "Gan dạ" },
    ]);

    expect(rounds.some((round) => ["1", "2"].every((id) => round.some((tile) => tile.wordId === id)))).toBe(false);
    expect(rounds.some((round) => ["1", "3"].every((id) => round.some((tile) => tile.wordId === id)))).toBe(false);
    expect(rounds.flat()).toHaveLength(6);
  });

  it("returns no groups for an empty set", () => {
    expect(createStudyRounds([])).toEqual([]);
  });
});
