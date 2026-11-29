"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ComponentProps } from "react";
import { ArrowLeft, ArrowRight, RotateCw, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isStudentAudioEnabled, speakEnglish, subscribeToStudentAudio } from "@/lib/student-audio";
import { DESKTOP_PAIRS_PER_ROUND, MOBILE_PAIRS_PER_ROUND, type StudyWord } from "@/lib/study/matching";
import { decodeStudyProgress, encodeStudyProgress, initialStudyProgress, newMatchingPass, type FlashcardProgress, type StudyProgress } from "@/lib/study/progress";
import { StudyGame } from "./StudyGame";

type StudyActivitiesProps = Pick<ComponentProps<typeof StudyGame>, "words" | "quizHref"> & { slug: string; revision: string };

const subscribeToSavedProgress = () => () => {};

export function StudyActivities({ words, quizHref, slug, revision }: StudyActivitiesProps) {
  const storageKey = `dotuvung-study:${slug}`;
  const savedProgress = useSyncExternalStore(subscribeToSavedProgress, () => {
    try {
      return window.localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }, () => undefined);
  const hydrated = savedProgress !== undefined;
  const [editedProgress, setProgress] = useState<StudyProgress | null>(null);
  const progress = useMemo(
    () => editedProgress ?? decodeStudyProgress(savedProgress ?? null, revision, words),
    [editedProgress, savedProgress, revision, words],
  );
  const { activity, matching, flashcard } = progress;
  const showFlashcards = activity === "flashcards";

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function updateProgress(next: StudyProgress) {
    setProgress(next);
    try {
      if (next === initialStudyProgress) window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey, encodeStudyProgress(next, revision));
    } catch {
      // Continue in memory when storage is disabled or full.
    }
  }

  function changeActivity(nextActivity: typeof activity) {
    if (nextActivity === activity) return;
    window.speechSynthesis?.cancel();
    let nextMatching = matching;
    if (nextActivity === "matching" && !nextMatching) {
      const isWide = window.matchMedia("(min-width: 40rem)").matches;
      nextMatching = newMatchingPass(words, isWide ? DESKTOP_PAIRS_PER_ROUND : MOBILE_PAIRS_PER_ROUND);
    }
    updateProgress({ ...progress, activity: nextActivity, matching: nextMatching });
  }

  return (
    <>
      <div role="group" aria-label="Chế độ học bài" className="my-5 flex flex-wrap gap-2">
        <Button type="button" disabled={!hydrated} className="min-h-11 px-4" variant={showFlashcards ? "default" : "outline"} aria-pressed={showFlashcards} onClick={() => changeActivity("flashcards")}>
          Flashcard
        </Button>
        <Button type="button" disabled={!hydrated} className="min-h-11 px-4" variant={showFlashcards ? "outline" : "default"} aria-pressed={!showFlashcards} onClick={() => changeActivity("matching")}>
          Ghép từ
        </Button>
      </div>
      <div hidden={!showFlashcards}>
        <Flashcards words={words} progress={flashcard} ready={hydrated} onProgressChange={(next) => updateProgress({ ...progress, flashcard: next })} />
      </div>
      {matching && (
        <div hidden={showFlashcards}>
          <StudyGame words={words} quizHref={quizHref} progress={matching} onProgressChange={(next) => updateProgress({ ...progress, matching: next })} />
        </div>
      )}
      {(matching || flashcard.index > 0 || !flashcard.showEnglish) && (
        <div className="mt-5 flex justify-end">
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => {
            window.speechSynthesis?.cancel();
            updateProgress(initialStudyProgress);
          }}>
            <RotateCw aria-hidden />
            Học lại từ đầu
          </Button>
        </div>
      )}
    </>
  );
}

function Flashcards({ words, progress, ready, onProgressChange }: {
  words: StudyWord[];
  progress: FlashcardProgress;
  ready: boolean;
  onProgressChange: (next: FlashcardProgress) => void;
}) {
  const { index, showEnglish } = progress;
  const audioEnabled = useSyncExternalStore(subscribeToStudentAudio, isStudentAudioEnabled, () => true);
  const word = words[index];

  function moveCard(offset: number) {
    window.speechSynthesis?.cancel();
    onProgressChange({ index: index + offset, showEnglish: true });
  }

  return (
    <div className="mx-auto max-w-xl">
      <p className="mb-3 text-center text-sm text-muted-foreground" aria-live="polite">
        Thẻ {index + 1}/{words.length}
      </p>
      <div className="relative">
        <button
          type="button"
          disabled={!ready}
          onClick={() => onProgressChange({ index, showEnglish: !showEnglish })}
          className="flex min-h-56 w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-muted/40 px-5 pb-5 pt-14 text-center shadow-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-64"
        >
          <span className="text-sm font-medium text-muted-foreground">{showEnglish ? "Tiếng Anh" : "Tiếng Việt"}</span>
          <span lang={showEnglish ? "en" : "vi"} className="max-w-full whitespace-pre-line font-display text-2xl font-semibold [overflow-wrap:anywhere] sm:text-4xl">
            {showEnglish ? word.english : word.vietnamese}
          </span>
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <RotateCw size={14} aria-hidden />
            {showEnglish ? "Lật xem nghĩa" : "Lật lại tiếng Anh"}
          </span>
        </button>
        {showEnglish && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="absolute right-3 top-3 size-11 rounded-xl"
            aria-label="Nghe phát âm tiếng Anh"
            title={audioEnabled ? "Nghe phát âm tiếng Anh" : "Bật âm thanh để nghe phát âm"}
            disabled={!ready || !audioEnabled}
            onClick={() => speakEnglish(word.english)}
          >
            <Volume2 aria-hidden />
          </Button>
        )}
      </div>
      {words.length > 1 && (
        <div className="mt-4 flex justify-between gap-2">
          <Button type="button" variant="outline" className="min-h-11" disabled={!ready || index === 0} onClick={() => moveCard(-1)}>
            <ArrowLeft aria-hidden />
            Thẻ trước
          </Button>
          <Button type="button" variant="outline" className="min-h-11" disabled={!ready || index === words.length - 1} onClick={() => moveCard(1)}>
            Thẻ sau
            <ArrowRight aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
