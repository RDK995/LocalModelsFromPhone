TASK M63zzzzn-T4 — the TypeScript kit's lint accepts Tailwind directives (FR210 (3))

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one config setting with a stated before/after check.

Read first: .harness/tasks/_M63zzzzn-rules.txt (session hard rules; obey all).

Goal:
kits/typescript/biome.json turns on Biome's CSS parser option for Tailwind directives: add `"css": { "parser": { "tailwindDirectives": true } }`
(Biome 2.5.15 as pinned in kits/typescript/package.json), keeping the existing "linter" setting unchanged. Prove it with a before/after
lint run on a scratch copy.

Relevant Requirements:
- .harness/requirements.md FR210 item (3) (lines 4088-4137) and AC209 (f) (lines 5846-5854).

Acceptance Criteria (M63zzzzn-AC4):
- On a scratch copy of the kit made OUTSIDE the repository (e.g. `mktemp -d`, copy kits/typescript/ into it, excluding node_modules if present),
  with src/app.css holding exactly these three lines:
    @tailwind base;
    @tailwind components;
    @tailwind utilities;
  run `bun install` then `bun run lint` (the kit's script: biome lint --no-errors-on-unmatched src features):
  BEFORE the biome.json change it fails (non-zero exit; expected message mentions an unknown at-rule / tailwind),
  AFTER copying the changed biome.json into the scratch copy it exits 0.
- Record both commands, exit codes and full outputs in .harness/evidence/M63zzzzn-T4-lint.log (no tokens).
- If the option name is rejected by Biome 2.5.15 (config error), do not guess another one: check `bunx biome` docs/schema in the scratch
  copy's node_modules/@biomejs/biome/configuration_schema.json for the correct key, use it, and say so in Summary.

Relevant Files:
- kits/typescript/biome.json
- kits/typescript/package.json

Files Allowed To Change:
- kits/typescript/biome.json
- .harness/evidence/M63zzzzn-T4-lint.log (new)

Constraints:
- Do not change unrelated behaviour; do not add any other lint config file; do not change package.json.
- The scratch copy lives outside the repository and is not committed.

Tests:
- The before/after scratch-copy lint described above (record to .harness/evidence/M63zzzzn-T4-lint.log).
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues).
