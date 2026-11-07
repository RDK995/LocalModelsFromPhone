import { describe, it, expect, afterAll } from "bun:test";
import { createHash } from "crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, setValidToken, type OllamaStateClient } from "./server";
import { createProject } from "../jobs/createProject";
import { STEP_OUTLINES_INTRO } from "../jobs/stepDefinitions";

const base = mkdtempSync(join(tmpdir(), "jobs-rg-py-"));
afterAll(() => rmSync(base, { recursive: true, force: true }), 60000);

const replies: string[] = [];
const requests: any[] = [];
const fakeOllama = {
  chat: (request: unknown) => {
    requests.push(request);
    const content = replies.shift() ?? "{}";
    return (async function* () {
      yield { message: { role: "assistant", content }, done: true };
    })();
  },
} as unknown as OllamaStateClient;

const configFile = join(base, "projects.json");
const jobsDir = join(base, "jobs");
const worktreesDir = join(base, "worktrees");
setValidToken("t");
const server = createServer({ ollama: fakeOllama, port: 0, projects: { configFile }, jobs: { scenarioReview: false, stepDefinitionReview: false, jobsDir, worktreesDir } });
afterAll(() => server.stop(true));
const url = (p: string) => `http://127.0.0.1:${server.port}${p}`;
const auth = { Authorization: "Bearer t", "Content-Type": "application/json" };
const post = (path: string, body?: unknown) =>
  fetch(url(path), { method: "POST", headers: auth, body: body === undefined ? undefined : JSON.stringify(body) });
const get = (path: string) => fetch(url(path), { headers: auth });

async function waitFor(id: string, state: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    if (job.state === state) return job;
    if (job.state === "stuck" || job.state === "failed")
      throw new Error(`job ${job.state}, wanted ${state}: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted ${state}`);
    await Bun.sleep(50);
  }
}

/**
 * M40a: a frozen job goes straight on to planning (unscripted replies are "{}", so it ends stuck at the plan).
 * Wait for the checks_frozen event and for that to settle, so it cannot take the next test's scripted replies.
 */
async function waitForFrozen(id: string): Promise<any> {
  const deadline = Date.now() + 240000;
  for (;;) {
    const job = (await (await get(`/v1/jobs/${id}`)).json()) as any;
    const frozen = job.events.some((e: any) => e.kind === "checks_frozen");
    if (frozen && job.state === "stuck") return job;
    if (job.state === "stuck") throw new Error(`job stuck before the checks were frozen: ${JSON.stringify(job.events)}`);
    if (Date.now() > deadline) throw new Error(`job stayed ${job.state}, wanted frozen checks`);
    await Bun.sleep(50);
  }
}

const library = (when: string) => ({ phrase: when, args: [] as string[] });
const name = (n: string) => ({ phrase: 'the name "{name}"', args: [n] });
const proposal = (given: unknown, when: unknown, then: unknown) =>
  JSON.stringify({ feature: "Greeting", scenarios: [{ name: "A scenario", given: [given], when: [when], then: [then] }] });
const greet = proposal(name("Alice"), library("I greet them"), { new_step: 'the greeting shouts "HELLO, ALICE!"' });
const soundOn = proposal({ new_step: "the sound system is on" }, library("I greet them"), {
  new_step: 'the greeting shouts "HELLO, ALICE!"',
});
const saySomething = proposal(name("Bob"), { new_step: "I say something" }, { new_step: "I should hear a response" });

// M51o: the step files now pass the project's lint and typecheck before the red gate, so each header imports only the behave names its file uses.
const header = (names: string) =>
  `from typing import Any\n\nfrom behave import ${names}  # pyright: ignore[reportUnknownVariableType]\n\n\n`;
const reply = (path: string, content: string) => JSON.stringify({ files: [{ path, content }] });
const GIVEN_OK = '@given("the sound system is on")\ndef step_sound(context: Any) -> None:\n    context.name = "Alice"\n\n\n';
const shoutThen = (body: string) =>
  `@then('the greeting shouts "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n${body}\n`;
const SAY_WHEN_OK = '@when("I say something")\ndef step_say(context: Any) -> None:\n    context.greeting = "Hello"\n\n\n';
const hearThen = (body: string) => `@then("I should hear a response")\ndef step_response(context: Any) -> None:\n${body}\n`;

