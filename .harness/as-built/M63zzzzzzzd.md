# As Built — M63zzzzzzzd

Baseline: 677e274b6f1f6e0709d2cfac9874b320390ab40d
Change source: git diff 677e274b6f1f6e0709d2cfac9874b320390ab40d HEAD (branch m63zzzzzzzd-footnote-citations; commits 68f004f3, b3d08dbe, df8052e5; `.harness/` excluded)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C6["C6 — Generation manager"]
  C7["C7 — Ollama client (context, not touched)"]
  C12["C12 — Web tools (context, not touched)"]
  C6 -->|"type import OllamaChatRequest / OllamaChatResponse (test file added by M63zzzzzzzd; pre-existing in research.ts)"| C7
  C6 -->|"import WebEvent / ReadPage / SearchResult types and todayLine (test file added by M63zzzzzzzd; pre-existing in research.ts)"| C12
```

No boundary crossing was added to or from C1. The C1 files import only sibling modules inside `mobile/src/ui/` (see Edges Observed).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/ui/markdown.ts` (modified, +4/−2 lines: FR264 cite regex and `raw` normalisation); `mobile/src/ui/markdownFootnoteCite.test.ts` (added, 127 lines) | Yes |
| C6 | Generation manager | `server/src/generations/research.ts` (modified, +11 lines: FR264 footnote normalisation inside `cleanReport`); `server/src/generations/researchFootnoteCite.test.ts` (added, 126 lines) | Yes |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C6 | C7 (context) | Type-only imports of `OllamaChatRequest`, `OllamaChatResponse` | `server/src/generations/research.ts:37` (pre-existing, unchanged by milestone); `server/src/generations/researchFootnoteCite.test.ts:4` (added by milestone, test only) |
| C6 | C12 (context) | Value and type imports `todayLine`, `WebEvent`, `ReadPage`, `SearchResult`, etc. from `../web/tools`; `createPageNumberer`, `pageUrlKey` from `../web/pageNumbers` | `server/src/generations/research.ts:38-39` (pre-existing, unchanged by milestone); `server/src/generations/researchFootnoteCite.test.ts:5` (added by milestone, type import, test only) |

Internal (same-component, not drawn as edges):
- `mobile/src/ui/markdownFootnoteCite.test.ts:8-11` imports `./markdown`, `./inlineLink`, `./sourceLinks` (all C1).
- `mobile/src/ui/markdownFootnoteCite.test.ts:78` reads `MarkdownText.tsx` as text (C1 file; a source check, not a runtime edge).
- `server/src/generations/researchFootnoteCite.test.ts:2-3` imports `./research` and `./manager` (both C6).

No edge from C1 to any other component was observed in this milestone's change set. No new HTTP route string, spawn, or request was introduced.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}`, `research_notes/Model roles and upgrade options/` | Untracked, outside `.harness/`, not in the baseline..HEAD commit range. Content is unrelated to C1 or C6 and carries no M63zzzzzzzd marker. Not attributed. |
| `server/fixtures/` (127 untracked entries: `plan-replies/`, `red-tests/`) | Untracked, not in the baseline..HEAD commit range. Dated 2026-11 fixture files for earlier milestones; no M63zzzzzzzd marker. Not attributed. |
| `server/src/jobs/orkerTurn.ts` | Untracked, not in the baseline..HEAD commit range. Not in any agreed component's Location for C1 or C6 and not referenced by this milestone's files. Not attributed. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, not in the baseline..HEAD commit range. Test-tooling file, not part of C1 or C6. Not attributed. |

`git status --porcelain` (non-`.harness/`) showed no uncommitted modification to any file in the milestone's change set; all four milestone files are committed.

## Claim vs Observation

- Claimed C1 and C6: both observed in the committed change set.
- Observed components not claimed: none.
- Claimed components not observed: none.
- Edge-level: no architecture edge was checked here (the milestone's Architecture field names components only). The C6 → C7 and C6 → C12 edges are pre-existing in `research.ts`; they are shown as context, not as this milestone's crossings.
