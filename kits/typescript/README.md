# TypeScript kit

Bun, TypeScript (strict), `bun test`, Biome and cucumber-js. Run `bun install` once, then:

| Check | Command |
| --- | --- |
| Unit tests | `bun test` |
| Typecheck | `bun run typecheck` |
| Lint | `bun run lint` |
| Scenarios | `bun run scenarios` |

The project starts empty: no source code, unit tests, scenarios or step definitions. Code goes in
`src/`, unit tests are `*.test.ts` files, scenarios go in `features/` and step definitions in
`features/steps/`. With nothing written yet, all four commands exit 0.

Tool files that are not project code: `.gitkeep` placeholders keep `src/` and `features/steps/` in
git; `kit-placeholder.test.ts` holds no tests, but gives `bun test` (which exits 1 when it finds no
test file) and `tsc` (which errors when it has no input) something to run on. The lint script passes
`--no-errors-on-unmatched` so empty folders do not fail it.

Scenarios run cucumber-js under Bun (`bun --bun cucumber-js`) with TypeScript step definitions in `features/steps/`.
