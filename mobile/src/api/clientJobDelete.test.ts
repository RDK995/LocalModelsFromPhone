/**
 * Behavioural tests for the phone client's job delete calls (FR96).
 */

import { describe, it, expect, mock } from "bun:test";
import { APIClient, ServerError } from "./client";

const BASE_URL = "http://localhost:7789";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("APIClient job delete calls (FR96)", () => {
  const job = { id: "j1", project: "demo", request: "add a thing", state: "stopped", deleted_at: "2026-01-01T00:00:00.000Z" };
  type Seen = { url: string; method: string; auth?: string; body?: unknown };
  const run = async (
    call: (c: APIClient) => Promise<unknown>,
    reply: unknown,
    status = 200
  ): Promise<{ seen: Seen; result: unknown }> => {
    const seen: Seen = { url: "", method: "" };
    const fetchMock = mock(async (url: string, init?: RequestInit) => {
      seen.url = url;
      seen.method = init?.method ?? "";
      seen.auth = (init?.headers as Record<string, string>).Authorization;
      seen.body = init?.body === undefined ? undefined : JSON.parse(init.body as string);
      return jsonResponse(reply, status);
    });
    const client = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch);
    client.setToken("tok");
    return { seen, result: await call(client) };
  };

  it("M51zzzj-AC1: deleteJob POSTs {} to /delete with bearer auth and returns the job", async () => {
    const { seen, result } = await run((c) => c.deleteJob("j1"), job);
    expect(seen).toMatchObject({ url: `${BASE_URL}/v1/jobs/j1/delete`, method: "POST", auth: "Bearer tok" });
    expect(seen.body).toEqual({});
    expect(result).toEqual(job);
  });

  it("M51zzzj-AC1: deleteJob with confirmReply sends {confirm_reply:true}", async () => {
    const { seen } = await run((c) => c.deleteJob("j1", true), job);
    expect(seen.body).toEqual({ confirm_reply: true });
  });

  it("M51zzzj-AC2: deleteDeadJobs(null) POSTs {} to /delete-dead", async () => {
    const reply = { deleted: 2, ids: ["a", "b"] };
    const { seen, result } = await run((c) => c.deleteDeadJobs(null), reply);
    expect(seen).toMatchObject({ url: `${BASE_URL}/v1/jobs/delete-dead`, method: "POST", auth: "Bearer tok" });
    expect(seen.body).toEqual({});
    expect(result).toEqual(reply);
  });

  it("M51zzzj-AC2: deleteDeadJobs sends the project, and confirm_reply only when asked", async () => {
    const reply = { deleted: 0, ids: [] };
    const a = await run((c) => c.deleteDeadJobs("demo"), reply);
    expect(a.seen.body).toEqual({ project: "demo" });
    const b = await run((c) => c.deleteDeadJobs("demo", true), reply);
    expect(b.seen.body).toEqual({ project: "demo", confirm_reply: true });
    const c2 = await run((c) => c.deleteDeadJobs(null, true), reply);
    expect(c2.seen.body).toEqual({ confirm_reply: true });
  });

  it("M51zzzj-AC1: a 409 wrong_state rejects with ServerError wrong_state", async () => {
    const err = await run((c) => c.deleteJob("j1"), { error: "wrong_state", message: "Already started." }, 409).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("wrong_state");
    expect((err as ServerError).message).toBe("Already started.");
  });

  it("M51zzzj-AC3: getJob on a 410 rejects with ServerError job_deleted", async () => {
    const err = await run((c) => c.getJob("j1"), { error: "job_deleted", message: "This job was deleted." }, 410).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("job_deleted");
  });
});
