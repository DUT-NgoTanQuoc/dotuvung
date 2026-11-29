import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/api/cron/exam-scheduler/route";

const transition = vi.hoisted(() => vi.fn());
vi.mock("@/lib/exam-scheduling/scheduler", () => ({ transitionDueExams: transition }));

function request(authorization?: string) {
  return new Request("http://localhost/api/cron/exam-scheduler", {
    headers: authorization ? { authorization } : {},
  }) as NextRequest;
}

describe("exam cron authorization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    transition.mockReset();
  });

  it.each([undefined, "", "   "])("does not run without a configured secret (%s)", async (secret) => {
    vi.stubEnv("CRON_SECRET", secret);
    expect((await GET(request())).status).toBe(401);
    expect(transition).not.toHaveBeenCalled();
  });

  it("only runs with the matching credential", async () => {
    vi.stubEnv("CRON_SECRET", "test-only");
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request("Bearer wrong"))).status).toBe(401);
    expect(transition).not.toHaveBeenCalled();
    transition.mockResolvedValue({ opened: 1 });
    expect((await GET(request("Bearer test-only"))).status).toBe(200);
    expect(transition).toHaveBeenCalledTimes(1);
  });
});
