import * as z from "zod/mini";
import {
  createStudyRounds,
  DESKTOP_PAIRS_PER_ROUND,
  MOBILE_PAIRS_PER_ROUND,
  studyTilesForWord,
  type StudyRoundSize,
  type StudyTile,
  type StudyWord,
} from "./matching";

const VERSION = 1;
const nonnegativeInt = z.int().check(z.nonnegative());
const flashcardSchema = z.object({ index: nonnegativeInt, showEnglish: z.boolean() });
const matchingSchema = z.object({
  pairsPerRound: z.union([z.literal(MOBILE_PAIRS_PER_ROUND), z.literal(DESKTOP_PAIRS_PER_ROUND)]),
  rounds: z.array(z.array(z.string()).check(z.minLength(2))).check(z.minLength(1)),
  roundIndex: nonnegativeInt,
  matchedWordIds: z.array(z.string()),
  missedWordIds: z.array(z.string()),
  isReview: z.boolean(),
});
const savedSchema = z.object({
  version: z.literal(VERSION),
  revision: z.string(),
  activity: z.enum(["flashcards", "matching"]),
  flashcard: z.unknown(),
  matching: z.unknown(),
});

export type FlashcardProgress = z.infer<typeof flashcardSchema>;
export type MatchingProgress = Omit<z.infer<typeof matchingSchema>, "rounds"> & { rounds: StudyTile[][] };
export type StudyProgress = {
  activity: "flashcards" | "matching";
  flashcard: FlashcardProgress;
  matching: MatchingProgress | null;
};

export const initialStudyProgress: StudyProgress = {
  activity: "flashcards",
  flashcard: { index: 0, showEnglish: true },
  matching: null,
};

export function newMatchingPass(words: StudyWord[], pairsPerRound: StudyRoundSize, isReview = false): MatchingProgress {
  return {
    pairsPerRound,
    rounds: createStudyRounds(words, pairsPerRound),
    roundIndex: 0,
    matchedWordIds: [],
    missedWordIds: [],
    isReview,
  };
}

function restoreMatching(value: unknown, words: StudyWord[]): MatchingProgress | null {
  const parsed = matchingSchema.safeParse(value);
  if (!parsed.success) return null;
  const saved = parsed.data;
  if (saved.roundIndex >= saved.rounds.length) return null;

  const tileById = new Map(words.flatMap(studyTilesForWord).map((tile) => [tile.id, tile]));
  const roundByWord = new Map<string, number>();
  const rounds: StudyTile[][] = [];

  for (const [roundIndex, ids] of saved.rounds.entries()) {
    const roundIds = new Set(ids);
    if (roundIds.size !== ids.length || ids.length > saved.pairsPerRound * 2) return null;
    const round: StudyTile[] = [];
    for (const id of ids) {
      const tile = tileById.get(id);
      if (!tile) return null;
      const partner = `${tile.wordId}-${tile.language === "en" ? "vi" : "en"}`;
      const previousRound = roundByWord.get(tile.wordId);
      if (!roundIds.has(partner) || (previousRound !== undefined && previousRound !== roundIndex)) return null;
      roundByWord.set(tile.wordId, roundIndex);
      round.push(tile);
    }
    rounds.push(round);
  }

  if (!saved.isReview && roundByWord.size !== words.length) return null;
  const matched = new Set(saved.matchedWordIds);
  const missed = new Set(saved.missedWordIds);
  if (matched.size !== saved.matchedWordIds.length || missed.size !== saved.missedWordIds.length) return null;
  for (const id of [...matched, ...missed]) {
    const round = roundByWord.get(id);
    if (round === undefined || round > saved.roundIndex) return null;
  }
  for (const [id, round] of roundByWord) {
    if (round < saved.roundIndex && !matched.has(id)) return null;
  }

  return { ...saved, rounds };
}

export function encodeStudyProgress(progress: StudyProgress, revision: string) {
  const { matching } = progress;
  return JSON.stringify({
    ...progress,
    version: VERSION,
    revision,
    matching: matching && { ...matching, rounds: matching.rounds.map((round) => round.map((tile) => tile.id)) },
  });
}

export function decodeStudyProgress(raw: string | null, revision: string, words: StudyWord[]): StudyProgress {
  if (!raw) return initialStudyProgress;
  try {
    const result = savedSchema.safeParse(JSON.parse(raw));
    if (!result.success || result.data.revision !== revision) return initialStudyProgress;

    const card = flashcardSchema.safeParse(result.data.flashcard);
    const matching = restoreMatching(result.data.matching, words);
    return {
      activity: matching ? result.data.activity : "flashcards",
      flashcard: card.success && card.data.index < words.length ? card.data : initialStudyProgress.flashcard,
      matching,
    };
  } catch {
    return initialStudyProgress;
  }
}
