TASK — M51zzy T2

Tier: Mid (model sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — record edit, but each note must name the right superseding amendment, found by reading requirements history; a wrong pointer is hard to detect later.

Goal:
Each archived milestone whose criterion was later superseded by an amendment (audit finding 13) carries a one-line "superseded by" note in its archive file and in its .harness/milestones.md stub. Records only; no code change.

Relevant Requirements:
- AC83 (.harness/requirements.md; `grep -n 'AC83' .harness/requirements.md`).
- Audit finding 13, "Stale test name and old ACs", reports/M51 series audit.md lines ~176-185 (read only; the file is the owner's, do not modify or stage it). It lists:
  - M51t-AC3: re-asks used the same seed; they now use a different one.
  - M51v-AC3: three cut-off replies became two.
  - M51zk: an unused-step request was an invalid reply; now refused at no cost (find which M51zk criterion).
  - M39-AC2/AC3: 3 attempts became 4.
  - M40a-AC1: 2 plan attempts became 3.
  - M51h-AC1: the thinking-on path was removed.

Acceptance Criteria:
- M51zzy-AC2: Each archived milestone whose criterion was later superseded by an amendment (audit finding 13, reports/M51 series audit.md) carries a one-line "superseded by" note in its archive file and its milestones.md stub; no code change (the diff for this criterion touches only .harness/).

Relevant Files:
- .harness/archive/M51t.md, M51v.md, M51zk.md, M39.md, M40a.md, M51h.md
- .harness/milestones.md stubs: `## M39` (~line 774), `## M40a` (~786), `## M51h` (~1020), `## M51t` (~1164), `## M51v` (~1188), `## M51zk` (~1368). Each stub is heading + Status + Outcome + `Detail:` pointer.
- .harness/requirements.md — Decisions entries and FR/AC amendments that changed each behaviour (search for e.g. "seed", "cut off", "unused", "4 attempts"/"four attempts", "3 tries"/"three", "thinking"). Also `git log --oneline -- .harness/requirements.md` and later milestones' Outcomes (e.g. M51zz planned 3 plan tries, M51zzv unused-step refusal at no cost) to identify the superseding amendment.

Files Allowed To Change:
- the six archive files above
- .harness/milestones.md (only those six stubs)

Constraints:
- One line per superseded criterion, of the form:
  `Superseded: <M..-ACn> (<old behaviour, a few words>) superseded by <requirement id / Decisions entry> (<milestone that implemented it>, requirements commit <sha> if known): <new behaviour, a few words>.`
  In the archive file, place it directly under the criterion line (or directly under the `### Acceptance Criteria` heading if placement under the line would break structure). In the milestones.md stub, place it directly after the `Detail:` pointer line (one line per criterion; M39 gets two, or one line naming AC2/AC3).
- Do not uncheck criteria, do not change Status, do not reword anything else. Move nothing.
- If you cannot identify the superseding amendment for an item with confidence, write what you could establish and list it under Unresolved issues rather than guessing a sha.
- Do not touch reports/ (owner's untracked files) or any code/test file.
- Check afterwards: `python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md` still exits 0 (if it fails because of your edit format, adjust placement; report its output).

Tests:
grep -c 'Superseded:' .harness/archive/M51t.md .harness/archive/M51v.md .harness/archive/M51zk.md .harness/archive/M39.md .harness/archive/M40a.md .harness/archive/M51h.md ; grep -n 'Superseded:' .harness/milestones.md ; git diff --name-only ; python3 /Users/ryankenny/Tools/AgenticCodingHarness/scripts/check-state.py .harness/state.json --milestones .harness/milestones.md --requirements .harness/requirements.md

Return:
- Summary (per item: criterion, superseding amendment, where you found it)
- Files changed
- Tests run
- Test result
- Unresolved issues
