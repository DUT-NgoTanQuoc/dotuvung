"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playAnswerSound, speakEnglish } from "@/lib/student-audio";
import { createStudyRounds, type StudyRoundSize, type StudyTile, type StudyWord } from "@/lib/study/matching";
import { cn } from "@/lib/utils";

export function StudyGame({
  words,
  pairsPerRound,
  quizHref,
}: {
  words: StudyWord[];
  pairsPerRound: StudyRoundSize;
  quizHref: { pathname: string; query: { retrySlug: string; retryName: string } };
}) {
  const [rounds, setRounds] = useState(() => createStudyRounds(words, pairsPerRound));
  const [roundIndex, setRoundIndex] = useState(0);
  const [selected, setSelected] = useState<StudyTile | null>(null);
  const [feedback, setFeedback] = useState<{ secondId: string; correct: boolean } | null>(null);
  const [matchedWordIds, setMatchedWordIds] = useState<string[]>([]);
  const [missedWordIds, setMissedWordIds] = useState<ReadonlySet<string>>(() => new Set());
  const [isReview, setIsReview] = useState(false);
  const timer = useRef<number | null>(null);
  const tiles = rounds[roundIndex];
  const roundComplete = tiles.every((tile) => matchedWordIds.includes(tile.wordId));
  const passSize = rounds.reduce((count, round) => count + round.length / 2, 0);
  const passComplete = matchedWordIds.length === passSize;
  const needsReview = missedWordIds.size > 0;

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    window.speechSynthesis?.cancel();
  }, []);

  function selectTile(tile: StudyTile) {
    if (timer.current !== null || matchedWordIds.includes(tile.wordId)) return;
    if (!selected || selected.id === tile.id) {
      setSelected(selected ? null : tile);
      return;
    }

    const correct = selected.wordId === tile.wordId && selected.language !== tile.language;
    setFeedback({ secondId: tile.id, correct });
    if (!correct) {
      setMissedWordIds((ids) => new Set([...ids, selected.wordId, tile.wordId]));
    }
    timer.current = window.setTimeout(() => {
      if (correct) setMatchedWordIds((ids) => [...ids, tile.wordId]);
      setSelected(null);
      setFeedback(null);
      timer.current = null;
    }, correct ? 550 : 750);
    playAnswerSound(correct);
    if (correct) speakEnglish(selected.language === "en" ? selected.text : tile.text);
  }

  function startPass(passWords: StudyWord[], review: boolean) {
    setRounds(createStudyRounds(passWords, pairsPerRound));
    setRoundIndex(0);
    setMatchedWordIds([]);
    setMissedWordIds(new Set());
    setIsReview(review);
  }

  return (
    <>
      <p className="mt-2 text-sm text-muted-foreground">Chọn một từ tiếng Anh và nghĩa tiếng Việt tương ứng.</p>
      <div className="mb-3 mt-5 flex items-center justify-between gap-2 text-sm font-medium">
        <span>{isReview ? "Ôn lại" : "Nhóm"} {roundIndex + 1}/{rounds.length}</span>
        <span role="status" aria-live="polite">{matchedWordIds.length}/{passSize} cặp đã ghép</span>
      </div>
      <progress
        aria-label="Tiến độ học bài"
        className="mb-4 h-2 w-full overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
        value={matchedWordIds.length}
        max={passSize}
      />
      {roundComplete ? (
        <div className="rounded-2xl border border-border bg-muted/40 px-4 py-10 text-center sm:py-16">
          {passComplete ? (
            <>
              <h2 className="font-display text-xl font-semibold">
                {needsReview ? "Cùng ôn lại từ hay nhầm!" : "Đã ghép hết bộ từ!"}
              </h2>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {needsReview ? (
                  <Button
                    type="button"
                    className="h-10"
                    onClick={() => startPass(words.filter((word) => missedWordIds.has(word.id)), true)}
                  >
                    Ôn lại {missedWordIds.size} từ
                    <ArrowRight aria-hidden />
                  </Button>
                ) : (
                  <Button type="button" variant="outline" className="h-10" onClick={() => startPass(words, false)}>
                    <RotateCcw aria-hidden />
                    Học lại
                  </Button>
                )}
                <Button asChild variant={needsReview ? "outline" : "default"} className="h-10">
                  <Link href={quizHref}>Dò bài</Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-semibold">Đã ghép hết nhóm này!</h2>
              <Button type="button" className="mt-4 h-10" onClick={() => setRoundIndex(roundIndex + 1)}>
                Nhóm tiếp theo
                <ArrowRight aria-hidden />
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {tiles.map((tile) => {
            const matched = matchedWordIds.includes(tile.wordId);
            const isSelected = selected?.id === tile.id;
            const isEvaluated = feedback && (isSelected || feedback.secondId === tile.id);
            return (
              <button
                key={tile.id}
                type="button"
                lang={tile.language}
                aria-pressed={isSelected || feedback?.secondId === tile.id}
                aria-disabled={!!feedback || matched}
                disabled={matched}
                onClick={() => selectTile(tile)}
                className={cn(
                  "relative flex min-h-16 min-w-0 cursor-pointer items-center justify-center rounded-2xl border border-border bg-background px-3 py-2 text-center shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:min-h-28 sm:p-3",
                  !isSelected && !isEvaluated && "hover:border-ring/60 hover:bg-muted",
                  isSelected && !isEvaluated && "border-ring bg-primary/25 ring-2 ring-ring",
                  isEvaluated && feedback.correct && "border-emerald-500 bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
                  isEvaluated && !feedback.correct && "border-red-500 bg-red-100 text-red-950 dark:bg-red-950 dark:text-red-100",
                  matched && "invisible",
                )}
              >
                <span className={cn("w-full whitespace-pre-line break-words leading-snug", tile.language === "en" ? "font-semibold" : "text-sm")}>
                  {tile.text}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <p role="status" aria-live="polite" className="mt-3 min-h-5 text-center text-sm font-medium">
        {feedback && (feedback.correct ? "Chính xác!" : "Chưa đúng, thử lại nhé.")}
      </p>
    </>
  );
}
