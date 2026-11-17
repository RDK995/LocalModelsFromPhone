TASK (M63zzzzzzl T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: widen a regex-based source rewrite to more spellings, with a unit test oracle)

Goal:
widenContainerText (server/src/jobs/redRules.ts, export at ~line 1429; its TEXT_CHECK / container detection ~1411-1429) also widens an exact `.textContent` toBe check on a container element when the element is reached through a short chain or a role / test-id lookup, so that job 2's locked block in run 2026-11-17T10-25-49-208Z-ywfcq8 is widened to toContain. fixableTextFailures (server/src/jobs/knownRepairs.ts ~102) then finds it (it uses the same detection; confirm, and extend there only if it has its own copy of the detection).

Relevant Requirements:
.harness/requirements.md FR249 (starts line 5307; read to the next "- [FR" entry), especially "(1) Wider container text detection"; FR247 (1) for today's behaviour and left-alone cases (grep -n '\[FR247\]' .harness/requirements.md); AC248 (line 7318). Milestone: .harness/milestones.md "## M63zzzzzzl" (### Outcome, "Fix (FR249 (1))").

Design:
- Also match a short chain before `.textContent`: `x.children[n]`, `x.children.item(n)`, `x.firstElementChild`, `x.lastElementChild`, each allowing `?.` and `!` (e.g. `list.children[0]!.textContent`, `list.children?.[0]?.textContent`), as well as today's `<name>[<n>]?.textContent`.
- Count as a container: today's querySelector / querySelectorAll of a container tag; PLUS a name bound in the same test (const/let) to getByRole / getAllByRole / queryByRole / queryAllByRole / findByRole / findAllByRole (bare call, `screen.`, or as a method of a render result, e.g. `const { getByRole } = render(...)` or `view.getByRole(...)`, and `await findByRole(...)`) whose first argument is one of the container roles: list, listitem, row, table, rowgroup, form, main, article, region; PLUS a name bound to getByTestId(...) or querySelector(All) of a container tag. A `.children[...]`, `.children.item(n)`, firstElementChild or lastElementChild of such a container counts as a container too.
- Unchanged: FR247's empty / whitespace-only toBe("") guard (M63zzzzzzj-C1), and its left-alone cases (button, header, getByText, etc.). Any other role (button, heading, textbox, ...) is left alone. The recorded correction (MatcherMessageChange) is produced the same way as today.

Acceptance Criteria (M63zzzzzzl-AC1):
- New unit test file server/src/jobs/redContainerTextRole.test.ts (do not edit redContainerText.test.ts) with:
  (a) exactly job 2's block:
      const list = getByRole("list");
      expect(list.children).toHaveLength(1);
      expect(list.children[0].textContent).toBe("New item");
    -> output contains `expect(list.children[0].textContent).toContain("New item")`, the toHaveLength line unchanged, and one recorded change.
  (b) widened too: `list.children.item(0).textContent`, `list.firstElementChild!.textContent`, `list.lastElementChild?.textContent`, a render-result `const { getByRole } = render(<App />); const item = getByRole("listitem"); expect(item.textContent).toBe("A")`, and `const box = getByTestId("todo-list"); expect(box.children[0].textContent).toBe("A")`.
  (c) left alone (source byte-identical, no change): `expect(getByRole("button").textContent).toBe("Delete")` and a name bound to getByRole("button"); a header (getByRole("heading") / querySelector("h1")); toBe("") / toBe("  ") empty-text case on a list child.
- Red first: run the new test before implementing; save the failing output to .harness/evidence/M63zzzzzzl-T1-red.log.
- Existing tests in the Tests line pass with no existing expect line changed.

Relevant Files:
- server/src/jobs/redRules.ts (widenContainerText and helpers), server/src/jobs/knownRepairs.ts (fixableTextFailures)
- server/src/jobs/redContainerText.test.ts, server/src/jobs/knownRepairsContainerText.test.ts (patterns; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/redRules.ts
- server/src/jobs/knownRepairs.ts
- server/src/jobs/redContainerTextRole.test.ts (new)
- .harness/evidence/M63zzzzzzl-T1-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzl-rules.txt and follow every line.

Tests:
cd server && bun test src/jobs/redContainerTextRole.test.ts src/jobs/redContainerText.test.ts src/jobs/knownRepairsContainerText.test.ts src/jobs/knownRepairs.test.ts src/jobs/redRules.test.ts src/jobs/redMatcherMessage.test.ts src/jobs/redContent.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
