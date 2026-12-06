TASK (M63zzzzzzm T2, Cheap / haiku, reason_code BOUNDED_LOW_RISK: add one literal file and one bunfig entry to the screen kit, plus a lay test)

Goal:
The TypeScript screen kit (kits/typescript-screen/) carries the Testing Library cleanup preload, and laying the kit puts it in the project.

Relevant Requirements:
.harness/requirements.md FR250 (line 5365 to ~5410), part (2) (first sentence) and (4) "A screen kit lay test"; milestone .harness/milestones.md "## M63zzzzzzm" AC3 (kit part only).

Design:
- New file kits/typescript-screen/test/rtl-cleanup.ts with EXACTLY this content (6 lines, trailing newline):
import { afterEach } from "bun:test";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});
- kits/typescript-screen/bunfig.toml becomes exactly:
[test]
preload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]
- server/src/jobs/screenKitLay.ts lays every file in the kit dir already (listFiles loop ~194-212); no change expected there. Do not change SCREEN_KIT_CONTEXT_LINE. If kits/typescript-screen/README.md lists the kit's files, add one line for test/rtl-cleanup.ts.
- New test file server/src/jobs/screenKitLayRtlCleanup.test.ts, modelled on server/src/jobs/screenKitLay.test.ts's first test (copy its setup helpers; do not edit screenKitLay.test.ts): after layScreenKit on a fresh project, the changed files contain "test/rtl-cleanup.ts" and "bunfig.toml"; the laid test/rtl-cleanup.ts on the branch equals the content above; the laid bunfig.toml contains `preload = ["./test/happydom.ts", "./test/rtl-cleanup.ts"]`.
- Red first: write the new test, run it, see it fail, save output to .harness/evidence/M63zzzzzzm-T2-red.log; then add the kit files.
- Kit's own App test still passes: run `bash kits/typescript-screen.proof.sh` once in the foreground (timeout 600000 ms; it does bun install in a temp dir, registry downloads allowed) and save its output to .harness/evidence/M63zzzzzzm-T2-kit-proof.log; report its exit status and the unit line.

Files Allowed To Change:
- kits/typescript-screen/test/rtl-cleanup.ts (new)
- kits/typescript-screen/bunfig.toml
- kits/typescript-screen/README.md (only if it lists kit files)
- server/src/jobs/screenKitLayRtlCleanup.test.ts (new)
- .harness/evidence/M63zzzzzzm-T2-red.log, .harness/evidence/M63zzzzzzm-T2-kit-proof.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzm-rules.txt and follow every line. Another worker is editing server/src/jobs/domTestPreload.ts at the same time; do not touch it.

Tests:
cd server && bun test src/jobs/screenKitLayRtlCleanup.test.ts src/jobs/screenKitLay.test.ts src/jobs/screenKitLayTsconfig.test.ts src/jobs/screenKitContext.test.ts src/jobs/screenKitPackages.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Kit proof exit status, Unresolved issues
