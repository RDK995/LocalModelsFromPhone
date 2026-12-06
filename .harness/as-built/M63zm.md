# As Built — M63zm

Baseline: 114a16c9d654f6cdef65ef6d3ad4d2aea3bed99b
Change source: git diff 114a16c9d654f6cdef65ef6d3ad4d2aea3bed99b HEAD (plus git status --porcelain)

## Diagram

No diagram. The milestone's change set outside `.harness/` is empty: no source, test, script, or config file was committed in the baseline..HEAD range, so there is no component to draw and no edge to draw.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| (none) | No component observed in the change set | 0 | C9, C4, C16, C7 were claimed; none is constituted by a file in the diff |

## Edges Observed

None. No file in the change set imports, calls, spawns, or requests another component.

## Unmapped Files

Committed range (114a16c9..HEAD), excluding `.harness/`: 0 files.

Uncommitted (`git status --porcelain`), outside `.harness/`: 6 files. None is attributed to a component.

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked Markdown audit report (header: "M51 series audit", dated 2026-10-24). Documentation, not system code. No agreed component holds it, and no M63zm commit contains it. |
| `reports/Model roles and upgrade options.md` | Untracked Markdown report on model roles and upgrade options. Documentation, not system code. No agreed component holds it, and no M63zm commit contains it. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. Documentation, not system code. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. Documentation, not system code. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. Documentation, not system code. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. Documentation, not system code. |

## Claim vs Observation

The milestone's `Architecture` field claims C9, C4, C16, C7. The change set contains no file that constitutes any of them.

- C9 (Mac ops tooling, `ops/`): claimed; not observed in the diff.
- C4 (Server HTTP layer, `server/src/http/`): claimed; not observed in the diff.
- C16 (Jobs and projects, `server/src/...` job lifecycle): claimed; not observed in the diff.
- C7 (Ollama client, `server/src/ollama/`): claimed; not observed in the diff.

Components observed in the diff that were not claimed: none.

Milestone commits in range (all touch `.harness/` only): 1c9e2c29, 3af9e9ea, 0f4335fe, 5ad47e1c, 2fb48cdf, e68ae584, 5b2da95c.
