/**
 * Behavioural tests for the phone client's feature calls (FR100, FR102, FR108).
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

describe("APIClient feature calls (FR100, FR102, FR108)", () => {
  const feature = { id: "f1", project: "demo", description: "add a thing", state: "asking" };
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

  it("M61-T1: listFeatures GETs /v1/features with bearer auth and returns the list", async () => {
    const reply = { features: [feature] };
    const { seen, result } = await run((c) => c.listFeatures(), reply);
    expect(seen).toMatchObject({ url: `${BASE_URL}/v1/features`, method: "GET", auth: "Bearer tok" });
    expect(seen.body).toBeUndefined();
    expect(result).toEqual(reply);
  });

  it("M61-T1: listFeatures with a project adds an encoded ?project= query", async () => {
    const reply = { features: [] };
    const { seen, result } = await run((c) => c.listFeatures("my app/v2"), reply);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features?project=${encodeURIComponent("my app/v2")}`,
      method: "GET",
      auth: "Bearer tok",
    });
    expect(result).toEqual(reply);
  });

  it("M61-T1: getFeature GETs /v1/features/{id} with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.getFeature("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}`,
      method: "GET",
      auth: "Bearer tok",
    });
    expect(result).toEqual(feature);
  });

  it("M61-T1: createFeature POSTs {project, description} to /v1/features and returns the feature", async () => {
    const { seen, result } = await run((c) => c.createFeature("demo", "add a thing"), feature);
    expect(seen).toMatchObject({ url: `${BASE_URL}/v1/features`, method: "POST", auth: "Bearer tok" });
    expect(seen.body).toEqual({ project: "demo", description: "add a thing" });
    expect(result).toEqual(feature);
  });

  it("M61-T1: answerFeature POSTs {answer} to /v1/features/{id}/answers with the id encoded", async () => {
    const { seen, result } = await run((c) => c.answerFeature("f 1/x", "yes"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/answers`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({ answer: "yes" });
    expect(result).toEqual(feature);
  });

  it("M63s-T1: answerFeatureRound POSTs {answers} to /v1/features/{id}/answers with the id encoded", async () => {
    const { seen, result } = await run((c) => c.answerFeatureRound("f 1/x", ["A", "my own"]), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/answers`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(seen.body).toEqual({ answers: ["A", "my own"] });
    expect(result).toEqual(feature);
  });

  it("M61-T1: featureEnough POSTs to /v1/features/{id}/enough with the id encoded and returns the feature", async () => {
    const { seen, result } = await run((c) => c.featureEnough("f 1/x"), feature);
    expect(seen).toMatchObject({
      url: `${BASE_URL}/v1/features/${encodeURIComponent("f 1/x")}/enough`,
      method: "POST",
      auth: "Bearer tok",
    });
    expect(result).toEqual(feature);
  });

  it("M61-T1: a 409 answer rejects with ServerError carrying the server's code and message", async () => {
    const err = await run(
      (c) => c.answerFeature("f1", "yes"),
      { error: "wrong_state", message: "Not asking a question." },
      409
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect((err as ServerError).code).toBe("wrong_state");
    expect((err as ServerError).message).toBe("Not asking a question.");
  });
});
