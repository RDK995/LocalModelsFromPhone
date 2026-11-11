TASK M63zzzzn-T4b — the TypeScript kit's lint accepts Tailwind directives (FR210 (3)), attempt 2

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one config file with a stated before/after check.

Read first: .harness/tasks/_M63zzzzn-rules.txt (session hard rules; obey all). Original packet: .harness/tasks/M63zzzzn-T4.md (same
acceptance criteria, files and tests; this packet amends only the Goal).

Goal (amended):
kits/typescript/biome.json keeps the already-added `"css": { "parser": { "tailwindDirectives": true } }` AND, inside linter.rules,
configures the recommended `suspicious/noUnknownAtRules` rule to ignore the Tailwind at-rules so `bun run lint` passes on `@tailwind`
lines. Keep `"recommended": true` and `"enabled": true` as they are. Use the shape attempt 1 proved in a scratch copy:
  "linter": { "enabled": true, "rules": { "recommended": true, "suspicious": { "noUnknownAtRules": { "level": "error", "options": { "ignore": ["tailwind"] } } } } }
(Orchestrator's recorded interpretation: FR210 (3)'s stated outcome is that `@tailwind base;` passes the kit's lint; the parser option
alone does not achieve that in Biome 2.5.15, so the rule's own ignore option in the same kit biome.json is added. No other lint config
file is added.) Confirm the "ignore" option name against node_modules/@biomejs/biome/configuration_schema.json in the scratch copy.

Acceptance Criteria (M63zzzzn-AC4): as in M63zzzzn-T4.md — a fresh scratch copy OUTSIDE the repository (mktemp -d), BEFORE = the
biome.json at git HEAD (`git show HEAD:kits/typescript/biome.json`) fails `bun run lint` on src/app.css holding the three @tailwind
lines; AFTER = the repository's changed biome.json passes (exit 0). Also check AFTER that a genuinely unknown at-rule (e.g. a file
src/bad.css with `@foo bar;`) still fails, so the rule is not switched off. Record all commands, exit codes and outputs to
.harness/evidence/M63zzzzn-T4-lint.log (replace the file's contents; keep attempt 1's runs as a section headed "Attempt 1").

Previous Attempt(s):
- Attempt 1 (Cheap): added only css.parser.tailwindDirectives true; key accepted by Biome 2.5.15 but `bun run lint` still exit 1 with
  3 x noUnknownAtRules "Unexpected unknown at-rule: tailwind". A scratch-only variant adding noUnknownAtRules options.ignore ["tailwind"]
  exited 0. Returned BLOCKED because the packet said keep the linter block unchanged; that constraint is lifted by this packet.

Files Allowed To Change:
- kits/typescript/biome.json
- .harness/evidence/M63zzzzn-T4-lint.log

Tests:
- The scratch-copy BEFORE/AFTER/unknown-at-rule lint runs above.
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return: the worker Return contract.
