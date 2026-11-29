import "server-only";

import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { PUBLIC_SETS_TAG, PUBLIC_THEME_TAG } from "@/lib/public-cache-tags";
import { getDefaultTheme, loadActiveTheme } from "@/lib/theme/service";
import type { WebsiteTheme } from "@/lib/theme/tokens";

export const getPublicSets = unstable_cache(
  async () => prisma.vocabularySet.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: { slug: true, title: true, totalQuestions: true, allowStudy: true },
  }),
  [PUBLIC_SETS_TAG],
  { tags: [PUBLIC_SETS_TAG], revalidate: 60 },
);

const loadPublicTheme = unstable_cache(
  async () => {
    const theme = await loadActiveTheme();
    return { ...theme, updatedAt: theme.updatedAt?.toISOString() ?? null, updatedBy: null };
  },
  [PUBLIC_THEME_TAG],
  { tags: [PUBLIC_THEME_TAG], revalidate: 60 },
);

export async function getPublicTheme(): Promise<WebsiteTheme> {
  try {
    const theme = await loadPublicTheme();
    return { ...theme, updatedAt: theme.updatedAt ? new Date(theme.updatedAt) : undefined };
  } catch {
    return getDefaultTheme();
  }
}
