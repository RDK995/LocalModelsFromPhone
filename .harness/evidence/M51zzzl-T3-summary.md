# M51zzzl-T3 end-of-batch evidence (AC96 / M51zzzl-AC3)

Baseline: e4fecb5d1959fd5b398244eeee45295b46013201
HEAD at run: 3e907e84641f07bf971be0b23d43e36fcac44353
No source or test file changed by this task.

## 1. Server typecheck

- `cd server && bun run typecheck` → exit 0. Log: `.harness/evidence/M51zzzl-T3-server-typecheck.log`

## 2. Server test suite (foreground groups)

Full list: `find src scripts -name '*.test.ts' -not -path '*/node_modules/*' | sort` = 166 files
(src/http 124, src/jobs 23, other 19). Groups (explicit file lists, run as `bun test <files...>`, each foreground with 600000 ms timeout):

| Group | Files | Command scope | Log | Exit | Result |
|---|---|---|---|---|---|
| 1 | 42 (src/http, part 0) | `bun test <http-part0>` | `M51zzzl-T3-server-group1.log` | 0 | 265 pass / 0 fail, 419.62 s |
| 2a | 21 (src/http, part 1 first half) | `bun test <http-part1 a>` | `M51zzzl-T3-server-group2a.log` | 0 | 118 pass / 0 fail, 390.16 s |
| 2b | 21 (src/http, part 1 second half) | `bun test <http-part1 b>` | `M51zzzl-T3-server-group2b.log` | 0 | 160 pass / 0 fail, 297.95 s |
| 3a | 20 (src/http, part 2 first half) | `bun test <http-part2 a>` | `M51zzzl-T3-server-group3a.log` | 0 | 108 pass / 0 fail, 350.93 s |
| 3b | 20 (src/http, part 2 second half) | `bun test <http-part2 b>` | `M51zzzl-T3-server-group3b.log` | 0 | 145 pass / 0 fail, 144.17 s |
| 4a | 12 (src/jobs, first half) | `bun test <jobs a>` | `M51zzzl-T3-server-group4a.log` | 0 | 261 pass / 0 fail, 34.19 s |
| 4b | 11 (src/jobs, second half) | `bun test <jobs b>` | `M51zzzl-T3-server-group4b.log` | 0 | 165 pass / 0 fail, 4.26 s |
| 5 | 19 (other: src and scripts outside src/http and src/jobs) | `bun test <other>` | `M51zzzl-T3-server-group5.log` | 0 | 446 pass / 0 fail, 163.72 s |

Totals: 166 files (42 + 42 + 40 + 23 + 19 = 166), 1668 pass / 0 fail, all groups exit 0.

Coverage check: the union of the eight group file lists, sorted, equals the `find` output exactly
(166 lines, 0 duplicates, `diff` empty).

Note on logs: `M51zzzl-T3-server-group2.log` is the incomplete log of the earlier 42-file http-part1 run
that was moved to the background and killed by the orchestrator. It is superseded by groups 2a and 2b
above. It is kept for the record and is not a result.

Server suite result: PASS (1668 pass, 0 fail).

## 3. Mobile

- `cd mobile && bun run typecheck` → exit 0. Log: `.harness/evidence/M51zzzl-T3-mobile-typecheck.log`
- `cd mobile && bun test` → exit 1. Log: `.harness/evidence/M51zzzl-T3-mobile.log`
  - Ran 1181 tests across 87 files. 1180 pass, 1 fail, 16205 expect() calls.
  - Failing test: `RootLayout <Stack> children > declares chat, settings and setup unconditionally (M1-C12)`
    in `mobile/src/app-routing/stackChildren.test.ts` (line 58).
  - Output:
    ```
    expect(screenStarts.length).toBe(8);
    Expected: 8
    Received: 9
    ```
  - Cause (read-only diagnosis): commit `6ad0b73e` (M51zzzl T2, Files changed screen) added a
    `<Stack.Screen name="job-files/[id]" .../>` to `mobile/src/app/_layout.tsx`, making 9 direct
    `<Stack.Screen>` children. `stackChildren.test.ts` pins the count at 8 and is not in the
    e4fecb5d..HEAD list of edited tests (it was not edited). The test was not updated in the batch.
    Not fixed here per constraints.

Mobile result: FAIL (1 failing test, caused by the batch; see Unresolved).

## 4. Existing-test edits since e4fecb5d

Command: `git diff --name-status e4fecb5d1959fd5b398244eeee45295b46013201 HEAD -- '*.test.ts' '*.test.tsx'`

```
A	mobile/src/api/clientJobDelete.test.ts
A	mobile/src/api/clientJobFiles.test.ts
A	mobile/src/app-routing/changeBoxPosition.structure.test.ts
A	mobile/src/app-routing/jobDelete.structure.test.ts
A	mobile/src/app-routing/jobFiles.structure.test.ts
A	mobile/src/app-routing/jobProgressPopup.structure.test.ts
A	mobile/src/app-routing/jobsDeleteDead.structure.test.ts
M	mobile/src/app-routing/jobsScreens.structure.test.ts
A	mobile/src/ui/jobChangedFiles.test.ts
A	mobile/src/ui/jobDelete.test.ts
A	mobile/src/ui/jobLiveWindow.test.ts
A	mobile/src/ui/jobProgress.test.ts
A	mobile/src/ui/jobProgressPopup.test.ts
A	server/src/http/jobsChangedFiles.test.ts
A	server/src/http/jobsChangedFilesApproved.test.ts
A	server/src/http/jobsDelete.test.ts
A	server/src/http/jobsLiveRoute.test.ts
A	server/src/http/jobsProgressFields.test.ts
A	server/src/http/jobsStreamedReplies.test.ts
A	server/src/jobs/liveWords.test.ts
```

