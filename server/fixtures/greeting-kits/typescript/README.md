# TypeScript kit

Bun, TypeScript (strict), `bun test`, Biome and cucumber-js. Run `bun install` once, then:

| Check | Command |
| --- | --- |
| Unit tests | `bun test` |
| Typecheck | `bun run typecheck` |
| Lint | `bun run lint` |
| Scenarios | `bun run scenarios` |

Scenarios run cucumber-js under Bun (`bun --bun cucumber-js`) with TypeScript step definitions in `features/steps/`.
