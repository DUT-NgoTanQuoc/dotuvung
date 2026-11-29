import { createHash } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BackgroundEffects } from "@/app/BackgroundEffects";
import { Button } from "@/components/ui/button";
import { StudentAudioToggle } from "@/components/StudentAudioToggle";
import { prisma } from "@/lib/prisma";
import { StudyActivities } from "./StudyActivities";

export default async function StudyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  const [{ slug }, { name }] = await Promise.all([params, searchParams]);
  const set = await prisma.vocabularySet.findUnique({
    where: { slug, isActive: true, allowStudy: true },
    select: {
      title: true,
      vocabularies: {
        orderBy: [{ english: "asc" }, { id: "asc" }],
        select: { id: true, english: true, vietnamese: true },
      },
    },
  });
  if (!set) notFound();

  const revision = createHash("sha256")
    .update(JSON.stringify(set.vocabularies.map(({ id, english, vietnamese }) => [id, english, vietnamese])))
    .digest("hex");

  const quizHref = {
    pathname: "/",
    query: { retrySlug: slug, retryName: typeof name === "string" ? name.trim().slice(0, 60) : "" },
  };

  return (
    <div className="relative isolate min-h-screen px-4 py-6 sm:py-10">
      <BackgroundEffects />
      <main className="mx-auto w-full max-w-4xl rounded-3xl border border-border bg-card p-4 text-card-foreground shadow-lg sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="ghost" className="shrink-0">
            <Link href="/">
              <ArrowLeft aria-hidden />
              Trang chủ
            </Link>
          </Button>
          <div className="flex flex-wrap gap-2">
            <StudentAudioToggle />
            {set.vocabularies.length > 0 && (
              <Button asChild className="min-h-10 rounded-xl px-4 font-semibold">
                <Link href={quizHref}>Dò bài</Link>
              </Button>
            )}
          </div>
        </div>
        <h1 className="break-words font-display text-2xl font-bold sm:text-3xl">Học bài · {set.title}</h1>
        {set.vocabularies.length > 0 ? (
          <StudyActivities
            key={`${slug}:${revision}`}
            slug={slug}
            revision={revision}
            words={set.vocabularies}
            quizHref={quizHref}
          />
        ) : (
          <p className="mt-3 text-muted-foreground">Bộ này chưa có từ vựng để học.</p>
        )}
      </main>
    </div>
  );
}
