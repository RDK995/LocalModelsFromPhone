/**
 * M51zzzg-T2: the progress pop-up's live window (FR94): arriving words, kept words, between-calls note, 2 s polling.
 */

import { describe, it, expect } from "bun:test";
import type { JobLiveWords, JobView } from "@shared/api";
import { APIClient } from "../api/client";
import { EMPTY_LIVE_WINDOW, createLiveWordsPoller, liveWindowNote, nextLiveWindow } from "./jobLiveWindow";
import { jobCommentary } from "./jobProgress";
import { STAGE_LABELS, createJobPoller } from "./jobsScreen";

const job = (extra: Partial<JobView> = {}): JobView => ({
  id: "j1", project: "demo", request: "shout", state: "running", waiting_for: null,
  created_at: "2026-10-25T10:00:00.000Z", updated_at: "2026-10-25T10:20:00.000Z",
  questions: [], answers: [], proposals: [], plan: null, queued_at: null, stage: null, current_task: null, checks: [],
  ...extra,
});

const live = (extra: Partial<JobLiveWords> = {}): JobLiveWords => ({
  job_id: "j1", in_flight: false, step: null, words: "", ...extra,
});

describe("live window (FR94)", () => {
  it("M51zzzg-AC4: arriving words are appended while the AI is writing", () => {
    let st = EMPTY_LIVE_WINDOW;
    const j = job({ stage: "working" });
    for (const w of ["The", "The AI", "The AI writes"]) {
      st = nextLiveWindow(st, live({ in_flight: true, step: "work", words: w }));
      expect(st.words).toBe(w);
      expect(st.writing).toBe(true);
      expect(liveWindowNote(st, j)).toBeNull();
    }
    expect(EMPTY_LIVE_WINDOW).toEqual({ words: "", writing: false, step: null, seenCall: false });
  });

  it("M51zzzg-AC4: the last call's words are kept between calls and the note names what the job is doing", () => {
    let st = nextLiveWindow(EMPTY_LIVE_WINDOW, live({ in_flight: true, words: "The AI writes" }));
    const j = job({ stage: "final_checks" });
    st = nextLiveWindow(st, live({ in_flight: false, words: "The AI writes" }));
    expect(st.words).toBe("The AI writes");
    expect(st.writing).toBe(false);
    const note = liveWindowNote(st, j)!;
    expect(note).toContain(STAGE_LABELS.final_checks.toLowerCase());
    expect(note).toContain("isn't writing right now");
    expect(note).toMatch(/^[A-Z].*\.$/);
    expect(note).not.toContain("_");
    st = nextLiveWindow(st, live({ in_flight: false, words: "" }));
    expect(st.words).toBe("The AI writes");
    expect(st.seenCall).toBe(true);
  });

  it("M51zzzg-AC4: before the first call the note says the AI has not started and names what the job is doing", () => {
    const st = nextLiveWindow(EMPTY_LIVE_WINDOW, live());
    expect(st.words).toBe("");
    expect(st.seenCall).toBe(false);
    const n1 = liveWindowNote(st, job({ state: "clarifying", stage: null }))!;
    expect(n1).toContain("hasn't started writing yet");
    expect(n1).toContain("getting your questions ready");
    expect(n1).toMatch(/^[A-Z].*\.$/);
    const n2 = liveWindowNote(
      st,
      job({ stage: "working", current_task: 1, plan: { at: "2026-10-25T10:05:00.000Z", tasks: [{}, {}, {}] } })
    )!;
    expect(n2).toContain("working");
    expect(n2).toContain("task 2 of 3");
  });

  it("M51zzzg-AC3: a change in the job and in the live words reaches an open pop-up within 2000 ms (fake clock)", async () => {
    let now = 0;
    const queue: Array<{ at: number; fn: () => void; h: number }> = [];
    let hid = 0;
    const timers = {
      setTimeout: ((fn: () => void, ms: number) => { queue.push({ at: now + ms, fn, h: ++hid }); return hid; }) as unknown as typeof setTimeout,
      clearTimeout: ((h: number) => { const i = queue.findIndex((q) => q.h === h); if (i >= 0) queue.splice(i, 1); }) as unknown as typeof clearTimeout,
    };
    const settle = () => new Promise((r) => setTimeout(r, 0));
    async function advance(ms: number) {
      const target = now + ms;
      for (;;) {
        queue.sort((a, b) => a.at - b.at);
        if (queue.length === 0 || queue[0].at > target) break;
        const q = queue.shift()!;
        now = q.at;
        q.fn();
        await settle();
      }
      now = target;
    }

    let theJob = job({ events: [{ at: "2026-10-25T10:00:00.000Z", kind: "created" }] });
    let theLive = live({ in_flight: true, words: "The" });
    let jobLoads = 0;
    let liveLoads = 0;
    let commentary = jobCommentary(theJob);
    let win = EMPTY_LIVE_WINDOW;
    const jp = createJobPoller({
      load: async () => { jobLoads++; return theJob; },
      onUpdate: (r) => { if (r.ok) commentary = jobCommentary(r.value); },
      timers,
    });
    const lp = createLiveWordsPoller({
      load: async () => { liveLoads++; return theLive; },
      onUpdate: (r) => { if (r.ok) win = nextLiveWindow(win, r.value); },
      timers,
    });
    jp.start();
    lp.start();
    await settle();
    expect(win.words).toBe("The");
    const before = commentary.length;

    theJob = job({ events: [...theJob.events!, { at: "2026-10-25T10:00:05.000Z", kind: "answered" }] });
    theLive = live({ in_flight: true, words: "The AI writes" });
    await advance(2000);
    expect(commentary.length).toBe(before + 1);
    expect(commentary[0].text).toBe("Your answers were sent.");
    expect(win.words).toBe("The AI writes");

    jp.stop();
    lp.stop();
    const [jl, ll] = [jobLoads, liveLoads];
    await advance(10000);
    expect(jobLoads).toBe(jl);
    expect(liveLoads).toBe(ll);
  });

  it("M51zzzg-AC4: getJobLive calls GET /v1/jobs/<id>/live with the bearer token", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchMock = async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(live({ words: "hi" })), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new APIClient("http://localhost:7789", fetchMock as unknown as typeof fetch);
    client.setToken("tok");
    const got = await client.getJobLive("a b");
    expect(got.words).toBe("hi");
    expect(calls[0].url).toBe("http://localhost:7789/v1/jobs/a%20b/live");
    expect(calls[0].init.method).toBe("GET");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });
});
