"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-access";
import { prisma } from "@/lib/prisma";
import { readAttemptHistory } from "@/lib/quiz/attempt-history";

export async function searchAttemptHistory(query: string, page: number) {
  await requireAdmin();
  return readAttemptHistory(query, page);
}

export async function deleteAttempt(id: string): Promise<void> {
  await requireAdmin();
  await prisma.attempt.delete({ where: { id } });
  revalidatePath("/admin/attempts");
}
