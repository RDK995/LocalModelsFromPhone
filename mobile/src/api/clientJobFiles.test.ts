/**
 * Behavioural tests for the phone client's changed-files calls (FR97).
 */

import { describe, it, expect, mock } from "bun:test";
import { APIClient, ServerError } from "./client";

const BASE_URL = "http://localhost:7789";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("APIClient changed-files calls (FR97)", () => {
  const run = async (call: (c: APIClient) => Promise<unknown>, reply: unknown, status = 200) => {
    const seen = { url: "", method: "", auth: "" as string | undefined };
    const fetchMock = mock(async (url: string, init?: RequestInit) => {
      seen.url = url;
      seen.method = init?.method ?? "";
      seen.auth = (init?.headers as Record<string, string>).Authorization;
      return jsonResponse(reply, status);
    });
    const client = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch);
    client.setToken("tok");
    return { seen, result: await call(client) };
  };

  it("M51zzzl-AC1: getJobFiles GETs /files and returns the parsed body", async () => {
    const reply = { job_id: "j1", state: "approved", branch: "b", base_commit: "x", head_commit: "y", files: [] };
    const { seen, result } = await run((c) => c.getJobFiles("j1"), reply);
    expect(seen).toMatchObject({ url: `${BASE_URL}/v1/jobs/j1/files`, method: "GET", auth: "Bearer tok" });
    expect(result).toEqual(reply);
  });

  it("M51zzzl-AC2: getJobFile GETs /file with the path url-encoded", async () => {
    const reply = { job_id: "j1", path: "src/a b.ts", status: "modified", lines: [] };
    const { seen, result } = await run((c) => c.getJobFile("j1", "src/a b.ts"), reply);
    expect(seen).toMatchObject({ url: `${BASE_URL}/v1/jobs/j1/file?path=src%2Fa%20b.ts`, method: "GET" });
    expect(result).toEqual(reply);
  });

  it("M51zzzl-AC2: a 422 body becomes a ServerError with its code and words", async () => {
    const body = { error: "not_plain_text", message: "Not text.", reason: "Not text." };
    let caught: unknown;
    try {
      await run((c) => c.getJobFile("j1", "x.png"), body, 422);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(ServerError);
    expect((caught as ServerError).code).toBe("not_plain_text");
    expect((caught as ServerError).message).toBe("Not text.");
  });
});
