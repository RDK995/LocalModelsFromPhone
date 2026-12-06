## M63zzzzzz — The ready-made React screen kit exists as kits/typescript-screen/ on top of the TypeScript kit, and its proof script installs it and runs unit, typecheck, lint and scenarios green

Status: DONE

### Outcome

First part of FR242 (AC241), split at planning from FR242 on signals SUBSYSTEMS_GT_3 (kits/, project set-up before the first job, feature question round, job plans and task context, package allowance, the old mid-job set-up paths) and MULTIPLE_OUTCOMES (a kit that proves itself; the kit laid onto a project; planning that knows the kit); seam: the kit itself here, the lay-on in M63zzzzzza, planning and the fallback in M63zzzzzzb (owns FR242). Agreement: owner 2026-11-15 in a harness:roast-requirements round after the review of Runs 76-88 (requirements commit b28620aa, Decisions entry "2026-11-15 - Three loop-wide changes after Runs 76-88"; full interpretation agreed: "Yes, write it up"). FR242 (1): a new kit folder `kits/typescript-screen/` layered on `kits/typescript/`: it holds only the screen layer: package.json (a complete file that keeps every dependency, devDependency and script of kits/typescript/package.json and adds react, react-dom, @types/react, @types/react-dom, @happy-dom/global-registrator (happy-dom) and @testing-library/react at exact pinned versions, no ^ or ~, plus a kit marker field naming the kit, e.g. "kenCodeKit": "typescript-screen", the exact name recorded in the kit README), tsconfig.json (the base kit's options plus "DOM" in lib and jsx "react-jsx"), bunfig.toml with the test preload, test/happydom.ts (the preload), a src/App.tsx placeholder and its own passing placeholder test (e.g. src/App.test.tsx rendering it with @testing-library/react), and a README section saying what is there. Versions should match those the server already uses where it installs the same packages (server/package.json devDependencies, server/src/jobs/domTestPreload.ts) unless the proof needs otherwise (recorded). Proof script `kits/typescript-screen.proof.sh`, as kits/typescript.proof.sh: copies kits/typescript/ then kits/typescript-screen/ over it into a temp dir, bun install, and runs unit, typecheck, lint and scenarios, each must exit 0. A server unit test (e.g. server/src/jobs/screenKitLayer.test.ts) checks the layer stays in step with the base kit (superset package.json, pinned versions, DOM lib and react-jsx, marker, every listed file present). No server behaviour changes in this milestone (the kit is not laid on anything yet). kits/typescript/ and kits/typescript.proof.sh are unchanged. Planned tasks: T1 the kit files and README (Mid); T2 the proof script and the layer test (Mid); T3 AC checks and focused groups (Cheap). Deterministic code, no prompt tweak (owner 2026-11-07; the 2026-11-15 decision: no prompt tweaks). Existing test assertions unchanged, except an assertion that checks exactly the behaviour this requirement replaces (standing rule 2026-11-08: update it and record file:line, old and new expect in Follow-ups); any other existing expect line changing is a stop for the owner. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). Builds may download needed packages from the normal registry (owner 2026-11-08). The owner's real server (127.0.0.1:7789) is read-only and the e2e fix-loop driver is not started by the build. No live step.

Owns: none (traces only). Traces to: FR242, AC241, FR64, FR114, FR162, FR240. Depends on: M63zzzzzy.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzz.md — RECORDED (claim mismatches: NONE; components C16; 81 uncommitted pre-existing paths left unmapped)

### Acceptance Criteria

- [x] **M63zzzzzz-AC1**: Kit contents: kits/typescript-screen/ holds package.json (base kit's entries kept; react, react-dom, their types, happy-dom registrator and @testing-library/react at exact pinned versions; the kit marker), tsconfig.json ("DOM" in lib, jsx "react-jsx"), bunfig.toml with the test preload, test/happydom.ts, src/App.tsx with its own placeholder test, and a README section naming what is there and the marker (AC241, FR242 (1)).
- [x] **M63zzzzzz-AC2**: Proof: `bash kits/typescript-screen.proof.sh` installs the base kit plus the screen layer in a temp dir and runs unit, typecheck, lint and scenarios, each exit 0 (output in Evidence); `bash kits/typescript.proof.sh` still passes and kits/typescript/ is unchanged from Baseline (AC241, FR242 (1)).
- [x] **M63zzzzzz-AC3**: A server test (e.g. server/src/jobs/screenKitLayer.test.ts) asserts the layer keeps every base-kit dependency and script, pins every version exactly, has DOM in lib and jsx react-jsx and the marker; existing test assertions unchanged (git diff of existing test files from Baseline changes no expect line); no server/src source change outside the new test; server typecheck and the focused groups pass with counts recorded (AC241).

### Baseline

eddc6c97417d8648afe7601d73ef89ac8f98cbbb on m63zzzzzz-screen-kit

### Evidence

- Tasks (2026-11-16, first implementation phase; packets .harness/tasks/M63zzzzzz-*.md, rules _M63zzzzzz-rules.txt):
- T0 — archive M63zzzzzx detail: orchestrator state record-keeping (.harness/ only); milestones.md 5060 -> 4995 lines (77-line section -> 12-line stub), archive .harness/archive/M63zzzzzx.md 76 lines; commit e9e8958d.
- T1 — kit layer files, README, proof script: Mid/sonnet (ORDINARY_IMPLEMENTATION), attempt 3 PASS; verifier re-ran all three Tests commands exit 0; commit 86806b50. Evidence .harness/evidence/M63zzzzzz-T1-verifier.log.
- T2 — server layer test: Cheap/haiku (BOUNDED_LOW_RISK), attempt 1 PASS; verifier 21 pass 0 fail (4 files), typecheck exit 0, red copy against base kit 3 pass 6 fail; commit b29bd132. Evidence .harness/evidence/M63zzzzzz-T2-verifier.log.
- M63zzzzzz-AC1: kits/typescript-screen/{package.json (base scripts/devDeps kept; react 19.2.3, react-dom 19.2.3, @types/react 19.2.18, @types/react-dom 19.2.7, @happy-dom/global-registrator 20.12.0, @testing-library/react 16.3.3, @testing-library/dom 10.4.2, all exact; "kenCodeKit": "typescript-screen"), tsconfig.json (lib ES2022+DOM, jsx react-jsx), bunfig.toml (preload ./test/happydom.ts), test/happydom.ts (byte-identical to DOM_TEST_PRELOAD_SOURCE), src/App.tsx, src/App.test.tsx, README.md (base README + "## Screen kit (React)" naming files and marker)} — T1 verifier log.
- M63zzzzzz-AC2: `bash kits/typescript-screen.proof.sh` exit 0 (1 pass, 0 fail; typecheck 0; lint 0; 0 scenarios; PROOF OK); `bash kits/typescript.proof.sh` exit 0; `git diff --exit-code eddc6c97 -- kits/typescript kits/typescript.proof.sh` exit 0 — T1 verifier log.
- M63zzzzzz-AC3: server/src/jobs/screenKitLayer.test.ts (9 tests); focused group screenKitLayer + greetingKitsFixture + projectsCreate + projectsCreateEmpty 21 pass 0 fail 127 expects; `bun run typecheck` exit 0; `git diff --name-only eddc6c97 HEAD` outside .harness/ is only the 8 new kit files and the new test (no existing test file, no server/src source changed) — T2 verifier log.

### Validation

- `bash kits/typescript-screen.proof.sh`
- `bash kits/typescript.proof.sh`
- `cd server && bun test src/jobs/screenKitLayer.test.ts src/jobs/greetingKitsFixture.test.ts src/http/projectsCreate.test.ts src/http/projectsCreateEmpty.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 review (2026-11-16, tier Mid/sonnet, reason_code ORDINARY_IMPLEMENTATION; range eddc6c97..91783133, whole milestone): PASS; AC1 PASS, AC2 PASS, AC3 PASS; findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran both kit proofs (PROOF OK), screenKitLayer + domTestPreload tests (46 pass, 0 fail) and server typecheck (clean).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-16 from FR242-FR244 (requirements commit b28620aa). FR242 split into M63zzzzzz (kit), M63zzzzzza (lay-on before the first job) and M63zzzzzzb (planning knows the kit, fallback paths quiet; owns FR242) on signals SUBSYSTEMS_GT_3 and MULTIPLE_OUTCOMES. 3 criteria. Entry point: the proof script.
- Interpretation (recorded): "layered on kits/typescript/" means kits/typescript-screen/ holds only the screen layer and is always used on top of the base kit (proof copies base then layer; the lay-on in M63zzzzzza adds and merges it onto a project); its package.json and tsconfig.json are complete files that include the base kit's entries, kept in step by the layer test.
- Standing rules carried: focused tests only, foreground groups of at most about 8 files from server/, never backgrounded; deterministic code, no prompt tweak; existing expect lines unchanged unless they check exactly the behaviour replaced (record file:line old/new here), any other expect change is a stop for the owner; owner's real server 127.0.0.1:7789 read-only; the e2e fix-loop driver is not started by the build; needed packages may be downloaded from the normal registry.
- T1 added @testing-library/dom 10.4.2 (exact pin; required peer of @testing-library/react 16; matches server/package.json) beyond the six FR242 (1) packages, as the packet allowed. Proof script is mode 644 like kits/typescript.proof.sh.
- Pre-existing untracked/modified files (e2e driver evidence, .harness/drafts/, other evidence logs) left alone and not committed at planning (ownership unclear).
