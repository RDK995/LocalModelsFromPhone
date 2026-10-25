TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK — detail: one test assertion stated in this packet, added to a test file created in this milestone.

Goal:
Pin, in mobile/src/app-routing/jobFiles.structure.test.ts (created in M51zzzl-T2, commit 6ad0b73e), the file view's mapping of the plain ("text") colour role to look.text, so that changing that fallback to any other colour makes a test fail.

Relevant Requirements:
- FR97 (.harness/requirements.md 980-986); M51zzzl-AC2: "Mobile tests show the file view's added lines in green, removed lines in red at their place, unchanged lines plain, ...".

Acceptance Criteria:
- M51zzzl-AC2: a test named with the prefix "M51zzzl-AC2" asserts that mobile/src/app/job-files/[id].tsx maps role "success" to look.success, "danger" to look.danger and everything else to look.text in the one colour helper used for the file lines. Today that helper is at job-files/[id].tsx:64-65:
  `const colorFor = (role: FileViewLine["colorRole"]) =>`
  `    role === "success" ? look.success : role === "danger" ? look.danger : look.text;`
  and the lines render with `color: colorFor(l.colorRole)` (~line 89). Assert the whole ternary with one regex (allowing whitespace/newlines), e.g. /role === "success" \? look\.success : role === "danger" \? look\.danger : look\.text;/ and that the line Text uses colorFor(l.colorRole). A check like /look\.text/ alone is NOT enough (it matches unrelated lines and look.textSecondary).
- Prove it bites: temporarily change `: look.text;` in the screen to `: look.accent;`, run the test, see it fail, then restore the screen exactly (confirm with `git diff -- "mobile/src/app/job-files/[id].tsx"` showing no change). Record the failing output in your return.

Relevant Files:
- mobile/src/app-routing/jobFiles.structure.test.ts
- mobile/src/app/job-files/[id].tsx (read only, apart from the temporary change above, which must be reverted)

Files Allowed To Change:
- mobile/src/app-routing/jobFiles.structure.test.ts

Constraints:
- Add assertions; do not remove or loosen any existing assertion in the file. Do not edit any other test file.
- Leave mobile/src/app/job-files/[id].tsx exactly as committed at the end.
- Run only the command below, in the foreground. Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobFiles.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
