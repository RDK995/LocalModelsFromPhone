/**
 * Behavioural tests for the phone client's feature plan and stop calls (FR103, M62-AC1, M62-AC2).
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

describe("APIClient feature plan and stop calls (FR103, M62)", () => {
  const feature = { id: "f1", project: "demo", description: "add a thing", state: "planning" };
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

  it("M62-T1: approveFeaturePlan POSTs to /v1/features/{id}/plan/approve with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.approveFeaturePlan("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/plan/approve`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({});
    expect(result).toEqual(feature);
  });

  it("M62-T1: rejectFeaturePlan POSTs {note} to /v1/features/{id}/plan/reject with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.rejectFeaturePlan("f 1/x", "too big"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/plan/reject`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({ note: "too big" });
    expect(result).toEqual(feature);
  });

  it("M62-T1: stopFeature POSTs {} to /v1/features/{id}/stop with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.stopFeature("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/stop`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({});
    expect(result).toEqual(feature);
  });

  it("M62-T1: a 409 approve rejects with ServerError carrying the server's code and message", async () => {
    const err = await run(
      (c) => c.approveFeaturePlan("f1"),
      { error: "not_waiting_for_approval", message: "The feature is not waiting for you to approve a plan." },
      409
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("not_waiting_for_approval");
    expect((err as ServerError).message).toBe("The feature is not waiting for you to approve a plan.");
  });

  it("M62-T1: a 400 reject rejects with ServerError carrying the server's code and message", async () => {
    const err = await run(
      (c) => c.rejectFeaturePlan("f1", "  "),
      { error: "invalid_request", message: "The note must not be empty." },
      400
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("invalid_request");
    expect((err as ServerError).message).toBe("The note must not be empty.");
  });

  it("M62-T1: a 409 stop rejects with ServerError carrying the server's code and message", async () => {
    const err = await run(
      (c) => c.stopFeature("f1"),
      { error: "wrong_state", message: "Nothing to stop." },
      409
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("wrong_state");
    expect((err as ServerError).message).toBe("Nothing to stop.");
  });
});