const good = reply("features/steps/shout_steps.py", header("then") + shoutThen("    assert context.greeting == expected"));
const leavesUndefined = reply(
  "features/steps/other_steps.py",
  `${header("then")}@then("something unrelated")\ndef step_other(context: Any) -> None:\n    assert True\n`
);
// A decorator argument that is a variable, not a string literal, is not read by the step matching check, so it stays silent and the red gate reports "undefined".
const reachesGateUndefined = reply(
  "features/steps/other_steps.py",
  `${header("then")}UNRELATED = "something unrelated"\n\n\n@then(UNRELATED)\ndef step_other(context: Any) -> None:\n    assert True\n`
);
const pending = reply(
  "features/steps/job_steps.py",
  header("given, then") + GIVEN_OK + shoutThen("    assert True\n    raise NotImplementedError")
);
const throwingGiven = reply(
  "features/steps/job_steps.py",
  `${header("given, then")}@given("the sound system is on")\ndef step_sound(context: Any) -> None:\n    raise ValueError("no power")\n\n\n` +
    shoutThen("    raise AssertionError(\"expected failure\")")
);
const wontCompile = reply(
  "features/steps/job_steps.py",
  `${header("given, then")}broken: int = "not an int"\n\n\n` + GIVEN_OK + shoutThen("    assert broken == expected")
);
const throwingWhen = reply(
  "features/steps/job_steps.py",
  `${header("then, when")}@when("I say something")\ndef step_say(context: Any) -> None:\n    raise ValueError("cannot speak")\n\n\n` +
    hearThen("    raise AssertionError(\"expected failure\")")
);
const thenRaisesTypeError = reply(
  "features/steps/job_steps.py",
  header("then, when") + SAY_WHEN_OK + hearThen('    raise TypeError("not an assertion")')
);
const thenWithOnlyPrint = reply(
  "features/steps/job_steps.py",
  header("then, when") + SAY_WHEN_OK + hearThen("    print(context.greeting)")
);

// M51c: the example the step-definition request shows for the Python kit, copied verbatim.
const FAREWELL_STEPS = `import importlib
from typing import Any

from behave import then, when  # pyright: ignore[reportUnknownVariableType]


@when("I say farewell to them")
def step_farewell(context: Any) -> None:
    name = context.name  # read what this scenario's own Given steps set, outside the try
    try:
        farewell = getattr(importlib.import_module("kit.farewell"), "farewell")
        context.result = farewell(name)
    except Exception as error:  # only the new code's error is kept for the Then step
        context.result = error


@then('the farewell is "{expected}"')
def step_check(context: Any, expected: str) -> None:
    assert context.result == expected, f"expected {expected!r}, got {context.result!r}"
`;
const farewellProposal = proposal(name("Alice"), { new_step: "I say farewell to them" }, { new_step: 'the farewell is "Goodbye, Alice!"' });

let folder = "";
const gitIn = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  return new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
};
const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

/** FR131: these tests are about the stuck record, so the job is recorded as already sent back once for untestable checks; its first exhaustion of the 4 step-definition attempts makes it stuck. */
function alreadySentBackOnce(id: string): void {
  const file = join(base, "jobs", `${id}.json`);
  const stored = JSON.parse(readFileSync(file, "utf-8"));
  stored.proposals[0].untestable_sent_back = { at: new Date().toISOString(), reasons: [] };
  writeFileSync(file, JSON.stringify(stored));
}

/** Create a job, get its proposal approved, and script the step-definition replies. Returns the job id and the request index where step definitions begin. */
async function approved(proposalJson: string, stepReplies: string[]): Promise<{ id: string; from: number }> {
  replies.length = 0;
  replies.push(JSON.stringify({ questions: [] }), proposalJson);
  const job = (await (await post("/v1/jobs", { project: "demo", request: "greet someone loudly" })).json()) as any;
  await waitFor(job.id, "waiting_for_you");
  replies.push(...stepReplies);
  const from = requests.length;
  alreadySentBackOnce(job.id);
  expect((await post(`/v1/jobs/${job.id}/approve`)).status).toBe(200);
  return { id: job.id, from };
}
const gateEvents = (job: any): string => job.events.filter((e: any) => e.kind === "red_gate").map((e: any) => e.detail).join("\n");

