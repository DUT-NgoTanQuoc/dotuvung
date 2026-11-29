import { notFound } from "next/navigation";
import { getAdminActor } from "@/lib/admin-access";
import { prisma } from "@/lib/prisma";
import { readAttemptAuth } from "@/lib/quiz/session";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Trophy, XCircle, Clock, Home, BookX, RotateCcw, Check, X, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { BackgroundEffects } from "@/app/BackgroundEffects";

export const dynamic = "force-dynamic";

const CONFETTI_COLORS = ["#B0C5F6", "#F6EEBF", "#A7C7E7", "#94A3B8"];
const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => ({
  left: Math.random() * 100,
  delay: Math.random() * 0.6,
  duration: 1.6 + Math.random() * 1.2,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  size: 6 + Math.random() * 5,
  rounded: i % 2 === 0,
  key: i,
}));

function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden">
      {CONFETTI_PIECES.map((p) => (
        <span
          key={p.key}
          className={cn("confetti-piece absolute top-0", p.rounded ? "rounded-full" : "rounded-[2px]")}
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

export default async function ResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [attemptAuth, admin] = await Promise.all([readAttemptAuth(), getAdminActor()]);
  const ownerToken = attemptAuth?.id === id ? attemptAuth.token : null;
  const where = admin ? { id } : ownerToken ? { id, sessionToken: ownerToken, finishedAt: { not: null } } : null;
  if (!where) notFound();

  const attempt = await prisma.attempt.findUnique({
    where,
    include: {
      set: true,
      answers: {
        include: { vocabulary: true },
        orderBy: { orderIndex: "asc" },
      },
    },
  });

  if (!attempt) notFound();

  const minutes = attempt.duration ? Math.floor(attempt.duration / 60) : 0;
  const seconds = attempt.duration ? attempt.duration % 60 : 0;
  const wrongCount = attempt.total - attempt.score;
  const percent = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const canRetry = attempt.finishedAt !== null && !attempt.isPass && ownerToken === attempt.sessionToken;
  const retryHref = { pathname: "/", query: { retrySlug: attempt.set.slug, retry: "1" } };

  const tierMessage =
    percent >= 90 ? "Xuất sắc!" : percent >= 70 ? "Rất tốt!" : percent >= 50 ? "Cố gắng thêm nhé!" : null;

  return (
    <div className="relative flex min-h-screen flex-col items-center overflow-hidden px-4 py-12">
      <BackgroundEffects />
      <div className="relative w-full max-w-md space-y-6 animate-in fade-in zoom-in-95 duration-500 sm:max-w-xl">
        {attempt.isPass && <Confetti />}
        <Card className="relative overflow-hidden rounded-[32px] border border-white/70 bg-white shadow-[0_20px_50px_-15px_rgba(176,197,246,0.5)]">
          <CardContent className="space-y-4 pt-6 text-center">
            <div
              className={cn(
                "pass-glow-ring mx-auto flex items-center justify-center rounded-full",
                attempt.isPass
                  ? "pass-badge-pop h-20 w-20 bg-[#B0C5F6] text-[#334155] shadow-xl shadow-[#B0C5F6]/40"
                  : "h-16 w-16 bg-red-50 text-red-500"
              )}
            >
              {attempt.isPass ? (
                <Trophy className="h-10 w-10" />
              ) : (
                <XCircle className="h-9 w-9 animate-in zoom-in duration-500" />
              )}
            </div>

            <h1 className="font-display text-2xl font-bold text-[#334155]">🎉 Hoàn thành!</h1>
            <p className="text-sm text-[#64748B] [overflow-wrap:anywhere]">
              {attempt.studentName} · {attempt.set.title}
            </p>

            <Badge
              className={cn(
                "px-4 py-1 text-sm font-bold tracking-wide",
                attempt.isPass
                  ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
                  : "bg-red-100 text-red-600 hover:bg-red-100"
              )}
            >
              {attempt.isPass ? "✅ ĐẠT" : "❌ CHƯA ĐẠT"}
            </Badge>

            {tierMessage && (
              <p className="animate-in fade-in slide-in-from-bottom-1 text-lg font-bold text-[#334155] duration-500">
                {tierMessage}
              </p>
            )}

            <div className="font-display text-5xl font-extrabold text-[#334155]">
              {attempt.score}/{attempt.total}
            </div>

            <Badge
              className={cn(
                "px-4 py-1 text-sm",
                attempt.isPass
                  ? "bg-[#B0C5F6] text-[#334155] hover:bg-[#B0C5F6]"
                  : "bg-red-500 text-white hover:bg-red-500"
              )}
            >
              {percent}%
            </Badge>

            <div className="flex items-center justify-center gap-4 text-sm">
              <span className="flex items-center gap-1 font-medium text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đúng: {attempt.score}
              </span>
              <span className="flex items-center gap-1 font-medium text-red-500">
                <XCircle className="h-3.5 w-3.5" />
                Sai: {wrongCount}
              </span>
            </div>

            {attempt.duration !== null && (
              <p className="flex items-center justify-center gap-1 text-xs text-[#94A3B8]">
                <Clock className="h-3 w-3" />
                Thời gian làm bài: {minutes}p {seconds}s
              </p>
            )}
          </CardContent>
        </Card>

        {attempt.set.allowAnswerReview && (
          <Card
            className="animate-in fade-in slide-in-from-bottom-2 rounded-[24px] border border-white/70 bg-white shadow-[0_16px_40px_-12px_rgba(176,197,246,0.4)] duration-500"
            style={{ animationDelay: "150ms", animationFillMode: "backwards" }}
          >
            <CardContent className="pt-6">
              <h2 className="mb-3 flex items-center gap-1.5 font-semibold text-[#334155]">
                <BookX className="h-4 w-4 text-red-400" />
                Chi tiết từng câu
              </h2>
              <ol className="space-y-3">
                {attempt.answers.map((answer) => {
                  const isEnVi = answer.direction === "en_vi";
                  const prompt = isEnVi ? answer.vocabulary.english : answer.vocabulary.vietnamese;
                  const correctAnswer = isEnVi ? answer.vocabulary.vietnamese : answer.vocabulary.english;
                  const answerLang = isEnVi ? "vi" : "en";
                  const StatusIcon = answer.isCorrect ? Check : X;

                  return (
                    <li key={answer.id} className={cn(
                      "space-y-3 rounded-2xl border p-3 text-sm [overflow-wrap:anywhere] sm:p-4",
                      answer.isCorrect ? "border-slate-200" : "border-red-200 bg-red-50/50",
                    )}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-600">Câu {answer.orderIndex + 1}</span>
                        <span className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold",
                          answer.isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800",
                        )}>
                          <StatusIcon size={14} aria-hidden />
                          {answer.isCorrect ? "Đúng" : "Sai"}
                        </span>
                      </div>
                      <p lang={isEnVi ? "en" : "vi"} className="whitespace-pre-line text-base font-semibold text-slate-800">{prompt}</p>
                      <dl className="grid gap-2 sm:grid-cols-2 sm:gap-4">
                        <div>
                          <dt className="text-xs font-medium text-slate-600">Bạn trả lời</dt>
                          <dd className="mt-0.5 whitespace-pre-line text-slate-800">
                            {answer.timedOut ? (
                              <span className="text-amber-800">Hết giờ</span>
                            ) : answer.userAnswer ? (
                              <span lang={answerLang}>{answer.userAnswer}</span>
                            ) : "Bỏ trống"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-600">Đáp án đúng</dt>
                          <dd lang={answerLang} className="mt-0.5 whitespace-pre-line font-medium text-slate-800">{correctAnswer}</dd>
                        </div>
                      </dl>
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>
        )}

        <div className={cn("grid gap-3", canRetry ? "grid-cols-2" : "grid-cols-1")}>
          <Button
            asChild
            variant="outline"
            className="h-12 gap-2 rounded-2xl border-[#E2E8F0] text-[#334155] transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-[#F8FAFF]"
          >
            <Link href="/">
              <Home className="h-4 w-4" />
              Trang chủ
            </Link>
          </Button>
          {canRetry && (
            <Button
              asChild
              className="h-12 gap-2 rounded-2xl bg-[#B0C5F6] text-[#334155] transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-[#B0C5F6] hover:shadow-lg active:scale-[0.98]"
            >
              <Link href={retryHref}>
                <RotateCcw className="h-4 w-4" />
                Làm lại ngay
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
