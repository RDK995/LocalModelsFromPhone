import { describe, it, expect, mock } from "bun:test";
import { APIClient } from "@/api/client";
import { sendTryAgain, tryAgainNote, TRY_AGAIN_NOTE_LABEL } from "./featureFinish";

async function bodyOf(note: string | undefined): Promise<unknown> {
  let body: unknown;
  const fetchMock = mock(async (_url: string, init?: RequestInit) => {
    body = init?.body === undefined ? undefined : JSON.parse(init.body as string);
    return new Response(JSON.stringify({ id: "f1", state: "paused" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  const client = new APIClient("http://localhost:7789", fetchMock as unknown as typeof fetch);
  client.setToken("tok");
  const r = await sendTryAgain(client, "f1", note);
  expect(r.ok).toBe(true);
  return body;
}

describe("M63z-AC3: try again note (FR128)", () => {
  it("M63z-AC3: tryAgainNote trims and returns undefined when empty", () => {
    expect(tryAgainNote("  use blue \n")).toBe("use blue");
    expect(tryAgainNote("")).toBeUndefined();
    expect(tryAgainNote("   \n ")).toBeUndefined();
  });
  it("M63z-AC3: the label is What should change?", () => {
    expect(TRY_AGAIN_NOTE_LABEL).toBe("What should change?");
  });
  it("M63z-AC3: sendTryAgain sends the note, and {} for an empty box", async () => {
    expect(await bodyOf(tryAgainNote(" use blue "))).toEqual({ note: "use blue" });
    expect(await bodyOf(tryAgainNote(""))).toEqual({});
  });
});
