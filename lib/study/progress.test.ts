import { describe, expect, it } from "vitest";
import { MOBILE_PAIRS_PER_ROUND } from "./matching";
import { decodeStudyProgress, encodeStudyProgress, initialStudyProgress, newMatchingPass, type StudyProgress } from "./progress";

const words = Array.from({ length: 9 }, (_, index) => ({
  id: String(index),
  english: `Word ${index}`,
  vietnamese: `Nghĩa ${index}`,
}));
const revision = "current-revision";

describe("study progress", () => {
  it("restores the exact card side, group, pair order and correct or missed pairs", () => {
    const matching = newMatchingPass(words, MOBILE_PAIRS_PER_ROUND);
    const completed = matching.rounds[0].filter(({ language }) => language === "en").map(({ wordId }) => wordId);
    const currentWord = matching.rounds[1][0].wordId;
    const progress: StudyProgress = {
      activity: "matching",
      flashcard: { index: 3, showEnglish: false },
      matching: {
        ...matching,
        roundIndex: 1,
        matchedWordIds: [...completed, currentWord],
        missedWordIds: [currentWord],
      },
    };
    const encoded = encodeStudyProgress(progress, revision);
    expect(encoded).not.toContain(words[0].english);
    expect(decodeStudyProgress(encoded, revision, words)).toEqual(progress);
  });

  it("restores a completed review of a subset of words", () => {
    const matching = newMatchingPass(words.slice(0, 2), MOBILE_PAIRS_PER_ROUND, true);
    const progress: StudyProgress = {
      ...initialStudyProgress,
      activity: "matching",
      matching: { ...matching, matchedWordIds: ["0", "1"], missedWordIds: ["1"] },
    };
    expect(decodeStudyProgress(encodeStudyProgress(progress, revision), revision, words)).toEqual(progress);
  });

  it("starts fresh after a vocabulary revision, unknown version or unreadable storage", () => {
    const saved = encodeStudyProgress({ ...initialStudyProgress, flashcard: { index: 3, showEnglish: true } }, revision);
    expect(decodeStudyProgress(saved, "new-revision", words)).toEqual(initialStudyProgress);
    expect(decodeStudyProgress(saved.replace('"version":1', '"version":2'), revision, words)).toEqual(initialStudyProgress);
    expect(decodeStudyProgress("{broken", revision, words)).toEqual(initialStudyProgress);
  });

  it("recovers Flashcard independently when a saved matching group is invalid", () => {
    const flashcard = { index: 2, showEnglish: false };
    const saved = JSON.parse(encodeStudyProgress({
      activity: "matching",
      flashcard,
      matching: newMatchingPass(words, MOBILE_PAIRS_PER_ROUND),
    }, revision));
    saved.matching.rounds[0][1] = saved.matching.rounds[0][0];
    expect(decodeStudyProgress(JSON.stringify(saved), revision, words)).toEqual({ ...initialStudyProgress, flashcard });
  });

  it("does not skip unfinished groups or show a card outside the set", () => {
    const progress: StudyProgress = {
      activity: "matching",
      flashcard: { index: 10, showEnglish: false },
      matching: { ...newMatchingPass(words, MOBILE_PAIRS_PER_ROUND), roundIndex: 1 },
    };
    expect(decodeStudyProgress(encodeStudyProgress(progress, revision), revision, words)).toEqual(initialStudyProgress);
  });
});
