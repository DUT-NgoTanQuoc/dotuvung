"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-access";
import { prisma } from "@/lib/prisma";

export async function deleteAttempt(id: string): Promise<void> {
  await requireAdmin();
  await prisma.attempt.delete({ where: { id } });
  revalidatePath("/admin/attempts");
}
