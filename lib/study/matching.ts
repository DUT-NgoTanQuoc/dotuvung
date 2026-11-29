import { shuffle } from "@/lib/shuffle";

export const MOBILE_PAIRS_PER_ROUND = 4;
export const DESKTOP_PAIRS_PER_ROUND = 8;
export type StudyRoundSize = typeof MOBILE_PAIRS_PER_ROUND | typeof DESKTOP_PAIRS_PER_ROUND;

export type StudyWord = {
  id: string;
  english: string;
  vietnamese: string;
};

export type StudyTile = {
  id: string;
  wordId: string;
  language: "en" | "vi";
  text: string;
};

export function studyTilesForWord(word: StudyWord): [StudyTile, StudyTile] {
  return [
    { id: `${word.id}-en`, wordId: word.id, language: "en", text: word.english },
    { id: `${word.id}-vi`, wordId: word.id, language: "vi", text: word.vietnamese },
  ];
}

function labelKey(label: string) {
  return label.trim().replace(/\s+/g, " ").normalize("NFC").toLowerCase();
}

export function createStudyRounds(
  words: readonly StudyWord[],
  pairsPerRound: StudyRoundSize = DESKTOP_PAIRS_PER_ROUND,
): StudyTile[][] {
  const rounds: StudyTile[][] = [];
  const englishLabels = new Set<string>();
  const vietnameseLabels = new Set<string>();
  let tiles: StudyTile[] = [];

  for (const word of shuffle(words)) {
    const english = labelKey(word.english);
    const vietnamese = labelKey(word.vietnamese);
    // Identical labels would make it impossible to tell which tile belongs to which pair.
    if (tiles.length === pairsPerRound * 2 || englishLabels.has(english) || vietnameseLabels.has(vietnamese)) {
      rounds.push(shuffle(tiles));
      tiles = [];
      englishLabels.clear();
      vietnameseLabels.clear();
    }
    englishLabels.add(english);
    vietnameseLabels.add(vietnamese);
    tiles.push(...studyTilesForWord(word));
  }

  if (tiles.length > 0) rounds.push(shuffle(tiles));
  return rounds;
}