No D or R entries. Only one pre-existing test file was edited (status M):
`mobile/src/app-routing/jobsScreens.structure.test.ts`. The other 19 are new (A) files.

Commits touching the edited file (`git log --oneline e4fecb5d..HEAD -- <file>`):

```
a9fdde08 M51zzzj T2: Job screen Delete replaces Cancel with confirmation, deleted-job view, pop-up closes (FR96)
```

Diff hunk (`git diff e4fecb5d HEAD -- mobile/src/app-routing/jobsScreens.structure.test.ts`), verbatim:

```
diff --git a/mobile/src/app-routing/jobsScreens.structure.test.ts b/mobile/src/app-routing/jobsScreens.structure.test.ts
index 46aa6181..d387aa0a 100644
--- a/mobile/src/app-routing/jobsScreens.structure.test.ts
+++ b/mobile/src/app-routing/jobsScreens.structure.test.ts
@@ -54,7 +54,8 @@ describe("job/[id].tsx", () => {
       "pendingProposal",
       "approve",
       "reject",
-      "canCancel",
+      "canDelete",
+      "confirmDeleteJob",
       "cancel",
     ]) {
       expect(s.includes(name)).toBe(true);
```

Mapping to the standing OK text: the text names `a9fdde08` and `mobile/src/app-routing/jobsScreens.structure.test.ts`
("uses every job action": `canCancel` -> `canDelete`, `confirmDeleteJob` added). This edit matches that
description: it swaps the Cancel-on-not-started check for Delete. Every other edited file in this range is
new (A), so no other existing test file needs a standing-OK commit.

## 5. Requirements Decisions excerpt

Verbatim from `.harness/requirements.md` lines 2667-2697 (entry "After the M52 redo #3: progress pop-up with live AI words, delete jobs, whole changed file"), with the standing OK line in full:

```
  Existing-test edits made under this standing OK (each asserts only replaced behaviour): a9fdde08
  (M51zzzj-T2, `mobile/src/app-routing/jobsScreens.structure.test.ts` "uses every job action":
  `canCancel` -> `canDelete`, `confirmDeleteJob` added; Delete replaces Cancel on a not-started job).
```

Check against AC96 wording: the one edit is listed by commit (a9fdde08) in Decisions. It asserts only
the replaced behaviour (Cancel on a not-started job replaced by Delete). The remaining pre-batch test
(`stackChildren.test.ts`) was not edited; its failure is not covered by any standing OK and is not a
test edit listed in Decisions. It is a real failure that needs a decision or a fix (see Unresolved).

## Result

- Server typecheck: PASS (exit 0)
- Server full suite (8 foreground groups, 166 files): PASS (1668 pass, 0 fail)
- Mobile typecheck: PASS (exit 0)
- Mobile full suite: FAIL (1180 pass, 1 fail; `stackChildren.test.ts` M1-C12 expects 8 Stack.Screen, finds 9 after 6ad0b73e)
- Existing-test edits: 1 (a9fdde08), listed in Decisions. OK.

Overall: FAIL.

## Mobile rerun after T2c

- `cd mobile && bun run typecheck` → exit 0 (tsc --noEmit, no errors)
- `cd mobile && bun test` → exit 0; 1181 pass, 0 fail, 16215 expect() calls, 1181 tests across 87 files
- Tee log: .harness/evidence/M51zzzl-T3-mobile-rerun.log
- Previous failure (stackChildren.test.ts M1-C12, 9 Stack.Screens vs 8) no longer reproduces with the T2c working-tree changes; no source or test file changed in this rerun.

### Existing-test edit check (working tree vs e4fecb5d, `git diff --name-status` on *.test.ts / *.test.tsx)
```
A	mobile/src/api/clientJobDelete.test.ts
A	mobile/src/api/clientJobFiles.test.ts
A	mobile/src/app-routing/changeBoxPosition.structure.test.ts
A	mobile/src/app-routing/jobDelete.structure.test.ts
A	mobile/src/app-routing/jobFiles.structure.test.ts
A	mobile/src/app-routing/jobProgressPopup.structure.test.ts
A	mobile/src/app-routing/jobsDeleteDead.structure.test.ts
M	mobile/src/app-routing/jobsScreens.structure.test.ts
A	mobile/src/ui/jobChangedFiles.test.ts
A	mobile/src/ui/jobDelete.test.ts
A	mobile/src/ui/jobLiveWindow.test.ts
A	mobile/src/ui/jobProgress.test.ts
A	mobile/src/ui/jobProgressPopup.test.ts
A	server/src/http/jobsChangedFiles.test.ts
A	server/src/http/jobsChangedFilesApproved.test.ts
A	server/src/http/jobsDelete.test.ts
A	server/src/http/jobsLiveRoute.test.ts
A	server/src/http/jobsProgressFields.test.ts
A	server/src/http/jobsStreamedReplies.test.ts
A	server/src/jobs/liveWords.test.ts
```
