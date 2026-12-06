/**
 * M49-T2: the Ken Code job screens' pure logic (FR65, FR66, FR74).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { JobLibraryStepRequest, JobPackageRequest, JobState, JobView, Project, SignOffView } from "@shared/api";
import { ServerError } from "@/api/client";
import {
  describeError,
  JOB_PROJECT_REFUSED_MESSAGE,
  JOB_UNKNOWN_PROJECT_MESSAGE,
} from "@/api/errorMessages";
import {
  allowLibraryStep,
  allowPackage,
  answerTaskQuestion,
  sendTaskAnswer,
  pendingTaskQuestion,
  approveSignOff,
  confirmThrowAway,
  jobActions,
  loadSignOff,
  libraryStepCode,
  pendingLibraryStep,
  autoAddedPackages,
  cantShowWait,
  CANT_SHOW_WAIT_TEXT,
  carryOn,
  pendingPackage,
  refuseLibraryStep,
  refusePackage,
  resume,
  sendBack,
  stop,
  stuckView,
  throwAwayPrompt,
  toSignOffView,
  answerFromTap,
  answerFromText,
  approve,
  cancel,
  canCancel,
  createJobPoller,
  JOB_STATE_LABELS,
  pendingProposal,
  pendingQuestions,
  readyProjectChoices,
  reviewObjection,
  lockedCheckSentBackNote,
  sentBackNote,
  untestableNote,
  reject,
  runQueue,
  showRunQueue,
  STAGE_LABELS,
  submitAnswers,
  submitNewJob,
  toJobRows,
  toJobView,
} from "./jobsScreen";

const lockedSendBack = (scenario: string, reason: string) => ({
  at: "2026-10-23T00:00:00.000Z",
  task: 0,
  scenario,
  reason,
  output: "",
  worker_reason: "",
  replaced_files: [],
  discarded_commits: [],
});

const ALL_STATES: JobState[] = [
  "clarifying", "waiting_for_you", "queued", "running", "stuck", "ready_for_sign_off",
  "approved", "stopped", "interrupted", "not_agreed", "thrown_away",
];

const job = (over: Partial<JobView> = {}): JobView => ({
  id: "j1",
  project: "demo",
  request: "add a footer",
  state: "running",
  waiting_for: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:10:00.000Z",
  questions: [],
  answers: [],
  proposals: [],
  plan: null,
  queued_at: null,
  stage: null,
  current_task: null,
  checks: [],
  ...over,
});

const check = (name: string, exit_status: number, task: number | null = 0) => ({
  at: "2026-01-01T00:01:00.000Z", task, check: name, command: "x", exit_status, output: "",
});

describe("labels and rows", () => {
  it("has a non-empty label for every state", () => {
    for (const s of ALL_STATES) expect(JOB_STATE_LABELS[s].length).toBeGreaterThan(0);
    expect(JOB_STATE_LABELS.waiting_for_you).toBe("Waiting for you");
    expect(JOB_STATE_LABELS.ready_for_sign_off).toBe("Ready for sign-off");
    expect(JOB_STATE_LABELS.thrown_away).toBe("Thrown away");
  });

  it("toJobRows keeps server order with one state label each", () => {
    const rows = toJobRows([job({ id: "b", state: "queued" }), job({ id: "a", state: "approved" })]);
    expect(rows).toEqual([
      { id: "b", project: "demo", request: "add a footer", stateLabel: JOB_STATE_LABELS.queued },
      { id: "a", project: "demo", request: "add a footer", stateLabel: JOB_STATE_LABELS.approved },
    ]);
  });

  it("stage labels", () => {
    for (const s of ["checking", "planning", "working", "tasks_checked", "final_checks"]) {
      expect(STAGE_LABELS[s]).toBeTruthy();
    }
  });
});

describe("new job", () => {
  const ready = (name: string): Project => ({ name, folder: "/p", language: "python", state: "ready" });
  const refused: Project = { name: "bad", folder: "/b", language: "python", state: "refused", reason: "folder_missing", message: "x" };

  it("readyProjectChoices drops refused projects", () => {
    expect(readyProjectChoices([ready("a"), refused, ready("b")])).toEqual(["a", "b"]);
  });

  it("refuses no project or blank request without calling the client", async () => {
    let calls = 0;
    const client = { createJob: async () => { calls++; return job(); } };
    const a = await submitNewJob(client, null, "do it");
    const b = await submitNewJob(client, "demo", "   ");
    expect(a.ok).toBe(false);
    expect(b.ok).toBe(false);
    if (!a.ok) expect(a.message.length).toBeGreaterThan(0);
    expect(calls).toBe(0);
  });

  it("creates with the trimmed request", async () => {
    const seen: unknown[][] = [];
    const created = job();
    const client = { createJob: async (...a: unknown[]) => { seen.push(a); return created; } };
    const r = await submitNewJob(client, "demo", "  add a footer  ");
    expect(r).toEqual({ ok: true, job: created });
    expect(seen).toEqual([["demo", "add a footer"]]);
  });

  it("maps server refusals to plain sentences", async () => {
    const mk = (code: string) => ({ createJob: async () => { throw new ServerError(code); } });
    const a = await submitNewJob(mk("project_refused"), "demo", "x");
    const b = await submitNewJob(mk("unknown_project"), "demo", "x");
    expect(a).toEqual({ ok: false, message: JOB_PROJECT_REFUSED_MESSAGE });
    expect(b).toEqual({ ok: false, message: JOB_UNKNOWN_PROJECT_MESSAGE });
    expect(a.ok === false && a.message).toBe(describeError(new ServerError("project_refused")));
  });
});

describe("toJobView", () => {
  const now = new Date("2026-01-01T00:03:05.000Z");

  it("task line, null before a plan", () => {
    const planned = job({ plan: { at: "x", tasks: [1, 2, 3, 4] }, current_task: 1 });
    expect(toJobView(planned, now).taskLine).toBe("task 2 of 4");
    expect(toJobView(job(), now).taskLine).toBeNull();
    expect(toJobView(job({ plan: { at: "x", tasks: [1] }, current_task: null }), now).taskLine).toBeNull();
  });

  it("stage label", () => {
    expect(toJobView(job({ stage: "working" }), now).stageLabel).toBe(STAGE_LABELS.working);
    expect(toJobView(job({ stage: "odd" }), now).stageLabel).toBe("odd");
    expect(toJobView(job(), now).stageLabel).toBeNull();
  });

  it("last check passed and failed", () => {
    const v = toJobView(job({ checks: [check("lint", 1), check("unit_tests", 0)] }), now);
    expect(v.lastCheck).toEqual({ name: "unit tests", passed: true, line: "unit tests passed" });
    const f = toJobView(job({ checks: [check("unit_tests", 0), check("lint", 2)] }), now);
    expect(f.lastCheck).toEqual({ name: "lint", passed: false, line: "lint failed" });
    expect(toJobView(job({ checks: [check("package_install", 0, null)] }), now).lastCheck?.name).toBe("package install");
    expect(toJobView(job(), now).lastCheck).toBeNull();
  });

  it("elapsed uses now while going and updated_at otherwise", () => {
    expect(toJobView(job({ state: "running" }), now).elapsed).toBe("3m 05s");
    expect(toJobView(job({ state: "approved" }), now).elapsed).toBe("10m 00s");
    expect(toJobView(job({ state: "queued" }), new Date("2026-01-01T00:00:45.000Z")).elapsed).toBe("45s");
    expect(toJobView(job({ state: "running" }), new Date("2026-01-01T01:02:30.000Z")).elapsed).toBe("1h 02m");
  });
});

describe("questions", () => {
  const questions = [
    { text: "Q0", options: [{ label: "a", suggested: false }, { label: "b", suggested: true }] },
    { text: "Q1", options: [{ label: "c", suggested: true }, { label: "d", suggested: false }] },
  ];

  it("pendingQuestions marks suggested and omits answered", () => {
    const j = job({ state: "waiting_for_you", waiting_for: "answers", questions });
    const p = pendingQuestions(j);
    expect(p.length).toBe(2);
    expect(p[0]).toEqual({
      index: 0, text: "Q0",
      options: [{ index: 0, label: "a", suggested: false }, { index: 1, label: "b", suggested: true }],
    });
    const some = pendingQuestions({ ...j, answers: [{ question: 0, option: 1, at: "x" }] });
    expect(some.map((q) => q.index)).toEqual([1]);
    expect(pendingQuestions(job({ questions }))).toEqual([]);
  });

  it("answer shapes", () => {
    expect(answerFromTap(1, 2)).toEqual({ question: 1, option: 2 });
    expect(answerFromText(0, "  hi ")).toEqual({ question: 0, text: "hi" });
    expect(answerFromText(0, "   ")).toBeNull();
  });

  it("submitAnswers sends exactly those answers, once all pending are answered", async () => {
    const seen: unknown[][] = [];
    const client = { answerJob: async (...a: unknown[]) => { seen.push(a); return job(); } };
    const answers = [answerFromTap(0, 1), answerFromText(1, "x")!];
    const short = await submitAnswers(client, "j1", [answers[0]], [0, 1]);
    expect(short.ok).toBe(false);
    expect(seen.length).toBe(0);
    const r = await submitAnswers(client, "j1", answers, [0, 1]);
    expect(r.ok).toBe(true);
    expect(seen).toEqual([["j1", answers]]);
  });

  it("submitAnswers maps errors", async () => {
    const client = { answerJob: async () => { throw new ServerError("invalid_answers"); } };
    const r = await submitAnswers(client, "j1", [answerFromTap(0, 0)], [0]);
    expect(r).toEqual({ ok: false, message: describeError(new ServerError("invalid_answers")) });
  });
});

describe("scenario approval", () => {
  const proposal = (n: number, decision: JobView["proposals"][number]["decision"]) => ({
    n, at: "x", feature: "f", decision,
    plain_text: { text: "t", steps: [{ keyword: "Given", text: "a page", new: false }, { keyword: "Then", text: "a footer", new: true }] },
  });

  it("pendingProposal lines with new labels", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [proposal(1, { kind: "rejected", at: "x", note: "n" }), proposal(2, null)],
    });
    expect(pendingProposal(j)).toEqual({
      n: 2,
      lines: [
        { text: "Given a page", isNew: false, label: "" },
        { text: "Then a footer", isNew: true, label: "new" },
      ],
    });
    expect(pendingProposal(job({ proposals: [proposal(1, null)] }))).toBeNull();
  });

  const labelled = (
    scenarios: Array<{ name: string; label?: "new" | "keeps_working"; given: number; when: number; then: number }>,
    steps: Array<{ keyword: string; text: string; new: boolean }>
  ) =>
    job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{
        ...proposal(1, null),
        plain_text: { text: "t", steps },
        proposal: {
          scenarios: scenarios.map((sc) => ({
            name: sc.name, ...(sc.label ? { label: sc.label } : {}),
            given: Array(sc.given).fill({}), when: Array(sc.when).fill({}), then: Array(sc.then).fill({}),
          })),
        },
      }],
    });
  const twoSteps = [{ keyword: "Given", text: "a page", new: false }, { keyword: "Then", text: "a footer", new: true }];

  it("M51n-AC3: each scenario shows a heading with new / keeps working and its steps beneath it", () => {
    const steps = [...twoSteps, { keyword: "Given", text: "a header", new: false }, { keyword: "Then", text: "a title", new: false }];
    const j = labelled(
      [{ name: "Footer shows", label: "new", given: 1, when: 0, then: 1 }, { name: "Header stays", label: "keeps_working", given: 1, when: 0, then: 1 }],
      steps
    );
    const texts = pendingProposal(j)!.lines.map((l) => l.text);
    expect(texts).toEqual([
      "Scenario: Footer shows \u2014 new", "Given a page", "Then a footer",
      "Scenario: Header stays \u2014 keeps working", "Given a header", "Then a title",
    ]);
    expect(texts.join("\n")).not.toContain("keeps_working");
  });

  it("M51n-AC3: a proposal from an older server with no labels shows new", () => {
    const j = labelled([{ name: "Footer shows", given: 1, when: 0, then: 1 }], twoSteps);
    expect(pendingProposal(j)!.lines[0]!.text).toBe("Scenario: Footer shows \u2014 new");
  });

  it("M51n-AC3: counts that do not add up fall back to the headings then the flat steps", () => {
    const j = labelled(
      [{ name: "Footer shows", label: "new", given: 1, when: 0, then: 1 }, { name: "Header stays", label: "keeps_working", given: 3, when: 0, then: 3 }],
      twoSteps
    );
    expect(pendingProposal(j)!.lines.map((l) => l.text)).toEqual([
      "Scenario: Footer shows \u2014 new", "Scenario: Header stays \u2014 keeps working", "Given a page", "Then a footer",
    ]);
  });

  it("M51n-AC3: the sign-off model's scenario lines include the label in plain words", () => {
    const m = toSignOffView({
      branch: "b", base_commit: "a", head_commit: "b", checks: [], files: [],
      scenarios: [
        { name: "Footer shows", label: "new", result: "passed" },
        { name: "Header stays", label: "keeps_working", result: "failed" },
        { name: "Old record", result: "passed" },
      ],
    });
    expect(m.scenarios.map((s) => s.line)).toEqual([
      "Footer shows (new) \u2014 passed", "Header stays (keeps working) \u2014 failed", "Old record (new) \u2014 passed",
    ]);
  });

  it("M51p-AC2: a proposal with review_objection shows the heading and each scenario: reason line", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{
        ...proposal(1, null),
        review_objection: {
          reasons: [
            { scenario: "Footer shows", reason: "the footer is never checked" },
            { scenario: "Header stays", reason: "no step names the header" },
          ],
        },
      }],
    });
    expect(reviewObjection(j)).toEqual({
      heading: "The reviewer still objects:",
      lines: [
        "Footer shows: the footer is never checked",
        "Header stays: no step names the header",
      ],
    });
  });

  it("M51p-AC2: a proposal without review_objection shows nothing", () => {
    const j = job({ state: "waiting_for_you", waiting_for: "approval", proposals: [proposal(1, null)] });
    expect(reviewObjection(j)).toBeNull();
  });

  it("M51p-AC2: an objection on an already decided proposal shows nothing", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{ ...proposal(1, { kind: "rejected", at: "x", note: "no" }), review_objection: { reasons: [{ scenario: "A", reason: "B" }] } }],
    });
    expect(reviewObjection(j)).toBeNull();
  });

  it("M51zzb-AC1: an open proposal with sent_back shows the heading and each scenario: reason line", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{
        ...proposal(1, null),
        sent_back: {
          reasons: [
            { scenario: "Footer shows", sign: "new_passed", reason: "the footer check passes without the change" },
            { scenario: "Header stays", sign: "keeps_working_failed", reason: "the header check now fails" },
          ],
          output: "raw red-gate output",
        },
      }],
    });
    expect(sentBackNote(j)).toEqual({
      heading: "The checks were sent back and proposed again:",
      lines: [
        "Footer shows: the footer check passes without the change",
        "Header stays: the header check now fails",
      ],
    });
  });

  it("M51zzb-AC1: a proposal without sent_back shows nothing", () => {
    const j = job({ state: "waiting_for_you", waiting_for: "approval", proposals: [proposal(1, null)] });
    expect(sentBackNote(j)).toBeNull();
  });

  it("M51zzb-AC1: a sent_back on an already decided proposal shows nothing", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{
        ...proposal(1, { kind: "rejected", at: "x", note: "no" }),
        sent_back: { reasons: [{ scenario: "A", sign: "new_passed", reason: "B" }], output: "" },
      }],
    });
    expect(sentBackNote(j)).toBeNull();
  });

  it("M51zzb-AC1: a job with both review_objection and sent_back keeps the review objection model unchanged", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{
        ...proposal(1, null),
        review_objection: { reasons: [{ scenario: "Footer shows", reason: "the footer is never checked" }] },
        sent_back: { reasons: [{ scenario: "Header stays", sign: "new_passed", reason: "the header check passes" }], output: "" },
      }],
    });
    expect(reviewObjection(j)).toEqual({
      heading: "The reviewer still objects:",
      lines: ["Footer shows: the footer is never checked"],
    });
    expect(sentBackNote(j)).toEqual({
      heading: "The checks were sent back and proposed again:",
      lines: ["Header stays: the header check passes"],
    });
  });

  it("M51zzq-AC3: a job without locked_check_send_backs shows nothing", () => {
    expect(lockedCheckSentBackNote(job())).toBeNull();
  });

  it("M51zzq-AC3: an empty locked_check_send_backs shows nothing", () => {
    expect(lockedCheckSentBackNote({ ...job(), locked_check_send_backs: [] })).toBeNull();
  });

  it("M51zzq-AC3: one send-back shows the heading and its reason line alone", () => {
    expect(lockedCheckSentBackNote({ ...job(), locked_check_send_backs: [lockedSendBack("Footer shows", "the footer check passes without the change")] })).toEqual({
      heading: "The checks were sent back to be rewritten:",
      lines: ["the footer check passes without the change"],
    });
  });

  it("M51zzq-AC3: two send-backs show both reason lines, oldest first", () => {
    expect(lockedCheckSentBackNote({
      ...job(),
      locked_check_send_backs: [
        lockedSendBack("Footer shows", "the footer check fails"),
        lockedSendBack("Header stays", "the header check now fails"),
      ],
    })).toEqual({
      heading: "The checks were sent back to be rewritten:",
      lines: ["the footer check fails", "the header check now fails"],
    });
  });

  it("approve and reject call the client; reject needs a note", async () => {
    const calls: unknown[][] = [];
    const client = {
      approveJob: async (...a: unknown[]) => { calls.push(["approve", ...a]); return job(); },
      rejectJob: async (...a: unknown[]) => { calls.push(["reject", ...a]); return job(); },
    };
    expect((await approve(client, "j1")).ok).toBe(true);
    const blank = await reject(client, "j1", "   ");
    expect(blank.ok).toBe(false);
    expect(calls).toEqual([["approve", "j1"]]);
    expect((await reject(client, "j1", " change it ")).ok).toBe(true);
    expect(calls[1]).toEqual(["reject", "j1", "change it"]);
  });
});

describe("M63ze untestable note (FR131)", () => {
  const proposal = (decision: JobView["proposals"][number]["decision"]) => ({
    n: 1, at: "x", feature: "f", decision,
    plain_text: { text: "t", steps: [] },
  });

  it("M63ze-AC4: an open proposal carrying untestable_note shows the note as heading and the reasons as lines", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{
        ...proposal(null),
        untestable_note: {
          note: "These checks were sent back and rewritten because tests could not be written for them.",
          reasons: ["attempt 1: red gate failed - the footer test passed before the change"],
        },
      }],
    });
    expect(untestableNote(j)).toEqual({
      heading: "These checks were sent back and rewritten because tests could not be written for them.",
      lines: ["attempt 1: red gate failed - the footer test passed before the change"],
    });
  });

  it("M63ze-AC4: an open proposal without untestable_note shows nothing", () => {
    const j = job({ state: "waiting_for_you", waiting_for: "approval", proposals: [proposal(null)] });
    expect(untestableNote(j)).toBeNull();
  });

  it("M63ze-AC4: a job with no open proposal shows nothing", () => {
    const j = job({
      state: "waiting_for_you", waiting_for: "approval",
      proposals: [{
        ...proposal({ kind: "rejected", at: "x", note: "no" }),
        untestable_note: { note: "n", reasons: ["r"] },
      }],
    });
    expect(untestableNote(j)).toBeNull();
    expect(untestableNote(job({ proposals: [] }))).toBeNull();
  });
});

describe("cancel and run queue", () => {
  it("canCancel", () => {
    expect(canCancel(job({ state: "queued" }))).toBe(true);
    expect(canCancel(job({ state: "clarifying" }))).toBe(true);
    expect(canCancel(job({ state: "waiting_for_you" }))).toBe(true);
    expect(canCancel(job({ state: "running" }))).toBe(false);
    expect(canCancel(job({ state: "approved" }))).toBe(false);
  });

  it("cancel and runQueue call the client", async () => {
    const calls: unknown[][] = [];
    const c = { cancelJob: async (...a: unknown[]) => { calls.push(["cancel", ...a]); return job(); } };
    expect((await cancel(c, "j1")).ok).toBe(true);
    const q = { runQueue: async () => { calls.push(["run"]); return { queue_mode: "run_on_my_word" as const, started: "j1", queued: [] }; } };
    const r = await runQueue(q);
    expect(r.ok).toBe(true);
    expect(calls).toEqual([["cancel", "j1"], ["run"]]);
    const bad = await cancel({ cancelJob: async () => { throw new ServerError("wrong_state"); } }, "j1");
    expect(bad.ok).toBe(false);
  });

  it("showRunQueue", () => {
    expect(showRunQueue("run_on_my_word")).toBe(true);
    expect(showRunQueue("start_at_once")).toBe(false);
  });
});

describe("createJobPoller", () => {
  function fakeTimers() {
    const pending = new Map<number, { fn: () => void; ms: number }>();
    let id = 0;
    return {
      pending,
      timers: {
        setTimeout: ((fn: () => void, ms: number) => { pending.set(++id, { fn, ms }); return id; }) as unknown as typeof setTimeout,
        clearTimeout: ((h: number) => { pending.delete(h); }) as unknown as typeof clearTimeout,
      },
      fire() { const [k, t] = [...pending.entries()][0]; pending.delete(k); t.fn(); },
    };
  }
  const flush = () => new Promise((r) => setTimeout(r, 0));

  it("loads at once, then after the interval, delivering changes", async () => {
    const ft = fakeTimers();
    let n = 0;
    const got: unknown[] = [];
    const p = createJobPoller({
      load: async () => ++n,
      onUpdate: (r) => got.push(r),
      intervalMs: 2000,
      timers: ft.timers,
    });
    p.start();
    await flush();
    expect(n).toBe(1);
    expect([...ft.pending.values()].map((t) => t.ms)).toEqual([2000]);
    expect(n).toBe(1);
    ft.fire();
    await flush();
    expect(n).toBe(2);
    expect(got).toEqual([{ ok: true, value: 1 }, { ok: true, value: 2 }]);
  });

  it("does not schedule while a load is in flight; stop drops a late result", async () => {
    const ft = fakeTimers();
    let release!: (v: number) => void;
    const got: unknown[] = [];
    let loads = 0;
    const p = createJobPoller({
      load: () => { loads++; return new Promise<number>((r) => { release = r; }); },
      onUpdate: (r) => got.push(r),
      timers: ft.timers,
    });
    p.start();
    expect(loads).toBe(1);
    expect(ft.pending.size).toBe(0);
    p.stop();
    release(7);
    await flush();
    expect(got).toEqual([]);
    expect(ft.pending.size).toBe(0);
    expect(loads).toBe(1);
  });

  it("stop cancels the pending timer", async () => {
    const ft = fakeTimers();
    let loads = 0;
    const p = createJobPoller({ load: async () => ++loads, onUpdate: () => {}, timers: ft.timers });
    p.start();
    await flush();
    expect(ft.pending.size).toBe(1);
    p.stop();
    expect(ft.pending.size).toBe(0);
    expect(loads).toBe(1);
  });

  it("a failure is delivered and polling continues", async () => {
    const ft = fakeTimers();
    let n = 0;
    const got: unknown[] = [];
    const p = createJobPoller({
      load: async () => { if (++n === 1) throw new ServerError("job_not_found"); return n; },
      onUpdate: (r) => got.push(r),
      timers: ft.timers,
    });
    p.start();
    await flush();
    expect(got[0]).toEqual({ ok: false, message: describeError(new ServerError("job_not_found")) });
    expect(ft.pending.size).toBe(1);
    ft.fire();
    await flush();
    expect(got[1]).toEqual({ ok: true, value: 2 });
  });
});

const pkgReq = (over: Partial<JobPackageRequest> = {}): JobPackageRequest => ({
  n: 1, at: "2026-01-01T00:02:00.000Z", task: 0, registry: "npm", package: "left-pad", version: "1.3.0",
  reason: "pads strings", decision: null, install: null, ...over,
});

describe("package requests", () => {
  it("shows the pending request in plain words", () => {
    const j = job({ waiting_for: "package", package_requests: [pkgReq({ n: 1, decision: { kind: "allow", at: "x" } }), pkgReq({ n: 2, registry: "pypi", package: "requests", version: "2.0", reason: "http" })] });
    expect(pendingPackage(j)).toEqual({ package: "requests", version: "2.0", registry: "PyPI", reason: "http" });
    expect(pendingPackage(job({ waiting_for: "package", package_requests: [pkgReq()] }))?.registry).toBe("npm");
  });
  it("is null when not waiting for a package", () => {
    expect(pendingPackage(job({ package_requests: [pkgReq()] }))).toBeNull();
    expect(pendingPackage(job({ waiting_for: "package" }))).toBeNull();
  });
  it("is null for a request that was added automatically, even when waiting for a package", () => {
    const j = job({ waiting_for: "package", package_requests: [pkgReq({ decision: { kind: "auto_allowed", at: "x" } })] });
    expect(pendingPackage(j)).toBeNull();
  });
  it("autoAddedPackages is null when there are no requests", () => {
    expect(autoAddedPackages(job())).toBeNull();
    expect(autoAddedPackages(job({ package_requests: [] }))).toBeNull();
  });
  it("autoAddedPackages is null when every request was answered by the owner", () => {
    const j = job({
      package_requests: [
        pkgReq({ n: 1, decision: { kind: "allow", at: "x" } }),
        pkgReq({ n: 2, package: "requests", decision: { kind: "refuse", at: "x" } }),
        pkgReq({ n: 3, package: "chalk", decision: { kind: "unanswered", at: "x" } }),
      ],
    });
    expect(autoAddedPackages(j)).toBeNull();
  });
  it("autoAddedPackages lists the auto-added requests in order and skips the others", () => {
    const j = job({
      package_requests: [
        pkgReq({ n: 1, package: "left-pad", version: "1.3.0", decision: { kind: "auto_allowed", at: "x" } }),
        pkgReq({ n: 2, package: "requests", version: "2.0", decision: { kind: "allow", at: "x" } }),
        pkgReq({ n: 3, registry: "pypi", package: "react", version: "18.2.0", decision: { kind: "auto_allowed", at: "x" } }),
      ],
    });
    expect(autoAddedPackages(j)).toBe("Added automatically: left-pad 1.3.0, react 18.2.0");
  });
  it("allow and refuse call the client and return the job", async () => {
    const calls: string[] = [];
    const j = job({ state: "running" });
    const client = {
      allowPackage: async (id: string) => { calls.push(`allow ${id}`); return j; },
      refusePackage: async (id: string) => { calls.push(`refuse ${id}`); return j; },
    };
    expect(await allowPackage(client, "j1")).toEqual({ ok: true, job: j });
    expect(await refusePackage(client, "j1")).toEqual({ ok: true, job: j });
    expect(calls).toEqual(["allow j1", "refuse j1"]);
  });
  it("turns a failure into a message", async () => {
    const err = new ServerError("wrong_state");
    const r = await allowPackage({ allowPackage: async () => { throw err; } }, "j1");
    expect(r).toEqual({ ok: false, message: describeError(err) });
  });
});

describe("task question (FR256)", () => {
  const taskQ = (over: Partial<NonNullable<JobView["task_question"]>> = {}) => ({
    at: "2026-01-01T00:05:00.000Z",
    task: 0,
    question: "Which CSS framework?",
    options: ["Tailwind v3", "Plain CSS"],
    decision: null,
    ...over,
  });
  const waitingQ = (over: Partial<JobView> = {}) =>
    job({ state: "waiting_for_you", waiting_for: "task_question", task_question: taskQ(), ...over });

  it("pendingTaskQuestion gives the card data for a waiting, undecided question, with the task numbered from 1", () => {
    expect(pendingTaskQuestion(waitingQ())).toEqual({
      taskNumber: 1,
      question: "Which CSS framework?",
      askedAt: "2026-01-01T00:05:00.000Z",
      options: ["Tailwind v3", "Plain CSS"],
    });
    expect(pendingTaskQuestion(waitingQ({ task_question: taskQ({ task: 2 }) }))?.taskNumber).toBe(3);
  });
  it("pendingTaskQuestion is null once the question is decided, chosen or unanswered", () => {
    const chosen = { kind: "chosen" as const, at: "x", choice: 0, option: "Tailwind v3" };
    expect(pendingTaskQuestion(waitingQ({ task_question: taskQ({ decision: chosen }) }))).toBeNull();
    expect(pendingTaskQuestion(waitingQ({ task_question: taskQ({ decision: { kind: "unanswered", at: "x" } }) }))).toBeNull();
  });
  it("pendingTaskQuestion is null when waiting for something else, or when there is no question", () => {
    expect(pendingTaskQuestion(waitingQ({ waiting_for: "package" }))).toBeNull();
    expect(pendingTaskQuestion(waitingQ({ state: "running" }))).toBeNull();
    expect(pendingTaskQuestion(job({ state: "waiting_for_you", waiting_for: "task_question" }))).toBeNull();
    expect(pendingTaskQuestion(waitingQ({ task_question: null }))).toBeNull();
  });
  it("answerTaskQuestion passes the choice and confirm to the client and returns the job", async () => {
    const calls: unknown[][] = [];
    const j = waitingQ();
    const client = {
      answerTaskQuestion: async (...args: unknown[]) => { calls.push(args); return j; },
    };
    expect(await answerTaskQuestion(client, "j1", 1)).toEqual({ ok: true, job: j });
    expect(await answerTaskQuestion(client, "j1", 0, true)).toEqual({ ok: true, job: j });
    expect(calls).toEqual([["j1", 1, undefined], ["j1", 0, true]]);
  });
  it("answerTaskQuestion maps confirmation_required to needsConfirm", async () => {
    const err = new ServerError("confirmation_required");
    const r = await answerTaskQuestion({ answerTaskQuestion: async () => { throw err; } }, "j1", 0);
    expect(r).toEqual({ ok: false, needsConfirm: true, message: describeError(err) });
  });
  it("answerTaskQuestion maps a wrong_state refusal to a plain message with the server's words", async () => {
    const err = new ServerError("wrong_state", "The job is running; it is not waiting for a question.");
    const r = await answerTaskQuestion({ answerTaskQuestion: async () => { throw err; } }, "j1", 0);
    expect(r.ok).toBe(false);
    expect("needsConfirm" in r).toBe(false);
    expect(r).toEqual({ ok: false, message: describeError(err) });
    expect((r as { message: string }).message).toContain("The job is running");
  });
  it("sendTaskAnswer returns the new job on success and does not reload", async () => {
    const j = waitingQ();
    let gets = 0;
    const client = { answerTaskQuestion: async () => j, getJob: async () => { gets++; return j; } };
    expect(await sendTaskAnswer(client, "j1", 1)).toEqual({ ok: true, job: j });
    expect(gets).toBe(0);
  });
  it("sendTaskAnswer returns needsConfirm unchanged without reloading", async () => {
    const err = new ServerError("confirmation_required");
    let gets = 0;
    const client = { answerTaskQuestion: async () => { throw err; }, getJob: async () => { gets++; return waitingQ(); } };
    expect(await sendTaskAnswer(client, "j1", 0)).toEqual({ ok: false, needsConfirm: true, message: describeError(err) });
    expect(gets).toBe(0);
  });
  it("sendTaskAnswer on a 409 wrong_state gives the server's message and the reloaded job", async () => {
    const err = new ServerError("wrong_state", "The job is running; it is not waiting for a question.");
    const fresh = job({ state: "running" });
    const client = { answerTaskQuestion: async () => { throw err; }, getJob: async () => fresh };
    const r = await sendTaskAnswer(client, "j1", 0);
    expect(r).toEqual({ ok: false, message: describeError(err), job: fresh });
    expect((r as { message: string }).message).toContain("The job is running");
  });
  it("sendTaskAnswer on a 400 invalid_request gives the server's message and the reloaded job", async () => {
    const err = new ServerError("invalid_request", "That option does not exist.");
    const fresh = waitingQ();
    const client = { answerTaskQuestion: async () => { throw err; }, getJob: async () => fresh };
    expect(await sendTaskAnswer(client, "j1", 9)).toEqual({ ok: false, message: describeError(err), job: fresh });
  });
  it("sendTaskAnswer keeps the send's message when the reload fails or the job is deleted", async () => {
    const err = new ServerError("wrong_state", "Not waiting.");
    const failing = { answerTaskQuestion: async () => { throw err; }, getJob: async () => { throw new Error("offline"); } };
    expect(await sendTaskAnswer(failing, "j1", 0)).toEqual({ ok: false, message: describeError(err) });
    const gone = { answerTaskQuestion: async () => { throw err; }, getJob: async () => { throw new ServerError("job_deleted"); } };
    expect(await sendTaskAnswer(gone, "j1", 0)).toEqual({ ok: false, message: describeError(err) });
    const marked = { answerTaskQuestion: async () => { throw err; }, getJob: async () => job({ deleted_at: "2026-01-01T00:00:00.000Z" }) };
    expect(await sendTaskAnswer(marked, "j1", 0)).toEqual({ ok: false, message: describeError(err) });
  });
  it("the list and the job view say 'Waiting for you: a question' for a task question, and plain 'Waiting for you' otherwise", () => {
    const now = new Date("2026-01-01T00:20:00.000Z");
    const pkg = job({ state: "waiting_for_you", waiting_for: "package" });
    expect(toJobRows([waitingQ()])[0]!.stateLabel).toBe("Waiting for you: a question");
    expect(toJobRows([pkg])[0]!.stateLabel).toBe("Waiting for you");
    expect(toJobView(waitingQ(), now).stateLabel).toBe("Waiting for you: a question");
    expect(toJobView(pkg, now).stateLabel).toBe("Waiting for you");
  });
});

describe("jobActions", () => {
  const acts = (state: JobState) => jobActions(job({ state }));
  it("matches what the server accepts", () => {
    expect(acts("running")).toEqual({ stop: true, resume: false, throwAway: false, sendBack: false });
    expect(acts("stopped")).toEqual({ stop: false, resume: true, throwAway: true, sendBack: false });
    expect(acts("interrupted")).toEqual({ stop: false, resume: true, throwAway: true, sendBack: false });
    expect(acts("stuck")).toEqual({ stop: false, resume: false, throwAway: true, sendBack: true });
    expect(acts("ready_for_sign_off")).toEqual({ stop: false, resume: false, throwAway: true, sendBack: true });
    for (const s of ["approved", "queued", "clarifying", "waiting_for_you", "not_agreed", "thrown_away"] as JobState[]) {
      expect(acts(s)).toEqual({ stop: false, resume: false, throwAway: false, sendBack: false });
    }
  });
});

describe("stuckView", () => {
  it("gives the failing check, trimmed output and what was tried", () => {
    const j = job({ state: "stuck", stuck: { reason: "r", failing_check: "unit_tests", output: "  boom\n", steps_tried: ["a", "b"] } });
    expect(stuckView(j)).toEqual({ failingCheck: "unit tests", output: "boom", tried: ["a", "b"] });
  });
  it("copes with no failing check and is null when not stuck", () => {
    const j = job({ state: "stuck", stuck: { reason: "gave up", failing_check: null, output: "", steps_tried: [] } });
    expect(stuckView(j)?.tried).toEqual([]);
    expect(stuckView(job({ state: "running", stuck: null }))).toBeNull();
    expect(stuckView(job({ state: "stuck" }))).toBeNull();
  });
});

describe("job actions as results", () => {
  const stoppedJob = job({ state: "stopped" });
  it("stop and resume return the job", async () => {
    const calls: unknown[][] = [];
    const client = {
      stopJob: async (id: string) => { calls.push(["stop", id]); return stoppedJob; },
      resumeJob: async (id: string, c?: boolean) => { calls.push(["resume", id, c]); return job(); },
    };
    const s = await stop(client, "j1");
    expect(s).toEqual({ ok: true, job: stoppedJob });
    if (s.ok) expect(JOB_STATE_LABELS[s.job.state]).toBe("Stopped");
    expect(await resume(client, "j1")).toEqual({ ok: true, job: job() });
    await resume(client, "j1", true);
    expect(calls).toEqual([["stop", "j1"], ["resume", "j1", undefined], ["resume", "j1", true]]);
  });
  it("sendBack trims the note and refuses a blank one without calling the client", async () => {
    const calls: unknown[][] = [];
    const client = { sendBackJob: async (id: string, n: string, c?: boolean) => { calls.push([id, n, c]); return job(); } };
    const blank = await sendBack(client, "j1", "   ");
    expect(blank.ok).toBe(false);
    expect(calls).toEqual([]);
    expect(await sendBack(client, "j1", "  fix it ")).toEqual({ ok: true, job: job() });
    expect(calls).toEqual([["j1", "fix it", undefined]]);
  });
  it("a reply in progress asks to confirm", async () => {
    const err = new ServerError("confirmation_required");
    const r = await stop({ stopJob: async () => { throw err; } }, "j1");
    expect(r).toEqual({ ok: false, message: describeError(err) });
    const r2 = await resume({ resumeJob: async () => { throw err; } }, "j1");
    expect(r2).toEqual({ ok: false, needsConfirm: true, message: describeError(err) });
    const r3 = await sendBack({ sendBackJob: async () => { throw err; } }, "j1", "x");
    expect(r3).toMatchObject({ ok: false, needsConfirm: true });
  });
  it("throw away is a prompt, then confirmThrowAway with confirm true", async () => {
    const prompt = throwAwayPrompt(job({ state: "stuck" }));
    expect(prompt.length).toBeGreaterThan(10);
    expect(prompt.toLowerCase()).toContain("branch");
    const calls: unknown[][] = [];
    const client = { throwAwayJob: async (id: string, o: { confirm: true; confirmReply?: boolean }) => { calls.push([id, o]); return job({ state: "thrown_away" }); } };
    const r = await confirmThrowAway(client, "j1");
    expect(r.ok && JOB_STATE_LABELS[r.job.state]).toBe("Thrown away");
    await confirmThrowAway(client, "j1", true);
    expect(calls).toEqual([["j1", { confirm: true }], ["j1", { confirm: true, confirmReply: true }]]);
    const err = new ServerError("confirmation_required");
    const bad = await confirmThrowAway({ throwAwayJob: async () => { throw err; } }, "j1");
    expect(bad).toMatchObject({ ok: false, needsConfirm: true });
  });
});

describe("sign-off", () => {
  const view: SignOffView = {
    branch: "ken/j1", base_commit: "a", head_commit: "b",
    scenarios: [{ name: "Footer shows", result: "passed" }, { name: "Footer hides", result: "failed" }],
    checks: [{ at: "x", task: null, check: "lint", command: "bun lint", exit_status: 0, output: "" }, { at: "x", task: null, check: "unit_tests", command: "bun test", exit_status: 1, output: "" }],
    files: [{ path: "a.ts", added: 12, removed: 3, sha256: "s", diff: "diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1,2 +1,2 @@\n ctx\n-old\n+new" }],
  };
  it("toSignOffView shapes scenarios, checks and files", () => {
    const m = toSignOffView(view);
    expect(m.scenarios.map((s) => [s.name, s.passed])).toEqual([["Footer shows", true], ["Footer hides", false]]);
    expect(m.scenarios[0]!.line).toContain("passed");
    expect(m.scenarios[1]!.line).toContain("failed");
    expect(m.checks.map((c) => [c.command, c.exitStatus])).toEqual([["bun lint", 0], ["bun test", 1]]);
    expect(m.checks[1]!.line).toContain("bun test");
    expect(m.files[0]!.line).toBe("+12 \u22123");
    expect(m.files[0]!.diffLines.map((d) => d.kind)).toEqual(["header", "header", "header", "header", "context", "remove", "add"]);
    expect(m.files[0]!.diffLines[5]).toEqual({ text: "-old", kind: "remove" });
  });
  it("loadSignOff and approveSignOff", async () => {
    expect(await loadSignOff({ getSignOff: async () => view }, "j1")).toEqual({ ok: true, signOff: view });
    const bad = new ServerError("wrong_state");
    expect(await loadSignOff({ getSignOff: async () => { throw bad; } }, "j1")).toEqual({ ok: false, message: describeError(bad) });
    const approved = { ...job({ state: "approved" }), branch: "ken/j1" };
    const r = await approveSignOff({ approveSignOff: async () => approved }, "j1");
    expect(r.ok && r.branch).toBe("ken/j1");
    expect(r.ok && r.job.state).toBe("approved");
  });
});

describe("source", () => {
  it("imports neither the store nor react-native", () => {
    const src = readFileSync(join(import.meta.dir, "jobsScreen.ts"), "utf8");
    expect(src).not.toMatch(/from\s+["'][^"']*store/);
    expect(src).not.toMatch(/react-native/);
  });
});

const libReq = (over: Partial<JobLibraryStepRequest> = {}): JobLibraryStepRequest => ({
  n: 1, at: "2026-01-01T00:03:00.000Z", attempt: 1, step: "Given a user", pattern: "a user", where: "features/steps/user.ts",
  reason: "the old step cannot take a name", old_code: "old()", new_code: "new()", decision: null, ...over,
});

describe("library step replacement requests (FR84)", () => {
  it("M51zo-AC1: pendingLibraryStep returns the sentence, where, reason and both codes", () => {
    const j = job({ waiting_for: "library_step", library_step_requests: [libReq({ n: 1, decision: { kind: "allow", at: "x" } }), libReq({ n: 2 })] });
    expect(pendingLibraryStep(j)).toEqual({
      step: "Given a user", where: "features/steps/user.ts", reason: "the old step cannot take a name", oldCode: "old()", newCode: "new()",
    });
  });
  it("M51zo-AC1: pendingLibraryStep is null when waiting for something else, the list is empty, or the last has a decision", () => {
    expect(pendingLibraryStep(job({ waiting_for: "package", library_step_requests: [libReq()] }))).toBeNull();
    expect(pendingLibraryStep(job({ library_step_requests: [libReq()] }))).toBeNull();
    expect(pendingLibraryStep(job({ waiting_for: "library_step" }))).toBeNull();
    expect(pendingLibraryStep(job({ waiting_for: "library_step", library_step_requests: [] }))).toBeNull();
    expect(pendingLibraryStep(job({ waiting_for: "library_step", library_step_requests: [libReq({ decision: { kind: "refuse", at: "x" } })] }))).toBeNull();
  });
  it("M51zo-AC1: libraryStepCode hides both codes when folded and gives them when unfolded", () => {
    const req = pendingLibraryStep(job({ waiting_for: "library_step", library_step_requests: [libReq()] }))!;
    expect(libraryStepCode(req, false)).toBeNull();
    expect(libraryStepCode(req, true)).toEqual({ oldCode: "old()", newCode: "new()" });
  });
  it("M51zo-AC2: allowLibraryStep and refuseLibraryStep call the client with the job id and confirm", async () => {
    const calls: string[] = [];
    const j = job({ state: "running" });
    const client = {
      allowLibraryStep: async (id: string, c?: boolean) => { calls.push(`allow ${id} ${c}`); return j; },
      refuseLibraryStep: async (id: string, c?: boolean) => { calls.push(`refuse ${id} ${c}`); return j; },
    };
    expect(await allowLibraryStep(client, "j1", true)).toEqual({ ok: true, job: j });
    expect(await refuseLibraryStep(client, "j2")).toEqual({ ok: true, job: j });
    expect(calls).toEqual(["allow j1 true", "refuse j2 undefined"]);
  });
  it("M51zo-AC2: a failure becomes a message, and a confirmation request is flagged", async () => {
    const err = new ServerError("wrong_state");
    expect(await allowLibraryStep({ allowLibraryStep: async () => { throw err; } }, "j1")).toEqual({ ok: false, message: describeError(err) });
    const r = await refuseLibraryStep({ refuseLibraryStep: async () => { throw new ServerError("confirmation_required"); } }, "j1");
    expect(r.ok).toBe(false);
    expect("needsConfirm" in r && r.needsConfirm).toBe(true);
  });
  it("M51zo-AC2: the package request is unaffected and the two never cross", () => {
    const pj = job({ waiting_for: "package", package_requests: [pkgReq()], library_step_requests: [libReq()] });
    expect(pendingPackage(pj)?.package).toBe("left-pad");
    expect(pendingLibraryStep(pj)).toBeNull();
    const lj = job({ waiting_for: "library_step", package_requests: [pkgReq()], library_step_requests: [libReq()] });
    expect(pendingPackage(lj)).toBeNull();
    expect(pendingLibraryStep(lj)).not.toBeNull();
  });
});

describe("can't-show card and carry on (FR257)", () => {
  const waiting = (waiting_for: string | null, over: Partial<JobView> = {}) =>
    job({ state: "waiting_for_you", waiting_for: waiting_for as JobView["waiting_for"], updated_at: "2026-02-02T02:02:02.000Z", ...over });
  const prop = (decision: JobView["proposals"][number]["decision"]) => ({
    n: 1, at: "x", feature: "f", decision,
    plain_text: { text: "t", steps: [{ keyword: "Given", text: "a page", new: false }] },
  });

  it("shows the card for an unknown value, raw, and can carry on", () => {
    expect(cantShowWait(waiting("something_new"))).toEqual({
      text: CANT_SHOW_WAIT_TEXT,
      waitingSince: "2026-02-02T02:02:02.000Z",
      waitingFor: "something_new",
      canCarryOn: true,
      canStop: false,
    });
    expect(CANT_SHOW_WAIT_TEXT).toBe("This job is waiting for an answer, but this version of the app doesn't know how to show it.");
  });
  it("a null waiting_for gives an empty waitingFor", () => {
    expect(cantShowWait(waiting(null))?.waitingFor).toBe("");
  });
  it("package: card with no request or a decided one; none when undecided", () => {
    expect(cantShowWait(waiting("package"))).not.toBeNull();
    expect(cantShowWait(waiting("package", { package_requests: [pkgReq({ decision: { kind: "allow", at: "x" } })] }))).not.toBeNull();
    expect(cantShowWait(waiting("package", { package_requests: [pkgReq()] }))).toBeNull();
  });
  it("library_step: card with no request or a decided one; none when undecided", () => {
    expect(cantShowWait(waiting("library_step"))).not.toBeNull();
    expect(cantShowWait(waiting("library_step", { library_step_requests: [libReq({ decision: { kind: "allow", at: "x" } })] }))).not.toBeNull();
    expect(cantShowWait(waiting("library_step", { library_step_requests: [libReq()] }))).toBeNull();
  });
  it("task_question: card when missing or decided; none when undecided", () => {
    const tq = (decision: unknown) => ({ at: "x", task: 0, question: "Q?", options: ["a", "b"], decision }) as unknown as JobView["task_question"];
    expect(cantShowWait(waiting("task_question"))).not.toBeNull();
    expect(cantShowWait(waiting("task_question", { task_question: tq({ kind: "answered", at: "x", choice: 0 }) }))).not.toBeNull();
    expect(cantShowWait(waiting("task_question", { task_question: tq(null) }))).toBeNull();
  });
  it("answers: card (cannot carry on) with no pending questions; none with a pending one", () => {
    expect(cantShowWait(waiting("answers"))).toMatchObject({ canCarryOn: false, waitingFor: "answers" });
    const withQ = waiting("answers", { questions: [{ text: "Which?", options: [{ label: "A", suggested: false }] }] as unknown as JobView["questions"] });
    expect(cantShowWait(withQ)).toBeNull();
  });
  it("approval: card (cannot carry on) with no pending proposal; none with one", () => {
    expect(cantShowWait(waiting("approval"))).toMatchObject({ canCarryOn: false });
    expect(cantShowWait(waiting("approval", { proposals: [prop(null)] }))).toBeNull();
  });
  it("is null when the job is not waiting for you", () => {
    expect(cantShowWait(job({ state: "running", waiting_for: "something_new" as JobView["waiting_for"] }))).toBeNull();
  });
  it("canStop follows actions.stop", () => {
    const acts = (stop: boolean) => ({ stop, resume: false, throw_away: false, send_back: false }) as unknown as JobView["actions"];
    expect(cantShowWait(waiting("x", { actions: acts(true) }))?.canStop).toBe(true);
    expect(cantShowWait(waiting("x", { actions: acts(false) }))?.canStop).toBe(false);
  });

  it("carryOn returns the job on success", async () => {
    const j = job({ state: "running" });
    const seen: unknown[] = [];
    const client = { carryOnJob: async (id: string, c?: boolean) => { seen.push([id, c]); return j; } };
    expect(await carryOn(client, "j1", true)).toEqual({ ok: true, job: j });
    expect(seen).toEqual([["j1", true]]);
  });
  it("carryOn asks for confirmation on confirmation_required", async () => {
    const err = new ServerError("confirmation_required");
    const r = await carryOn({ carryOnJob: async () => { throw err; } }, "j1");
    expect(r).toEqual({ ok: false, needsConfirm: true, message: describeError(err) });
  });
  it("carryOn turns a 409 wrong_state into the server's message", async () => {
    const err = new ServerError("wrong_state", "Nothing to carry on.");
    const r = await carryOn({ carryOnJob: async () => { throw err; } }, "j1");
    expect(r).toEqual({ ok: false, message: describeError(err) });
  });
});
