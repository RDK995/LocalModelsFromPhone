TASK M63zzp-T2 (tier Mid, sonnet, ORDINARY_IMPLEMENTATION)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzp-HARD-RULES.txt first.

Goal:
After an owner-allowed npm `react-dom` install succeeds in a TypeScript project, the server sets the worktree's root tsconfig.json up for React (jsx "react-jsx"; "DOM" in lib when lib is set without dom), lets the task commit tsconfig.json, and records an event.

Relevant Requirements:
FR162 (2), AC160 (b), in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (FR162 at ~line 2338, AC160 at ~line 3637). FR70 (manifest files past the file guard).

Acceptance Criteria:
- M63zzp-AC2: With a scripted model in a TypeScript project whose tsconfig.json has no jsx and a lib without dom, an allowed react-dom install leaves compilerOptions.jsx "react-jsx" and "DOM" in lib with the rest unchanged, the task commits tsconfig.json past the file guard, and a tsconfig_set_for_react event is recorded; a tsconfig.json already set, another package, and a missing or unparsable tsconfig.json are left unchanged (the last two with a tsconfig_not_set event).
- No existing test's expect line changes (part of M63zzp-AC3).

Design (decided; follow it):
1. New module server/src/jobs/reactTsconfig.ts (beside packageInstall.ts), FR162 doc comment:
   export type ReactTsconfigResult =
     | { kind: "set"; set: string[] }          // file rewritten; `set` names what was set, e.g. 'compilerOptions.jsx "react-jsx"', 'compilerOptions.lib +"DOM"'
     | { kind: "unchanged" }                   // already set; file not written
     | { kind: "not_set"; reason: string };    // missing, or does not parse as plain JSON (e.g. has comments), or root/compilerOptions not an object; file not written
   export function setTsconfigForReact(worktree: string): ReactTsconfigResult
   - Reads `<worktree>/tsconfig.json`; JSON.parse only (no JSONC). Missing -> not_set "tsconfig.json is missing"; parse error -> not_set naming that it does not parse as plain JSON.
   - compilerOptions absent -> create it as {}; present but not a plain object -> not_set.
   - jsx: set to "react-jsx" only when the key is absent (an existing value, any value, is kept).
   - lib: only when it is an array of strings with no entry equal to "dom" case-insensitively -> push "DOM". lib absent or not an array -> leave alone.
   - Nothing else changes; key order kept (JSON.parse/stringify keep it). Write with the file's detected indentation (tab if the first indented line starts with a tab, else the count of leading spaces of the first indented line, default 2) and keep a trailing newline if the original had one.
2. In server/src/jobs/jobs.ts, worker loop add_package branch (~line 3156-3180): after `if (installed.ok) manifestFiles.push(...MANIFEST_FILES[answered.registry]);`, when installed.ok && answered.registry === "npm" && answered.package === "react-dom" && language === "typescript" (the `language` already computed in that branch): call setTsconfigForReact(worktree);
   - set -> manifestFiles.push("tsconfig.json"); job.events.push({ at: now(), kind: "tsconfig_set_for_react", detail: `task ${index + 1}: set ${set.join(", ")} in tsconfig.json for react-dom` }); append to feedback a line telling the model the server set those in tsconfig.json for React; this.save(job).
   - not_set -> job.events.push({ at: now(), kind: "tsconfig_not_set", detail: `task ${index + 1}: tsconfig.json was not set for react-dom: ${reason}` }); this.save(job).
   - unchanged -> nothing.
   Note: the refactor-stage loop (~line 3370) refuses add_package and installs nothing, so it needs no change; installPackage itself is unchanged. Other packages and Python projects are unchanged.

Red -> Green -> Refactor: write the new tests first and show they fail on the unchanged code, then implement.

New tests:
- server/src/jobs/reactTsconfig.test.ts: unit cases — no jsx + lib ["ES2022"] -> jsx "react-jsx", lib ["ES2022","DOM"], other keys/values and key order unchanged; already jsx set and lib with "dom" (lowercase) -> unchanged and file bytes identical; jsx set to another value kept; lib absent -> only jsx added; missing file -> not_set; file with // comments -> not_set and bytes identical; indentation (4 spaces) and trailing newline kept.
- server/src/http/jobsReactTsconfig.test.ts: model it on server/src/http/jobsPackages.test.ts (read it in full: scripted fake model, fake installRunner, how a package request is allowed through the HTTP route, how the job finishes). In a TypeScript project whose worktree tsconfig.json has no jsx and lib without DOM: the worker asks add_package npm react-dom, the owner allows, the fake install succeeds, the worker writes the task's files and finishes; assert the task commit includes tsconfig.json with jsx "react-jsx" and "DOM" in lib (read it at the job branch's commit with git show), the job is not stuck at the file guard, and a tsconfig_set_for_react event is recorded. Another case: an allowed npm package other than react-dom leaves tsconfig.json unchanged and records neither event. Another: a project with no tsconfig.json (or an unparsable one) records tsconfig_not_set and leaves the file as it was. Keep the test within the scripted-model pattern; if driving every variant through the HTTP API is unwieldy, cover set + another-package through the API and missing/unparsable through the unit test plus one API case.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (add_package branch ~3156-3180, manifestFiles ~3050, guardAndCommit ~3584, installPackage ~3504)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/packageInstall.ts (MANIFEST_FILES, style)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsPackages.test.ts (pattern to copy)
- /Users/ryankenny/Projects/CodingHarnessv2/kits/typescript/ (the starter kit's tsconfig.json shape, incl. hidden files)

Files Allowed To Change:
- server/src/jobs/reactTsconfig.ts (new)
- server/src/jobs/reactTsconfig.test.ts (new)
- server/src/jobs/jobs.ts
- server/src/http/jobsReactTsconfig.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Do not edit any existing test file.
- Do not commit.
- Task T1 (already committed) added a resetJobWorktree call after a split in jobs.ts; leave it as it is.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/reactTsconfig.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsPackages.test.ts src/jobs/packageInstall.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence (the new tests' failure on the unchanged code)
- Unresolved issues
