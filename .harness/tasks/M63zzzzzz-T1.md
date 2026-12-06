TASK M63zzzzzz-T1 — the screen kit layer files, its README, and its proof script

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — new kit files whose exact package versions and lint/typecheck interplay must be worked out against real installs.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzz-rules.txt and follow it exactly.

Goal:
A new kit folder kits/typescript-screen/ that holds only the React screen layer and is always used on top of kits/typescript/, plus a proof script kits/typescript-screen.proof.sh that copies kits/typescript/ then kits/typescript-screen/ over it into a temp dir, runs bun install, and runs unit, typecheck, lint and scenarios, each exiting 0.

Relevant Requirements:
FR242 (1) (.harness/requirements.md lines 5074-5096, part (1) only), AC241 (lines 7044-7048). Agreed interpretation: "layered on kits/typescript/" means the layer holds only the screen layer; its package.json, tsconfig.json and README.md are COMPLETE files that include every base-kit entry (they overwrite the base copies when laid on).

Acceptance Criteria:
- kits/typescript-screen/package.json: a complete file keeping every "scripts", "dependencies"/"devDependencies" entry of kits/typescript/package.json with the same values (same "type": "module", "private": true; name e.g. "kit-typescript-screen"), and adding at EXACT pinned versions (no ^, ~, *, latest, ranges): react, react-dom, @types/react, @types/react-dom, @happy-dom/global-registrator, @testing-library/react. Match the server's versions where it already uses the package (server/package.json devDependencies: react 19.2.3, react-dom 19.2.3, @happy-dom/global-registrator 20.12.0, @testing-library/react 16.3.3, @testing-library/dom 10.4.2). Pick exact @types/react / @types/react-dom versions that work with react 19.2.3 (check with `npm view @types/react versions` / install). If the proof needs an extra package (e.g. @testing-library/dom, a required peer of @testing-library/react 16; or happy-dom itself), add it pinned exactly and say so in your Summary. Plus a kit marker field: "kenCodeKit": "typescript-screen".
- kits/typescript-screen/tsconfig.json: every compilerOptions entry of kits/typescript/tsconfig.json kept, except "lib" becomes ["ES2022", "DOM"] and "jsx": "react-jsx" is added; "include" keeps the base entries and adds what the layer needs (e.g. "test/**/*"). Keep "types": ["bun"] unless typecheck needs otherwise (say so).
- kits/typescript-screen/bunfig.toml with a [test] preload of "./test/happydom.ts" (the exact entry server/src/jobs/domTestPreload.ts uses: PRELOAD_ENTRY).
- kits/typescript-screen/test/happydom.ts whose content is exactly DOM_TEST_PRELOAD_SOURCE from server/src/jobs/domTestPreload.ts (import GlobalRegistrator from "@happy-dom/global-registrator"; GlobalRegistrator.register();).
- kits/typescript-screen/src/App.tsx: a small placeholder React component (default or named export App), and kits/typescript-screen/src/App.test.tsx: a passing bun:test that renders it with @testing-library/react and checks something visible.
- kits/typescript-screen/README.md: the base kit README's content kept unchanged as its top part, then a new section (e.g. "## Screen kit (React)") saying what the layer adds: the packages and versions, tsconfig DOM lib + react-jsx, bunfig.toml preload and test/happydom.ts, src/App.tsx + src/App.test.tsx, that it is always laid on top of kits/typescript/, and the marker `"kenCodeKit": "typescript-screen"` in package.json. Adjust any base-README sentence that is no longer true with the layer only inside the new section (e.g. that the layer has one placeholder test that runs).
- kits/typescript-screen.proof.sh modelled on kits/typescript.proof.sh (same run() helper and output shape): cp -R kits/typescript/. then kits/typescript-screen/. into a mktemp dir, bun install, run unit (bun test), typecheck, lint, scenarios; each must exit 0; then check the unit output has "0 fail" and at least one pass (the App placeholder test), and scenarios output "0 scenarios"; print a final "PROOF OK: ..." line. Executable bit like the base script.
- `bash kits/typescript-screen.proof.sh` exits 0; `bash kits/typescript.proof.sh` still exits 0; kits/typescript/ and kits/typescript.proof.sh unchanged.

Relevant Files:
- kits/typescript/ (all files: package.json, tsconfig.json, biome.json, cucumber.json, README.md, kit-placeholder.test.ts, .gitignore, src/, features/steps/)
- kits/typescript.proof.sh
- server/package.json (versions), server/src/jobs/domTestPreload.ts (preload entry and source), server/src/jobs/reactTsconfig.ts (what the server considers a React tsconfig)

Files Allowed To Change:
- kits/typescript-screen/** (new)
- kits/typescript-screen.proof.sh (new)

Constraints:
- Follow existing repository patterns (mirror kits/typescript/ and its proof script).
- Do not change unrelated behaviour; do not touch kits/typescript/, kits/python*, or server/.
- Do not introduce dependencies beyond those named, unless the proof needs them (then pinned exactly and reported).
- Do not weaken tests. No node_modules, bun.lock or temp output committed inside kits/typescript-screen/ (the base kit has no lockfile; match it).
- Red first: run the new proof script before the kit files exist (or before the App test passes) and note that it fails, then make it pass.

Tests:
bash kits/typescript-screen.proof.sh
bash kits/typescript.proof.sh
git -C /Users/ryankenny/Projects/CodingHarnessv2 diff --exit-code eddc6c97417d8648afe7601d73ef89ac8f98cbbb -- kits/typescript kits/typescript.proof.sh

Return:
- Summary (include the exact versions chosen and any extra package added and why)
- Files changed
- Tests run
- Test result
- Unresolved issues
