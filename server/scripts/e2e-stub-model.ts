/**
 * The stubbed model the dry run (e2e-dry-run.ts) uses in place of the real one (FR137). A fake Ollama behind a small front that
 * answers /api/version (the server reads the pinned version from there). The replies are copied from the M63zj runner test's
 * full pass (a question round, a plan, a first set of checks that is rewritten once, a failing test then the code).
 *
 * Planted failure: after plant(), the model never gives a usable scenario proposal (it answers "{}"), so the server sets the job
 * stuck with "The model gave no usable scenario proposal in 3 attempts." Everything else is answered as in the pass.
 * begin() starts a run: it clears the call counters and chooses the pass or the planted failure.
 */
import { FAKE_REVIEW_MODEL, startFakeOllama, type FakeOllama } from "./fake-ollama";

export const STUB_JOB_MODEL = "job-model:test";

const checkFor = (name: string, step: string) => ({
  name,
  label: "new" as const,
  given: [{ phrase: "the name {string}", args: ["Ann"] }],
  when: [{ phrase: "I greet them", args: [] }],
  then: [{ new_step: step }],
});
const ANN_REWRITTEN = checkFor("Shout loudly at Ann", 'the shouted greeting for Ann reads "HELLO, ANN!"');
const ANN = checkFor("Shout at Ann", 'the loud greeting number 1 reads "HELLO, ANN!"');
const HEAD = 'import assert from "node:assert/strict";\nimport { Then } from "@cucumber/cucumber";\n';
const REWRITTEN_STEPS = JSON.stringify({
  files: [
    {
      path: "features/steps/shouted.steps.ts",
      content: `import { greet } from "../../src/greet.ts";\n${HEAD}const loud = greet as (name: string, loud?: boolean) => string;\nThen("the shouted greeting for Ann reads {string}", (expected: string) => {\n  assert.equal(loud("Ann", true), expected);\n});\n`,
    },
  ],
});
const GREET_LOUD = "export function greet(name: string, loud = false): string {\n  return loud ? `HELLO, ${name.toUpperCase()}!` : `Hello, ${name}!`;\n}\n";
const LOUD = "src/loud.test.ts";
const FAILING_TEST =
  'import { expect, test } from "bun:test";\nimport { greet } from "./greet.ts";\n\ntest("loud", () => {\n  expect((greet as (n: string, l?: boolean) => string)("Ann", true)).toBe("HELLO, ANN!");\n});\n';
/** The worker's turns in order: red writes the failing test, green writes the code; any later turn just finishes. */
const WORKER = [
  JSON.stringify({ action: "edit", path: LOUD, content: FAILING_TEST }),
  JSON.stringify({ action: "finish", summary: "done" }),
  JSON.stringify({ action: "edit", path: "src/greet.ts", content: GREET_LOUD }),
];
const proposalOf = (...scenarios: unknown[]) => JSON.stringify({ feature: "Greeting", scenarios });
const question = (text: string) => ({ question: text, options: [{ label: "First choice", suggested: false }, { label: "Second choice", suggested: true }] });

export interface StubModel {
  /** The Ollama URL to hand the test server. */
  url: string;
  /** Starts a run: clears the counters; planted true makes the model give no usable scenario proposal. */
  begin(planted: boolean): void;
  /** Kinds of model call the stub had no reply for (it answered "{}"). */
  unscripted: string[];
  stop(): void;
}

export function startStubModel(): StubModel {
  let planted = false;
  const calls: Record<string, number> = {};
  const unscripted: string[] = [];
  const seen = (kind: string) => (calls[kind] = (calls[kind] ?? 0) + 1);

  /** What each kind of model call gets, told apart by the JSON shape the server asks for. */
  function reply(req: any): string {
    const keys = Object.keys(req.format?.properties ?? {});
    const kind = keys.join(",");
    if (keys.includes("verdict")) return JSON.stringify({ verdict: "pass", reasons: [] });
    const n = seen(kind);
    if (kind === "enough,questions") return JSON.stringify({ enough: false, questions: [question(n === 1 ? "Which style?" : "Anything else?")] });
    if (kind.includes("too_big")) {
      return JSON.stringify({ too_big: false, title: "Shout option", jobs: [{ title: "Job 1", request: "Do the change number 1", builds_on: [] }], checks: { feature: "Shout option", scenarios: [ANN] } });
    }
    if (kind === "feature,scenarios" && req.format.properties.scenarios?.items?.properties?.job) {
      return JSON.stringify({ feature: "Shout option", scenarios: [{ ...ANN, job: 1 }] });
    }
    if (kind === "request") return JSON.stringify({ request: "Make greet() able to shout" });
    if (kind === "questions") return JSON.stringify({ questions: [] });
    if (kind === "feature,scenarios") {
      if (planted) return "{}";
      return seen("proposal") === 1 ? proposalOf(checkFor("Plain hello", "the quiet greeting reads nothing")) : proposalOf(ANN_REWRITTEN);
    }
    if (keys[0] === "files") return seen("files-seen") <= 4 ? "{}" : REWRITTEN_STEPS;
    if (kind === "tasks") {
      return JSON.stringify({ tasks: [{ goal: "shout the greeting", files: ["src/greet.ts"], test_file: LOUD, unit_test_command: `bun test ${LOUD}`, scenarios: ["Shout loudly at Ann"] }] });
    }
    if (kind.includes("action")) return WORKER[seen("worker-seen") - 1] ?? JSON.stringify({ action: "finish", summary: "done" });
    unscripted.push(kind);
    return "{}";
  }

  const fake: FakeOllama = startFakeOllama({ installed: [STUB_JOB_MODEL], chatReply: (req) => ({ message: { role: "assistant", content: reply(req) } }) });
  const front = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (req) => {
      const url = new URL(req.url);
      if (url.pathname === "/api/version") return Response.json({ version: "0.32.14" });
      return fetch(fake.url + url.pathname, { method: req.method, headers: req.headers, body: req.method === "POST" ? req.body : undefined });
    },
  });
  return {
    url: `http://127.0.0.1:${front.port}`,
    begin(plant) {
      planted = plant;
      for (const k of Object.keys(calls)) delete calls[k];
    },
    unscripted,
    stop() {
      front.stop(true);
      fake.stop();
    },
  };
}

export { FAKE_REVIEW_MODEL };
