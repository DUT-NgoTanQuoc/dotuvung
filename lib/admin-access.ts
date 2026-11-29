import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const ADMIN_ACCESS_MESSAGE = "Bạn cần đăng nhập với quyền quản trị.";

export const getAdminActor = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const admin = await prisma.adminUser.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, role: true },
  });
  if (admin?.role !== "SUPER_ADMIN" && admin?.role !== "TEACHER") return null;
  return admin;
});

export async function requireAdmin() {
  const admin = await getAdminActor();
  if (!admin) throw new Error(ADMIN_ACCESS_MESSAGE);
  return admin;
}

export async function requireAdminPage() {
  const admin = await getAdminActor();
  if (!admin) redirect("/admin/login");
  return admin;
}
