import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 25;
const attemptFields = {
  id: true,
  studentName: true,
  score: true,
  total: true,
  isPass: true,
  duration: true,
  finishedAt: true,
  set: { select: { title: true } },
} satisfies Prisma.AttemptSelect;

export type AttemptsPageData = {
  attempts: Prisma.AttemptGetPayload<{ select: typeof attemptFields }>[];
  query: string;
  page: number;
  hasMore: boolean;
};

export async function readAttemptHistory(search = "", requestedPage = 1): Promise<AttemptsPageData> {
  const query = typeof search === "string" ? search.trim().slice(0, 120) : "";
  const contains = query.replace(/[\\%_]/g, "\\$&");
  let page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= Math.floor(2_147_483_647 / PAGE_SIZE)
    ? requestedPage : 1;

  const where: Prisma.AttemptWhereInput = { finishedAt: { not: null } };
  if (query) {
    where.OR = [
      { studentName: { contains, mode: "insensitive" } },
      { set: { title: { contains, mode: "insensitive" } } },
    ];
  }

  const readPage = (pageNumber: number) => prisma.attempt.findMany({
    where,
    orderBy: [{ finishedAt: "desc" }, { id: "desc" }],
    skip: (pageNumber - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    select: attemptFields,
  });

  let rows = await readPage(page);
  if (!rows.length && page > 1) {
    page = 1;
    rows = await readPage(page);
  }
  return { attempts: rows.slice(0, PAGE_SIZE), query, page, hasMore: rows.length > PAGE_SIZE };
}
