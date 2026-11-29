"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, Loader2, TimerIcon, XCircle } from "lucide-react";
import { submitAnswer, type LastAnswerFeedback } from "@/app/actions/quiz";
import type { CurrentQuestion } from "@/lib/quiz/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { StudentAudioToggle } from "@/components/StudentAudioToggle";
import { playAnswerSound, prepareAnswerAudio } from "@/lib/student-audio";
import { cn } from "@/lib/utils";

const CONFETTI_COLORS = ["#B0C5F6", "#F6EEBF", "#A7C7E7", "#94A3B8"];

function MiniConfetti() {
  const pieces = Array.from({ length: 14 }, (_, i) => ({
    key: i,
    left: (i * 37) % 100,
    delay: (i % 5) * 0.05,
    duration: 0.9 + (i % 4) * 0.15,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    size: 5 + (i % 3) * 2,
  }));

  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-40 overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.key}
          className="confetti-piece absolute top-0 rounded-full"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

function formatClock(ms: number) {
  const totalSeconds = Math.ceil(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function QuizRunner({ initialQuestion }: { initialQuestion: CurrentQuestion }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [question, setQuestion] = useState(initialQuestion);
  const [value, setValue] = useState("");
  const [remaining, setRemaining] = useState(initialQuestion.remainingMs);
  const [totalMs, setTotalMs] = useState(initialQuestion.remainingMs);
  const [feedback, setFeedback] = useState<LastAnswerFeedback | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [isPending, startTransition] = useTransition();

  const lockRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = (answer: string, timedOut = false) => {
    if (lockRef.current) return;
    lockRef.current = true;
    const orderIndex = question.orderIndex;
    prepareAnswerAudio();
    startTransition(async () => {
      const result = await submitAnswer({ orderIndex, answer, timedOut });
      const receivedAt = performance.now();
      if (result.status === "error") {
        router.replace("/?e=no-attempt");
        return;
      }
      if (result.status === "closed") {
        router.refresh();
        return;
      }

      setFeedback(result.feedback);
      if (result.feedback) playAnswerSound(result.feedback.wasCorrect);
      setReviewing(true);
      const delay = result.feedback ? result.feedback.displayMs : 0;

      feedbackTimer.current = setTimeout(() => {
        feedbackTimer.current = null;
        if (result.status === "finished") {
          router.replace(`/result/${result.attemptId}`);
          return;
        }
        setFeedback(null);
        setReviewing(false);
        setValue("");
        setTotalMs(result.question.remainingMs);
        const nextRemaining = Math.max(0, result.question.remainingMs - (performance.now() - receivedAt));
        setQuestion({ ...result.question, remainingMs: nextRemaining });
        setRemaining(nextRemaining);
        lockRef.current = false;
      }, delay);
    });
  };

  useEffect(() => () => {
    if (feedbackTimer.current !== null) clearTimeout(feedbackTimer.current);
  }, []);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, [question.orderIndex]);

  useEffect(() => {
    lockRef.current = false;
    const deadline = performance.now() + question.remainingMs;
    const id = setInterval(() => {
      const left = deadline - performance.now();
      setRemaining(Math.max(0, left));
      if (left <= 0) {
        clearInterval(id);
        send("", true);
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.orderIndex]);

  const progressPct = ((question.questionNumber - 1) / question.total) * 100;
  const timePct = Math.max(0, Math.min(100, (remaining / Math.max(1, totalMs)) * 100));
  const secondsLeft = Math.ceil(remaining / 1000);
  const urgent = secondsLeft <= 5;

  const showCorrectPop = feedback?.wasCorrect;
  const showWrongShake = feedback && !feedback.wasCorrect;
  const animateUrgent = urgent && !reduceMotion && remaining > 0 && !reviewing;

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="sticky top-0 z-20 space-y-2 rounded-2xl border border-white/70 bg-white p-2.5 shadow-sm sm:static sm:p-3">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm font-semibold text-[#334155]">
          <span>Câu {question.questionNumber}/{question.total}</span>
          <motion.span
            role="timer"
            aria-label="Thời gian còn lại"
            animate={animateUrgent ? { scale: [1, 1.06, 1] } : { scale: 1 }}
            transition={{ duration: 0.5, repeat: animateUrgent ? Infinity : 0 }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm tabular-nums",
              urgent ? "bg-[#F6EEBF]" : "bg-[#EAF1FF]",
            )}
          >
            <TimerIcon className="size-3.5" aria-hidden />
            {formatClock(remaining)}
          </motion.span>
          <StudentAudioToggle />
        </div>
        <Progress aria-label="Tiến độ bài dò" value={progressPct} className="h-2 bg-[#E2E8F0] [&>div]:bg-[#B0C5F6]" />
        <Progress aria-label="Thời gian của câu" value={timePct} className={cn(
          "h-1 bg-[#E2E8F0] motion-safe:[&>div]:transition-transform motion-safe:[&>div]:duration-100",
          urgent ? "[&>div]:bg-[#A86B16]" : "[&>div]:bg-[#5476B7]",
        )} />
      </div>

      <div
        className={cn("relative", showWrongShake && !reduceMotion && "shake-card")}
      >
        {showCorrectPop && !reduceMotion && <MiniConfetti />}

        <Card className="rounded-[24px] border border-white/70 bg-white shadow-[0_16px_40px_-12px_rgba(176,197,246,0.45)]">
          <CardContent className="sm:pt-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(value);
              }}
              className="space-y-3 sm:space-y-4"
            >
              <p lang={question.direction === "en_vi" ? "en" : "vi"} className="whitespace-pre-line text-center font-display text-2xl leading-tight font-bold text-[#334155] [overflow-wrap:anywhere] sm:text-4xl">
                {question.prompt}
              </p>
              <Input
                ref={inputRef}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-label={question.direction === "en_vi" ? "Nghĩa tiếng Việt" : "Từ tiếng Anh"}
                placeholder={
                  question.direction === "en_vi" ? "Nhập nghĩa tiếng Việt..." : "Nhập từ tiếng Anh..."
                }
                enterKeyHint="next"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                onCopy={(e) => e.preventDefault()}
                onCut={(e) => e.preventDefault()}
                onPaste={(e) => e.preventDefault()}
                onDrop={(e) => e.preventDefault()}
                onContextMenu={(e) => e.preventDefault()}
                readOnly={isPending || reviewing}
                className={cn(
                  "h-12 scroll-mt-24 rounded-2xl border-transparent bg-[#F8FAFF] text-center text-lg font-semibold text-[#334155] transition-all duration-200 ease-in-out focus-visible:border-[#B0C5F6] focus-visible:shadow-[0_0_20px_rgba(176,197,246,0.4)] focus-visible:ring-0 sm:h-14 md:text-2xl",
                  feedback && !feedback.wasCorrect && "border-red-300 bg-red-50"
                )}
              />
              <Button
                type="submit"
                aria-label="Gửi đáp án"
                aria-busy={isPending || reviewing}
                className="h-12 w-full gap-2 rounded-2xl bg-[#B0C5F6] text-[#334155] transition-all duration-200 ease-in-out hover:bg-[#A7BCEF] active:scale-[0.98]"
                size="lg"
                disabled={isPending || reviewing}
                onMouseDown={(event) => {
                  if (document.activeElement === inputRef.current) event.preventDefault();
                }}
              >
                {isPending || reviewing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : (
                  <>
                    Gửi đáp án
                    <ArrowRight className="size-4" aria-hidden />
                  </>
                )}
              </Button>
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    role="status"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium",
                      feedback.wasCorrect ? "bg-[#EAF1FF] text-[#334155]" : "bg-red-50 text-red-600"
                    )}
                  >
                    {feedback.wasCorrect ? (
                      <CheckCircle2 className="check-pop h-4 w-4 shrink-0 text-[#6E8CDB]" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span className="[overflow-wrap:anywhere]">
                      {feedback.wasCorrect
                        ? "Chính xác!"
                        : feedback.correctAnswer
                          ? feedback.wasTimeout
                            ? `Hết thời gian! Đáp án đúng: ${feedback.correctAnswer}`
                            : `Sai rồi! Đáp án đúng: ${feedback.correctAnswer}`
                          : feedback.wasTimeout
                            ? "Hết thời gian!"
                            : "Sai rồi!"}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
