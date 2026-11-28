"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createStudyRounds, type StudyTile, type StudyWord } from "@/lib/study/matching";
import { cn } from "@/lib/utils";

function speakEnglish(text: string) {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.85;
  window.speechSynthesis.speak(utterance);
}

export function StudyGame({
  words,
  initialRounds,
  quizHref,
}: {
  words: StudyWord[];
  initialRounds: StudyTile[][];
  quizHref: { pathname: string; query: { retrySlug: string; retryName: string } };
}) {
  const [rounds, setRounds] = useState(initialRounds);
  const [roundIndex, setRoundIndex] = useState(0);
  const [selected, setSelected] = useState<StudyTile | null>(null);
  const [feedback, setFeedback] = useState<{ secondId: string; correct: boolean } | null>(null);
  const [matchedWordIds, setMatchedWordIds] = useState<string[]>([]);
  const timer = useRef<number | null>(null);
  const tiles = rounds[roundIndex];
  const roundComplete = tiles.every((tile) => matchedWordIds.includes(tile.wordId));
  const studyComplete = matchedWordIds.length === words.length;

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  function selectTile(tile: StudyTile) {
    if (timer.current !== null || matchedWordIds.includes(tile.wordId)) return;
    if (!selected || selected.id === tile.id) {
      setSelected(selected ? null : tile);
      return;
    }

    const correct = selected.wordId === tile.wordId && selected.language !== tile.language;
    setFeedback({ secondId: tile.id, correct });
    timer.current = window.setTimeout(() => {
      if (correct) setMatchedWordIds((ids) => [...ids, tile.wordId]);
      setSelected(null);
      setFeedback(null);
      timer.current = null;
    }, correct ? 550 : 750);
    if (correct) speakEnglish(selected.language === "en" ? selected.text : tile.text);
  }

  function restart() {
    setRounds(createStudyRounds(words));
    setRoundIndex(0);
    setMatchedWordIds([]);
  }

  return (
    <>
      <p className="mt-2 text-sm text-muted-foreground">Chọn một từ tiếng Anh và nghĩa tiếng Việt tương ứng.</p>
      <div className="mb-3 mt-5 flex items-center justify-between gap-2 text-sm font-medium">
        <span>Nhóm {roundIndex + 1}/{rounds.length}</span>
        <span role="status" aria-live="polite">{matchedWordIds.length}/{words.length} cặp đã ghép</span>
      </div>
      <progress
        aria-label="Tiến độ học bài"
        className="mb-4 h-2 w-full overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
        value={matchedWordIds.length}
        max={words.length}
      />
      {roundComplete ? (
        <div className="rounded-2xl border border-border bg-muted/40 px-4 py-10 text-center sm:py-16">
          <h2 className="font-display text-xl font-semibold">{studyComplete ? "Đã ghép hết bộ từ!" : "Đã ghép hết nhóm này!"}</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {studyComplete ? (
              <>
                <Button type="button" variant="outline" className="h-10" onClick={restart}>
                  <RotateCcw aria-hidden />
                  Học lại
                </Button>
                <Button asChild className="h-10">
                  <Link href={quizHref}>Dò bài</Link>
                </Button>
              </>
            ) : (
              <Button type="button" className="h-10" onClick={() => setRoundIndex(roundIndex + 1)}>
                Nhóm tiếp theo
                <ArrowRight aria-hidden />
              </Button>
            )}
          </div>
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
                  "relative flex min-h-24 min-w-0 cursor-pointer items-center justify-center rounded-2xl border border-border bg-background p-3 text-center shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:min-h-28",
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
