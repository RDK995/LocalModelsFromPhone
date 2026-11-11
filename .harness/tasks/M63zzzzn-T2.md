TASK M63zzzzn-T2 — a plan's run-together file entry is cut apart or sent back (FR210 (1))

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — string-matching rule in the accept step with a replay oracle.

Read first: .harness/tasks/_M63zzzzn-rules.txt (session hard rules; obey all).

Context from earlier task (T1, committed 4a8493a6): PlanAcceptContext now has `request?: string`, and server/src/jobs/requestPaths.ts
exports `requestFilePaths(request)` (the request's explicit file paths, projectPath-checked, deduped by pathKey). Reuse it for known names.

Relevant Requirements: .harness/requirements.md FR210 lines 4088-4137 (item (1), (4), tests (5)(a)-(c)); AC209 lines 5846-5854. Read verbatim.

Goal / spec (FR210 (1)):
In acceptPlanReply (server/src/jobs/planAccept.ts), in plan AND split mode, BEFORE derivePlanReply/validatePlan run (i.e. on the reply as
the model wrote it: parse `content` JSON; if it does not parse or has no tasks array, skip the check and let the existing path report it),
check each task's file entries (strings in tasks[i].files). Put the logic in a new pure module server/src/jobs/runTogetherPaths.ts.
- Known names for an entry = every OTHER file entry listed anywhere in the reply (all tasks, excluding this exact entry string), plus
  requestFilePaths(ctx.request) when ctx.request is set. Compare case-sensitively on the canonical form (pathKey) where sensible.
- An entry is run-together when either
  (a) two or more known-name occurrences lie inside it (an occurrence equal to the whole entry does not count), and at least one of them
      starts at a position that is neither 0 nor right after a "/" (orchestrator's recorded reading of "at positions that do not start at a
      folder boundary or the start of the entry"); or
  (b) a folder segment (any "/"-separated segment except the last) contains a listed ending followed by more text, where ending is one of
      .ts .tsx .js .jsx .mjs .cjs .json .html .css .svelte .vue .md .toml .yaml .yml .py — e.g. "vite.config.ts.src" or "app.htmlsrc".
      Match the longest ending at a position (".json" not ".js"), and the "more text" must be immediately after it.
- One known name inside an entry (domain.ts holding main.ts) is NOT run-together; src/index.ts beside index.ts is not; foo.test.ts is not.
- When a run-together entry is covered end to end by known names, consecutive, with at most one "." or "/" between neighbours, the entry is
  replaced in place in that task's files by those names (deduplicated through projectPath/pathKey against the task's other files), and ONE
  `plan_paths_split` event is recorded for the whole reply, clauses joined with "; ": `task <n>: "<entry>" -> <name>, <name>, ...`
  (n is 1-based). The rewritten reply then continues through the normal accept step (re-serialise it into the content passed to
  derivePlanReply; split mode's FR193 (3) goal reading must still see the model's goals — goals are not changed).
  The event is pushed first in the events list (before plan_test_file_added etc.).
- Otherwise the reply is sent back: return { ok: false, reasons: [ `Task <n> lists "<entry>", which looks like several file names joined together; list each file separately.` ] }
  (one reason per run-together entry not coverable, in task order) — the plan's normal invalid-reply path.
- Unchanged: prompts, schemas, validatePlan's turn-downs, derive/gate/placement/fill steps, split checks, projectPath, worker file guard.

Acceptance Criteria (M63zzzzn-AC1, AC2):
- AC1: the committed fixture server/fixtures/plan-replies/replies/2026-11-11T21-18-17-225Z-ac098s__27d00832__plan-1.json's reply through
  acceptPlanReply (plan mode, with the run's request, verbatim in .harness/tasks/M63zzzzn-T1.md, and a context modelled on how
  server/src/jobs/planReplay.ts builds one from a fixture) is sent back with exactly the reason
  `Task 1 lists "vite.config.ts.src/app.htmlsrc/routes/+layout.svltesrc/app.csstailwind.config.jspostcss.config.jspackage.json", which looks like several file names joined together; list each file separately.`
  An entry made only of known names joined (`vite.config.ts.src/app.htmlsrc/app.css`, with vite.config.ts, src/app.html, src/app.css known
  e.g. listed by another task or in the request) is stored as the separate names with one plan_paths_split event; split mode applies the
  same check (a split reply with a run-together entry is cut apart or sent back likewise).
- AC2: not run-together — domain.ts beside main.ts, src/index.ts beside index.ts, a file foo.test.ts; and the plan replay
  (src/jobs/planReplay.test.ts) keeps every accepted id (no committed fixture that was accepted is now sent back). Also run the split
  fixtures split-1 / split-2 of the same run through and record what happens in your Summary (no assertion required unless deterministic).
- Unit tests for runTogetherPaths.ts cases (a), (b), the cover/replace, and the non-cases.

Relevant Files:
- server/src/jobs/planAccept.ts, server/src/jobs/requestPaths.ts, server/src/jobs/projectPath.ts, server/src/jobs/planReplay.ts,
  server/src/jobs/planReplay.test.ts (read only), server/src/jobs/planAcceptRequestFiles.test.ts (pattern)

Files Allowed To Change:
- server/src/jobs/runTogetherPaths.ts (new)
- server/src/jobs/runTogetherPaths.test.ts (new)
- server/src/jobs/planAcceptRunTogether.test.ts (new)
- server/src/jobs/planAccept.ts

Constraints:
- Follow existing patterns; no new dependencies; never mutate inputs; no existing test's expect lines change.
- Red -> Green -> Refactor: run the new tests and save the failing (red) output to .harness/evidence/M63zzzzn-T2-red.log BEFORE implementing.

Tests:
- cd server && bun test src/jobs/runTogetherPaths.test.ts src/jobs/planAcceptRunTogether.test.ts src/jobs/planAcceptRequestFiles.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts
- cd server && bun run typecheck

Return: the worker Return contract; test output to .harness/evidence/M63zzzzn-T2-worker.log.
