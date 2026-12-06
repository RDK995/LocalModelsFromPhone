# As Built — M63zzzzzzze

Baseline: 6f9b7f520377bed676c15bc2443733e3207cc71d
Change source: git diff 6f9b7f520377bed676c15bc2443733e3207cc71d HEAD (milestone commits aa0d124a, cc3cd806; HEAD also has 52664db1, which touches only .harness/ and so is excluded here). `git status --porcelain` also run; untracked items recorded under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C6["C6 — Generation manager"]
  C7["C7 — Ollama client (context)"]
  C12["C12 — Web tools (context)"]
  C6 -->|"type imports OllamaChatRequest, OllamaChatResponse"| C7
  C6 -->|"todayLine, ReadPage, SearchResult, StepEvent, WebEvent, createPageNumberer, pageUrlKey"| C12
```

C1 has no edge to another component in this milestone. Its test reads `MarkdownText.tsx` in the same folder (intra-component), and imports `./inlineLink` and `./sourceLinks`, both in `mobile/src/ui/` (intra-component).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/ui/markdown.ts` (M); `mobile/src/ui/markdownFootnoteCite.test.ts` (M) | Yes |
| C6 | Generation manager | `server/src/generations/research.ts` (M); `server/src/generations/researchFootnoteCite.test.ts` (M) | Yes |
| C7 | Ollama client | none changed; context only (type imports from `server/src/ollama/client`) | Not in Architecture field (context) |
| C12 | Web tools | none changed; context only (imports from `server/src/web/tools`, `server/src/web/pageNumbers`) | Not in Architecture field (context) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C6 | C7 | Type-only imports `OllamaChatRequest`, `OllamaChatResponse` | `server/src/generations/research.ts:37` (present at HEAD, unchanged by this milestone); `server/src/generations/researchFootnoteCite.test.ts:4` (added in this milestone's test file) |
| C6 | C12 | Value and type imports `todayLine`, `ReadPage`, `SearchResult`, `StepEvent`, `UnreadablePage`, `WebEvent` from `../web/tools`; `createPageNumberer`, `pageUrlKey` from `../web/pageNumbers` | `server/src/generations/research.ts:38-39` (present at HEAD, unchanged); `server/src/generations/researchFootnoteCite.test.ts:5` (test file) |

Not drawn: `research.ts` also imports `@shared/api` (lines 40), `./manager`, `./passages`, `./quoteMatch` (lines 41-43). `@shared/api` matches no agreed component id, and `./manager`, `./passages`, `./quoteMatch` are inside C6. The changed `cleanReport` function (research.ts, around lines 380-445) makes no call into another component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked report document. No agreed component owns reports, and it is not in the milestone commits. |
| `reports/Model roles and upgrade options.md` | Untracked report document. Same reason. |
| `reports/linkedin-graphic-src/` (directory) | Untracked graphics source. No agreed component owns it. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Untracked media files. No agreed component owns them. |
| `research_notes/Model roles and upgrade options/` (directory) | Untracked notes. No agreed component owns them. |
| `server/fixtures/plan-replies/**` and `server/fixtures/red-tests/**` (127 untracked entries, dated 2026-11-11 to 2026-11-21) | Recorded test fixtures from earlier milestones. Not in this milestone's commits and not owned by any agreed component. |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Test for the e2e runner (`./e2e-runner`). It is harness-side tooling, and no agreed component covers it. |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty file whose name matches no agreed responsibility. |

Attribution count: 4 of 140 changed entries attributed (4 committed files; 136 untracked entries under Unmapped Files, with directories counted as one entry each).

## Claim vs Observation

No mismatch.

Both claimed components (C1, C6) have changed files in the milestone diff. Every observed component is claimed. The Architecture field for this milestone is "C1, C6", and the diff contains files for both.
