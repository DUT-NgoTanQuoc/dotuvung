import { beforeEach, describe, expect, it, vi } from "vitest";
import { readAttemptHistory } from "@/lib/quiz/attempt-history";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: { attempt: { findMany } } }));

describe("attempt history pagination", () => {
  beforeEach(() => findMany.mockReset());

  it("returns 25 selected rows and uses one extra row to enable the next page", async () => {
    findMany.mockResolvedValue(Array.from({ length: 26 }, (_, index) => ({ id: index })));
    const page = await readAttemptHistory("", 2);
    expect(page).toMatchObject({ page: 2, hasMore: true });
    expect(page.attempts).toHaveLength(25);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 25,
      take: 26,
      orderBy: [{ finishedAt: "desc" }, { id: "desc" }],
      where: { finishedAt: { not: null } },
    }));
    expect(findMany.mock.calls[0][0].select).not.toHaveProperty("sessionToken");
  });

  it("searches the database by literal student or set title, independent of the current page", async () => {
    findMany.mockResolvedValue([]);
    expect(await readAttemptHistory("  100%_A  ")).toMatchObject({ page: 1, query: "100%_A", hasMore: false });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {
      finishedAt: { not: null },
      OR: [
        { studentName: { contains: "100\\%\\_A", mode: "insensitive" } },
        { set: { title: { contains: "100\\%\\_A", mode: "insensitive" } } },
      ],
    } }));
  });

  it("returns to the first page when a previously available page is empty", async () => {
    findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "remaining" }]);
    expect(await readAttemptHistory("", 2)).toMatchObject({ page: 1, attempts: [{ id: "remaining" }] });
    expect(findMany).toHaveBeenLastCalledWith(expect.objectContaining({ skip: 0 }));
  });
});
