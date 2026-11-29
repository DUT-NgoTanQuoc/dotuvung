import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAttempt, searchAttemptHistory } from "@/app/admin/actions/attempts";
import { analyzeImport, confirmImport } from "@/app/admin/actions/import";
import { createSet, deleteSet, toggleSetActive, toggleSetStudy, updateSet } from "@/app/admin/actions/sets";
import { bulkAddVocabulary, deleteVocabulary, updateVocabulary } from "@/app/admin/actions/vocab";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  admin: vi.fn(),
  database: vi.fn(),
  deleteAttempt: vi.fn(),
  updateVocabulary: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  adminUser: { findUnique: mocks.admin },
  attempt: { delete: mocks.deleteAttempt },
  vocabularySet: { findUnique: mocks.database, create: mocks.database, update: mocks.database, delete: mocks.database },
  vocabulary: { createMany: mocks.database, update: mocks.database, delete: mocks.database, findMany: mocks.database },
  $transaction: mocks.transaction,
} }));

describe("admin action authorization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each([null, "STUDENT", "deleted account"])("blocks protected actions with %s access before touching data", async (role) => {
    mocks.auth.mockResolvedValue(role === null ? null : { user: { id: "staff", role: "SUPER_ADMIN" } });
    mocks.admin.mockResolvedValue(role === "deleted account" ? null : { id: "staff", role });
    const form = new FormData();
    expect(await createSet({}, form)).toHaveProperty("error");
    expect(await bulkAddVocabulary("set", {}, form)).toHaveProperty("error");
    expect(await analyzeImport("set", { status: "idle" }, form)).toHaveProperty("status", "error");
    const protectedActions = [
      () => deleteAttempt("attempt"), () => deleteSet("set"), () => updateSet("set", form),
      () => toggleSetActive("set", false), () => toggleSetStudy("set", false),
      () => deleteVocabulary("word"), () => updateVocabulary("word", form),
      () => confirmImport("set", "paste", [], "skip"),
      () => searchAttemptHistory("student", 1),
    ];
    for (const action of protectedActions) await expect(action()).rejects.toThrow("quyền quản trị");
    expect(mocks.deleteAttempt).not.toHaveBeenCalled();
    expect(mocks.database).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it.each(["TEACHER", "SUPER_ADMIN"])("keeps authorized %s operations working", async (role) => {
    mocks.auth.mockResolvedValue({ user: { id: "staff" } });
    mocks.admin.mockResolvedValue({ id: "staff", role, email: "staff@example.test" });
    await deleteAttempt("attempt");
    await toggleSetActive("set", false);
    expect(mocks.deleteAttempt).toHaveBeenCalledWith({ where: { id: "attempt" } });
    expect(mocks.database).toHaveBeenCalledWith({ where: { id: "set" }, data: { isActive: false } });
  });

  it("scopes import updates to the chosen set and records the authenticated actor", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "teacher" } });
    mocks.admin.mockResolvedValue({ id: "teacher", role: "TEACHER", email: "teacher@example.test" });
    const log = vi.fn();
    mocks.transaction.mockImplementation((run) => run({
      vocabulary: { update: mocks.updateVocabulary },
      importLog: { create: log },
    }));
    await confirmImport("set", "paste", [{
      id: "preview", line: 1, english: "apple", vietnamese: "quả táo",
      status: "duplicate", duplicateOf: "existing", existingId: "word",
    }], "overwrite");
    expect(mocks.updateVocabulary).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "word", setId: "set" } }));
    expect(log).toHaveBeenCalledWith({ data: expect.objectContaining({ adminEmail: "teacher@example.test" }) });
  });
});