describe("step definitions and the red gate (Python)", () => {
  it("setup: a ready Python project", async () => {
    writeFileSync(configFile, JSON.stringify({ projects_root: join(base, "root"), projects: [] }));
    folder = (await createProject(configFile, { name: "demo", language: "python" })).folder;
  }, 240000);

  it("M39-AC2: a new Then that fails on a false assert passes the gate; the checks are frozen with hashes", async () => {
    const { id } = await approved(greet, [good]);
    const job = await waitForFrozen(id);
    const wt = job.worktree.path;
    const paths = job.frozen_checks.files.map((f: any) => f.path);
    expect(paths).toContain(`features/job-${id}.feature`);
    expect(paths).toContain("features/steps/shout_steps.py");
    for (const f of job.frozen_checks.files) expect(f.sha256).toBe(sha(join(wt, f.path)));
  }, 240000);

  it("M39-AC2: an undefined step is rejected, then a good reply is accepted", async () => {
    const { id, from } = await approved(greet, [reachesGateUndefined, good]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).toMatch(/dry_run|undefined/);
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(2);
    expect(existsSync(join(job.worktree.path, "features/steps/other_steps.py"))).toBe(false);
  }, 240000);

  it("M51za-AC3: a new step no written definition matches is named to the writer before the red gate; the next attempt passes", async () => {
    const { id, from } = await approved(greet, [leavesUndefined, good]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).not.toContain("attempt 1");
    expect(gateEvents(job)).toContain("attempt 2: passed");
    const checks = job.events.filter((e: any) => e.kind === "step_match_check");
    expect(checks.length).toBe(1);
    expect(checks[0].detail).toStartWith("attempt 1: failed");
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(2);
    const second = stepRequests[1].messages[3].content as string;
    expect(second).toContain('Then the greeting shouts "HELLO, ALICE!"');
    expect(second).toContain("@then: something unrelated");
    for (const f of job.frozen_checks.files) expect(readFileSync(join(job.worktree.path, f.path), "utf-8")).not.toMatch(/\\[{}]/);
  }, 240000);

  it("M51za-AC3: a definition under @when does not match a Then feature step; it is reported unmatched", async () => {
    const wrongKeyword = reply(
      "features/steps/shout_steps.py",
      header("when") + `@when('the greeting shouts "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.greeting == expected\n`
    );
    const { id, from } = await approved(greet, [wrongKeyword, good]);
    const job = await waitForFrozen(id);
    expect(job.events.filter((e: any) => e.kind === "step_match_check").length).toBe(1);
    expect(gateEvents(job)).not.toContain("attempt 1");
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    const second = stepRequests[1].messages[3].content as string;
    expect(second).toContain('Then the greeting shouts "HELLO, ALICE!"');
    expect(second).toContain('@when: the greeting shouts "{expected}"');
  }, 240000);

  it("M51za-AC3: every reply unmatched ends stuck after exactly 4 step_definitions calls, as a red_gate failure, with no red gate run", async () => {
    const { id, from } = await approved(greet, [leavesUndefined, leavesUndefined, leavesUndefined, leavesUndefined]);
    const job = await waitFor(id, "stuck");
    expect(requests.slice(from).filter((r) => r.format?.properties?.files).length).toBe(4);
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions").length).toBe(4);
    expect(job.events.filter((e: any) => e.kind === "step_match_check").length).toBe(4);
    expect(gateEvents(job)).toBe("");
    expect(job.stuck.failing_check).toBe("red_gate");
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the step matching check.");
    expect(job.frozen_checks).toBeNull();
  }, 240000);

  it("M39-AC2: pending, a raising Given and a type error are each rejected; 4 failures in total make the job stuck", async () => {
    // M51o: the type error is caught by the pyright check before the red gate; the budget is 4 attempts in total.
    const { id } = await approved(soundOn, [pending, throwingGiven, wontCompile, pending]);
    const job = await waitFor(id, "stuck");
    const events = gateEvents(job);
    expect(events).toMatch(/pending|dry_run/);
    expect(events).toContain("given_when_error");
    const fileChecks = job.events.filter((e: any) => e.kind === "step_file_checks").map((e: any) => e.detail).join("\n");
    expect(fileChecks).toContain("attempt 3: failed (typecheck)");
    expect(fileChecks).toContain("is not assignable to declared type");
    expect(events).not.toContain("attempt 3");
    expect(job.stuck.reason).toBe("The step definitions failed their checks 4 times; the last failure was the red gate.");
    expect(job.frozen_checks).toBeNull();
    expect(existsSync(job.worktree.path)).toBe(true);
    expect(gitIn(folder, "branch", "--list", `ken-code/${id}`)).toContain(`ken-code/${id}`);
  }, 240000);

  it("M39-AC2: a raising When, a Then raising TypeError and a Then with only print are each rejected; the job is stuck", async () => {
    const { id } = await approved(saySomething, [throwingWhen, thenRaisesTypeError, thenWithOnlyPrint]);
    const job = await waitFor(id, "stuck");
    const events = gateEvents(job);
    expect(events).toContain("given_when_error");
    expect(events).toContain("then_not_assertion");
    expect(events).toContain("no_assertion");
    expect(job.frozen_checks).toBeNull();
    expect(existsSync(job.worktree.path)).toBe(true);
  }, 240000);

  it("M51a-AC3 (M51d-AC1): a reply that defines nothing but kit steps is rejected before the red gate; the explanation goes into the next request", async () => {
    const redefines = reply("features/steps/again_steps.py", header("when") + '@when("I greet them")\ndef step_again(context: Any) -> None:\n    pass\n');
    const { id, from } = await approved(greet, [redefines, good]);
    const job = await waitForFrozen(id);
    const rejected = job.events.filter((e: any) => e.kind === "step_definitions_rejected");
    expect(rejected.length).toBe(1);
    expect(rejected[0].detail).toContain('The step "I greet them" is already defined in features/steps/greet_steps.py');
    expect(gateEvents(job)).not.toContain("attempt 1");
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions")[0]).toMatchObject({ outcome: "invalid" });
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(2);
    // M51f-AC3: the earlier (rejected) reply goes back as an assistant message, then the reason as a user message
    expect(stepRequests[1].messages.map((m: any) => m.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(stepRequests[1].messages[2].content).toBe(redefines);
    expect(stepRequests[1].messages[3].content).toContain("Your previous attempt was rejected");
    expect(stepRequests[1].messages[3].content).toContain('The step "I greet them" is already defined');
    expect(stepRequests[1].messages[1].content).not.toContain("Your previous attempt was rejected");
    expect(gateEvents(job)).toContain("attempt 2: passed");
  }, 240000);

  it("M51d-AC1: a redefinition of a kit step is removed from a reply that also defines a new step; the red gate passes on attempt 1", async () => {
    const mixed = reply(
      "features/steps/again_steps.py",
      header("then, when") + '@when("I greet them")\ndef step_again(context: Any) -> None:\n    pass\n\n\n' + shoutThen("    assert context.greeting == expected")
    );
    const { id } = await approved(greet, [mixed]);
    const job = await waitForFrozen(id);
    expect(job.events.filter((e: any) => e.kind === "step_definitions_rejected").length).toBe(0);
    expect(gateEvents(job)).toContain("attempt 1: passed");
    const removed = job.events.filter((e: any) => e.kind === "step_definitions_redefinitions_removed");
    expect(removed.length).toBe(1);
    expect(removed[0].detail).toContain('"I greet them"');
    expect(removed[0].detail).toContain("features/steps/greet_steps.py");
    expect(job.model_calls.filter((c: any) => c.step === "step_definitions")[0]).toMatchObject({ outcome: "ok" });
    const written = readFileSync(join(job.worktree.path, "features/steps/again_steps.py"), "utf-8");
    expect(written).not.toContain("I greet them");
    expect(written).not.toContain("step_again");
    expect(written).toContain("the greeting shouts");
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain("features/steps/again_steps.py");
    expect(job.stage).toBe("planning");
  }, 240000);

  it("M51k-AC1: an unused import in a step reply is removed before the typecheck; the red gate passes on attempt 1 and an event names the import", async () => {
    const withUnused = reply("features/steps/shout_steps.py", "import importlib\n" + header("then") + shoutThen("    assert context.greeting == expected"));
    const { id } = await approved(greet, [withUnused]);
    const job = await waitForFrozen(id);
    expect(job.events.filter((e: any) => e.kind === "step_definitions_rejected").length).toBe(0);
    expect(gateEvents(job)).toContain("attempt 1: passed");
    const events = job.events.filter((e: any) => e.kind === "step_definitions_unused_imports_removed");
    expect(events.length).toBe(1);
    expect(events[0].detail).toContain("importlib");
    expect(readFileSync(join(job.worktree.path, "features/steps/shout_steps.py"), "utf-8")).not.toContain("import importlib");
  }, 240000);

  it("M51k-AC2 (type error): a real type error still fails the red gate as compile_error, with no unused-import event", async () => {
    const typeError = reply("features/steps/shout_steps.py", header("then") + "n: int = \"x\"\n\n\n" + shoutThen("    assert context.greeting == expected"));
    const { id } = await approved(greet, [typeError, good]);
    const job = await waitForFrozen(id);
    // M51o: pyright now runs before the red gate, so the type error is reported as a failed step-file check and the gate does not run for attempt 1.
    const fileChecks = job.events.filter((e: any) => e.kind === "step_file_checks").map((e: any) => e.detail).join("\n");
    expect(fileChecks).toContain("attempt 1: failed (typecheck)");
    expect(gateEvents(job)).not.toContain("attempt 1");
    expect(gateEvents(job)).toContain("attempt 2: passed");
    expect(job.events.filter((e: any) => e.kind === "step_definitions_unused_imports_removed").length).toBe(0);
  }, 240000);

  it("M51k-AC2 (used import kept): an import the file uses stays in the written file", async () => {
    const { id } = await approved(farewellProposal, [reply("features/steps/farewell_steps.py", FAREWELL_STEPS)]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).toContain("attempt 1: passed");
    expect(job.events.filter((e: any) => e.kind === "step_definitions_unused_imports_removed").length).toBe(0);
    expect(readFileSync(join(job.worktree.path, "features/steps/farewell_steps.py"), "utf-8")).toContain("import importlib");
  }, 240000);

  it("M51a-AC1: the step-definition request marks each step new or already defined and shows one step file as the pattern", async () => {
    const { id, from } = await approved(greet, [good]);
    await waitForFrozen(id);
    const first = requests.slice(from).filter((r) => r.format?.properties?.files)[0].messages[1].content as string;
    expect(first).toContain('- [already defined - do not define again] Given the name "Alice"');
    expect(first).toContain("- [already defined - do not define again] When I greet them");
    expect(first).toContain('- [new] Then the greeting shouts "HELLO, ALICE!"');
    const heading = first.indexOf("Pattern to follow (an existing step file of this project");
    expect(heading).toBeGreaterThan(-1);
    const pattern = first.slice(heading);
    expect(pattern).toContain("from behave import given, then, when");
    expect(pattern).toContain("def step_greet(context: Any) -> None:");
    expect(pattern).toContain('Take your import from this line, keeping only the names your file uses (the strict typecheck rejects an unused import): from behave import given, then, when');
    expect(first.match(/Pattern to follow/g)?.length).toBe(1);
  }, 240000);

  it("M51c-AC1: the step-definition request says the code is not written yet, pyright is strict, and shows how to reach the code so a Then assertion fails", async () => {
    const { id, from } = await approved(farewellProposal, [reply("features/steps/farewell_steps.py", FAREWELL_STEPS)]);
    await waitForFrozen(id);
    const request = requests.slice(from).filter((r) => r.format?.properties?.files)[0];
    const first = request.messages[1].content as string;
    expect(first).toContain("does not exist yet, or does not yet have the new behaviour");
    expect(first).toContain("pyright in strict mode");
    expect(first).toContain("an unused import");
    expect(first).toContain("importlib.import_module");
    expect(first).toContain("try/except Exception");
    expect(first).toContain("fail on a Then assertion");
    expect(first).toContain("not in a Given or When step");
    expect(first).toContain(FAREWELL_STEPS);
    expect(first).not.toContain("tsc");
    // The M51a parts are still there.
    expect(first).toContain("- [new] When I say farewell to them");
    expect(first).toContain("Take your import from this line, keeping only the names your file uses (the strict typecheck rejects an unused import): from behave import given, then, when");
    expect(first).not.toContain("Use exactly this import");
    expect(first).not.toContain("copy its import line exactly");
    const system = request.messages[0].content as string;
    expect(system).toContain("leaving out any your file does not use");
    expect(system).toContain("leaving out any your file does not use. Reply with JSON only");
    expect(system).not.toContain("exactly as the pattern file imports them");
  }, 240000);

  it("M51c-AC2: the request's example for a new farewell function passes the real pyright and behave red gate; the job goes on to planning", async () => {
    const { id } = await approved(farewellProposal, [reply("features/steps/farewell_steps.py", FAREWELL_STEPS)]);
    const job = await waitForFrozen(id);
    expect(gateEvents(job)).toContain("attempt 1: passed");
    expect(existsSync(join(job.worktree.path, "src/kit/farewell.py"))).toBe(false);
    expect(job.frozen_checks.files.map((f: any) => f.path)).toContain("features/steps/farewell_steps.py");
    expect(job.stage).toBe("planning");
    expect(job.model_calls.some((c: any) => c.step === "plan")).toBe(true);
  }, 240000);

  it("M51c-AC3: a step file importing kit.farewell before it exists fails the typecheck before the red gate (M51o); the next request carries the pyright error back", async () => {
    // The rerun's job 04 shape: a top-level import of a module that does not exist yet.
    const topLevelImport = reply(
      "features/steps/farewell_steps.py",
      `from typing import Any\n\nfrom behave import then, when  # pyright: ignore[reportUnknownVariableType]\nfrom kit.farewell import farewell\n\n\n` +
        `@when("I say farewell to them")\ndef step_farewell(context: Any) -> None:\n    context.result = farewell(context.name)\n\n\n` +
        `@then('the farewell is "{expected}"')\ndef step_check(context: Any, expected: str) -> None:\n    assert context.result == expected\n`
    );
    const { id, from } = await approved(farewellProposal, [topLevelImport, reply("features/steps/farewell_steps.py", FAREWELL_STEPS)]);
    const job = await waitForFrozen(id);
    const fileChecks = job.events.filter((e: any) => e.kind === "step_file_checks").map((e: any) => e.detail).join("\n");
    expect(fileChecks).toContain("attempt 1: failed (typecheck)");
    expect(gateEvents(job)).not.toContain("attempt 1");
    const stepRequests = requests.slice(from).filter((r) => r.format?.properties?.files);
    expect(stepRequests.length).toBe(2);
    // M51f-AC3: a failed red gate sends the earlier reply back as an assistant message, then the failure as a user message
    expect(stepRequests[1].messages.map((m: any) => m.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(stepRequests[1].messages[2].content).toBe(topLevelImport);
    const retry = stepRequests[1].messages[3].content as string;
    expect(retry).toContain("kit.farewell");
    expect(retry).toContain("could not be resolved");
    expect(gateEvents(job)).toContain("attempt 2: passed");
  }, 240000);

  // M51f-AC1: a plan that uses only kit phrases, each under its own keyword, adds no new step to check.
  it("M51f-AC1: a plan of only kit steps under their own keywords is rejected before the owner sees it; 3 of them make the job stuck, with no step-definition call", async () => {
    const allKit = proposal(name("Alice"), library("I greet them"), { phrase: 'the greeting is "{expected}"', args: ["Hello, Alice!"] });
    replies.length = 0;
    const from = requests.length;
    replies.push(JSON.stringify({ questions: [] }), allKit, allKit, allKit);
    const created = (await (await post("/v1/jobs", { project: "demo", request: "greet someone" })).json()) as any;
    let job: any;
    for (const deadline = Date.now() + 240000; Date.now() < deadline; await Bun.sleep(50)) {
      job = (await (await get(`/v1/jobs/${created.id}`)).json()) as any;
      if (job.state === "stuck" || job.state === "waiting_for_you") break;
    }
    expect(job.state).toBe("stuck");
    expect(job.proposals).toEqual([]);
    expect(job.model_calls.filter((c: any) => c.step === "proposal").map((c: any) => c.outcome)).toEqual(["invalid", "invalid", "invalid"]);
    expect(job.model_calls.find((c: any) => c.step === "proposal").detail).toContain("adds no new step to check");
    expect(job.stuck.failing_check).toBe("scenario_proposal");
    expect(job.stuck.reason).toBe("The model gave no usable scenario proposal in 3 attempts.");
    expect(job.stuck.output).toBe(allKit);
    expect(requests.slice(from).some((r: any) => r.format?.properties?.files)).toBe(false);
  }, 240000);

  // M51e: behave matches a step only among definitions registered under its keyword, so a kit @then phrase used as a Given is a new step.
  const greetingIs = (arg: string) => ({ phrase: 'the greeting is "{expected}"', args: [arg] });
  const thenAsGiven = proposal(greetingIs("Alice"), library("I greet them"), greetingIs("Goodbye, Alice!"));
  const givenDefinition = '@given(\'the greeting is "{expected}"\')\ndef step_given_greeting(context: Any, expected: str) -> None:\n    context.name = expected\n';

  it("M51e-AC1: a kit Then phrase used as a Given is marked new in the plain text and listed as [new] Given in the request", async () => {
    const { id, from } = await approved(thenAsGiven, [reply("features/steps/given_greeting_steps.py", header("given") + givenDefinition)]);
    const job = await waitForFrozen(id);
    const plain = job.proposals[0].plain_text;
    expect(plain.text).toContain('Given the greeting is "Alice" (new)');
    expect(plain.text).toContain('Then the greeting is "Goodbye, Alice!"\n');
    expect(plain.text).not.toContain('Goodbye, Alice!" (new)');
    expect(plain.steps.find((s: any) => s.keyword === "Given")).toMatchObject({ new: true });
    expect(plain.steps.find((s: any) => s.keyword === "Then")).toMatchObject({ new: false });
    const first = requests.slice(from).filter((r) => r.format?.properties?.files)[0].messages[1].content as string;
    expect(first).toContain('- [new] Given the greeting is "Alice"');
    expect(first).toContain('- [already defined - do not define again] Then the greeting is "Goodbye, Alice!"');
  }, 240000);

  it("M51e-AC2: a reply defining the phrase under the Given keyword is kept; the dry run finds no undefined step and the job reaches planning", async () => {
    const { id } = await approved(thenAsGiven, [reply("features/steps/given_greeting_steps.py", header("given") + givenDefinition)]);
    const job = await waitForFrozen(id);
    expect(job.events.filter((e: any) => e.kind === "step_definitions_redefinitions_removed").length).toBe(0);
    expect(job.events.filter((e: any) => e.kind === "step_definitions_rejected").length).toBe(0);
    expect(readFileSync(join(job.worktree.path, "features/steps/given_greeting_steps.py"), "utf-8")).toContain("@given('the greeting is \"{expected}\"')");
    expect(gateEvents(job)).toContain("attempt 1: passed");
    expect(job.stage).toBe("planning");
  }, 240000);

  it("M51e-AC2: a Then definition of the kit's Then phrase is still removed while the Given definition is kept", async () => {
    const both = reply(
      "features/steps/given_greeting_steps.py",
      header("given, then") + givenDefinition + '\n\n@then(\'the greeting is "{expected}"\')\ndef step_again(context: Any, expected: str) -> None:\n    pass\n'
    );
    const { id } = await approved(thenAsGiven, [both]);
    const job = await waitForFrozen(id);
    const removed = job.events.filter((e: any) => e.kind === "step_definitions_redefinitions_removed");
    expect(removed.length).toBe(1);
    expect(removed[0].detail).toContain('the greeting is "{expected}"');
    const written = readFileSync(join(job.worktree.path, "features/steps/given_greeting_steps.py"), "utf-8");
    expect(written).toContain("@given(");
    expect(written).not.toContain("@then(");
    expect(job.stage).toBe("planning");
  }, 240000);

  it("M63zze-AC2: the Python step_definitions request has no outline block", async () => {
    const { id, from } = await approved(greet, [good]);
    await waitForFrozen(id);
    const first = requests.slice(from).filter((r) => r.format?.properties?.files)[0].messages[1].content as string;
    expect(first).not.toContain(STEP_OUTLINES_INTRO);
  }, 240000);
});
