/**
 * Behavioural tests for the phone client's paused-feature calls (FR106, M63-AC2).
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

describe("APIClient paused-feature calls (FR106, M63)", () => {
  const feature = { id: "f1", project: "demo", description: "add a thing", state: "paused" };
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

  it("M63-T1: tryAgainFeature POSTs {} to /v1/features/{id}/try-again with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.tryAgainFeature("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/try-again`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({});
    expect(result).toEqual(feature);
  });

  it("M63s-T2: carryOnFeature POSTs {} to /v1/features/{id}/carry-on with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.carryOnFeature("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/carry-on`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(result).toEqual(feature);
  });

  it("M63-T1: skipFeatureJob POSTs {} to /v1/features/{id}/skip with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.skipFeatureJob("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/skip`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({});
    expect(result).toEqual(feature);
  });

  it("M63-T1: replanFeature POSTs {} to /v1/features/{id}/replan with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.replanFeature("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/replan`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({});
    expect(result).toEqual(feature);
  });

  it("M63-T1: a 409 try-again rejects with ServerError carrying the server's code and message", async () => {
    const err = await run(
      (c) => c.tryAgainFeature("f1"),
      { error: "wrong_state", message: "The feature is not paused." },
      409
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("wrong_state");
    expect((err as ServerError).message).toBe("The feature is not paused.");
  });

  it("M63-T1: a 409 skip rejects with ServerError carrying the server's code and message", async () => {
    const err = await run(
      (c) => c.skipFeatureJob("f1"),
      { error: "later_job_builds_on_it", message: "A later job builds on this one." },
      409
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("later_job_builds_on_it");
    expect((err as ServerError).message).toBe("A later job builds on this one.");
  });

  it("M63-T1: a 409 replan rejects with ServerError carrying the server's code and message", async () => {
    const err = await run(
      (c) => c.replanFeature("f1"),
      { error: "wrong_state", message: "The feature is not paused." },
      409
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("wrong_state");
    expect((err as ServerError).message).toBe("The feature is not paused.");
  });
});
