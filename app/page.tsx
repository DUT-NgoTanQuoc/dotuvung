import { prisma } from "@/lib/prisma";
import { StartCard } from "@/app/StartCard";
import { BackgroundEffects } from "@/app/BackgroundEffects";
import { Hero } from "@/app/Hero";
import { readAttemptAuth } from "@/lib/quiz/session";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ retrySlug?: string; retry?: string; fromStudy?: string }>;
}) {
  const { retrySlug, retry, fromStudy } = await searchParams;
  const sets = await prisma.vocabularySet
    .findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      select: { slug: true, title: true, totalQuestions: true, allowStudy: true },
    })
    .catch((error) => {
      console.error("Failed to load active vocabulary sets", error);
      return [];
    });
  let defaultName: string | undefined;
  if (retry === "1" && typeof retrySlug === "string" && sets.some((set) => set.slug === retrySlug)) {
    const owner = await readAttemptAuth();
    if (owner) {
      const previous = await prisma.attempt.findUnique({
        where: { id: owner.id, sessionToken: owner.token, finishedAt: { not: null }, set: { slug: retrySlug } },
        select: { studentName: true },
      });
      defaultName = previous?.studentName;
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-8 sm:px-6">
      <BackgroundEffects />

      <main className="flex w-full max-w-lg flex-col items-center gap-8">
        <Hero />
        <StartCard sets={sets} defaultSlug={retrySlug} defaultName={defaultName} restoreStudyDraft={fromStudy === "1"} />
      </main>
    </div>
  );
}
