import { beforeEach, describe, expect, it, vi } from "vitest";
import ResultPage from "@/app/result/[id]/page";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), owner: vi.fn(), result: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); } }));
vi.mock("@/lib/admin-access", () => ({ getAdminActor: mocks.admin }));
vi.mock("@/lib/quiz/session", () => ({ readAttemptAuth: mocks.owner }));
vi.mock("@/lib/prisma", () => ({ prisma: { attempt: { findUnique: mocks.result } } }));

const open = () => ResultPage({ params: Promise.resolve({ id: "result" }) });
const resultProps = async () => JSON.stringify(await open(), (key, value) => {
  return key === "type" || key === "_owner" ? undefined : value;
});

describe("student result access", () => {
  beforeEach(() => vi.resetAllMocks());

  it("denies anonymous readers and other attempts before reading the result", async () => {
    await expect(open()).rejects.toThrow("not found");
    mocks.owner.mockResolvedValue({ id: "other", token: "other-token" });
    await expect(open()).rejects.toThrow("not found");
    expect(mocks.result).not.toHaveBeenCalled();
  });

  it("requires a matching token and a finished attempt for a student result", async () => {
    mocks.owner.mockResolvedValue({ id: "result", token: "owner-token" });
    mocks.result.mockResolvedValueOnce(null);
    await expect(open()).rejects.toThrow("not found");
    expect(mocks.result).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "result", sessionToken: "owner-token", finishedAt: { not: null } },
    }));

    mocks.result.mockResolvedValueOnce({
      id: "result", sessionToken: "owner-token", finishedAt: new Date(), duration: 1,
      score: 0, total: 1, isPass: false, studentName: "Học sinh thử", answers: [],
      set: { slug: "set", title: "Bộ thử", allowAnswerReview: true },
    });
    const tree = await resultProps();
    expect(tree).toContain('"retry":"1"');
    expect(tree).not.toContain("retryName");
    expect(tree).not.toContain("owner-token");
  });

  it("lets authorized staff review results without a student cookie", async () => {
    mocks.admin.mockResolvedValue({ id: "teacher", role: "TEACHER" });
    mocks.result.mockResolvedValue({
      id: "result", sessionToken: "owner-token", finishedAt: new Date(), duration: 1,
      score: 0, total: 1, isPass: false, studentName: "Học sinh thử", answers: [],
      set: { slug: "set", title: "Bộ thử", allowAnswerReview: false },
    });
    const tree = await resultProps();
    expect(mocks.result).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "result" } }));
    expect(tree).not.toContain("Làm lại ngay");
  });
});
