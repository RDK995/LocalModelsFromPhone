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

## Screen kit (React)

`kits/typescript-screen/` holds only the React screen layer. It is always laid on top of `kits/typescript/`: the base kit is
copied first, then this layer over it. Its `package.json`, `tsconfig.json` and `README.md` are complete files that keep every
base-kit entry, so they replace the base copies. The sentence above that the project starts with no unit tests is not true
for this layer: `src/App.test.tsx` is one placeholder test that runs and passes (`src/App.tsx` is a placeholder component);
scenarios are still empty.

What the layer adds:

- Packages, pinned exactly: `react` 19.2.3, `react-dom` 19.2.3, `@types/react` 19.2.18, `@types/react-dom` 19.2.7,
  `@happy-dom/global-registrator` 20.12.0, `@testing-library/react` 16.3.3 and `@testing-library/dom` 10.4.2 (the required
  peer of `@testing-library/react`).
- `tsconfig.json`: `lib` is `["ES2022", "DOM"]`, `"jsx": "react-jsx"` is added, and `include` also lists `test/**/*`.
- `bunfig.toml` lists `./test/happydom.ts` as a `[test]` preload, and `test/happydom.ts` registers happy-dom, so `bun test`
  has a simulated page.
- `test/rtl-cleanup.ts`: a second `[test]` preload that runs Testing Library's `cleanup()` after each test, so screens
  rendered in one test file do not leak into the next.
- `src/App.tsx` and `src/App.test.tsx`: the placeholder component and its test, rendered with `@testing-library/react`.
- The marker `"kenCodeKit": "typescript-screen"` in `package.json`.
