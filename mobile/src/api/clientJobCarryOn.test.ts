/**
 * Behavioural tests for the phone client's carry-on call (FR257).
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

describe("APIClient carryOnJob (FR257)", () => {
  const job = { id: "j/1", project: "demo", request: "add a thing", state: "running" };
  type Seen = { url: string; method: string; body?: unknown };
  const run = async (call: (c: APIClient) => Promise<unknown>, reply: unknown, status = 200) => {
    const seen: Seen = { url: "", method: "" };
    const fetchMock = mock(async (url: string, init?: RequestInit) => {
      seen.url = url;
      seen.method = init?.method ?? "";
      seen.body = init?.body === undefined ? undefined : JSON.parse(init.body as string);
      return jsonResponse(reply, status);
    });
    const client = new APIClient(BASE_URL, fetchMock as unknown as typeof fetch);
    client.setToken("tok");
    return { seen, result: await call(client) };
  };

  it("POSTs {} to the encoded carry-on path and returns the job", async () => {
    const { seen, result } = await run((c) => c.carryOnJob("j/1"), job);
    expect(seen.method).toBe("POST");
    expect(seen.url).toBe(`${BASE_URL}/v1/jobs/j%2F1/carry-on`);
    expect(seen.body).toEqual({});
    expect(result).toEqual(job);
  });

  it("sends {confirm:true} when confirmed", async () => {
    const { seen } = await run((c) => c.carryOnJob("j1", true), job);
    expect(seen.body).toEqual({ confirm: true });
  });

  it("rejects a 409 wrong_state with the server's code and message", async () => {
    let caught: unknown;
    try {
      await run((c) => c.carryOnJob("j1"), { error: "wrong_state", message: "Nothing to carry on." }, 409);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(ServerError);
    expect((caught as ServerError).code).toBe("wrong_state");
    expect((caught as ServerError).message).toContain("Nothing to carry on.");
  });
});
