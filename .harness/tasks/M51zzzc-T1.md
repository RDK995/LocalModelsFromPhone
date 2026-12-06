TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — small pure helper plus React Native state wiring in one screen; the screen half's oracle is structural only (projects.tsx is not bun-importable).

Goal:
FR91: on the Ken Code Projects screen the naming message "Use only letters, numbers and dashes in the name (up to 64)." (PROJECT_INVALID_NAME_MESSAGE) is NOT shown while the name box is empty and untouched. It appears only when the box holds text that breaks FR64's naming rule (live, as the owner types, before Create), or after Create is tapped with the box empty. Server-side create refusals (name taken, folder exists, unreachable, etc.) are shown as today.

Relevant Requirements:
FR91 (.harness/requirements.md lines 930-934): On the Projects screen the message "Use only letters, numbers and dashes in the name (up to 64)." is not shown while the name box is empty and untouched; it appears only when the box holds text that breaks FR64's naming rule, or when Create is tapped with the box empty. Server-side refusals are shown as today.
AC87 (lines 1596-1598): mobile tests show the naming message is absent with an empty untouched name box, present for a name that breaks the rule, present after Create is tapped with an empty box, and absent for a valid name; server refusals still show.
Background: the owner's phone screenshot showed the message under an empty box before anything was typed. Today projects.tsx shows one `createError` state, set only by handleCreate from `submitNewProject(...)`'s result, and it stays until the next Create.

Design (follow it; small deviations are fine if you say why):
1. In `mobile/src/ui/projectsScreen.ts` ADD (do not change `validateProjectName` or `submitNewProject` — existing tests pin them, e.g. `validateProjectName("")` is the invalid sentence and an invalid name never calls the client):
   `export function projectFormMessage(state: { name: string; createTappedEmpty: boolean; serverError: string | null }): string | null`
   - name non-empty and `validateProjectName(name) !== null` -> PROJECT_INVALID_NAME_MESSAGE (local rule wins over a stale server error);
   - name === "" and createTappedEmpty -> PROJECT_INVALID_NAME_MESSAGE;
   - otherwise -> serverError (null when none).
   So: empty+untouched -> null; valid name, no server error -> null; valid name with a server refusal -> that refusal.
2. In `mobile/src/app/projects.tsx`:
   - Keep `createError` state but use it only for refusals coming back from the server/client (result.message when the name passed the local check). Add `const [createTappedEmpty, setCreateTappedEmpty] = useState(false);`.
   - handleCreate: if `name === ""`, set createTappedEmpty true and return without calling submitNewProject (or call it and route its message — your choice, but do not double-show). Otherwise, if `validateProjectName(name) !== null` return without calling the client (the live message already shows). Otherwise keep today's flow: `submitNewProject(clientRef.current, name, language)` (keep this exact call text; keyboardHandling.test.ts looks for `submitNewProject(`), set createError to result.message on failure; on success `setName("")`, clear createError AND reset createTappedEmpty to false (otherwise the cleared box would show the warning after a successful create), then reload.
   - onChangeText: set the name; clearing createError on typing is NOT required (server refusals "shown as today"); you may leave createTappedEmpty as is (once Create was tapped empty, an empty box shows the warning again).
   - Render: `const formMessage = projectFormMessage({ name, createTappedEmpty, serverError: createError });` and show `{formMessage !== null && (<Text ... testID="project-create-error">{formMessage}</Text>)}` with the same style/colour as today. Keep testIDs `project-name-input`, `project-create`, the KeyboardAvoidingView, row tap (FR89) and everything else unchanged.
3. Tests (new files only):
   - `mobile/src/ui/projectNameWarning.test.ts` (bun:test, same import style as mobile/src/ui/projectsScreen.test.ts): name tests with the criterion ids:
     * M51zzzc-AC1: `projectFormMessage({name:"", createTappedEmpty:false, serverError:null})` is null; for valid names ("m52-ts", "A", "a".repeat(64)) with no server error it is null.
     * M51zzzc-AC2: for each of "my app", "my_app", "app!", "a".repeat(65), " ab" (createTappedEmpty false) it is PROJECT_INVALID_NAME_MESSAGE; for name "" with createTappedEmpty true it is PROJECT_INVALID_NAME_MESSAGE; an invalid name beats a stale serverError.
     * M51zzzc-AC3: a server refusal (use the real constants, e.g. PROJECT_NAME_TAKEN_MESSAGE and UNREACHABLE_MESSAGE from "@/api/errorMessages") with a valid name is returned unchanged; and `submitNewProject` with a client throwing `new ServerError("project_name_taken")` (see how projectsScreen.test.ts builds ServerError) still returns `{ ok:false, message: PROJECT_NAME_TAKEN_MESSAGE }`.
   - `mobile/src/app-routing/projectNameWarning.structure.test.ts` (read-source style, as mobile/src/app-routing/projectToJobs.structure.test.ts): projects.tsx imports and calls `projectFormMessage(`; the `project-create-error` Text renders the projectFormMessage result (not raw `createError`); there is a `createTappedEmpty` state set true on an empty-name Create and reset to false on success; no unconditional render of PROJECT_INVALID_NAME_MESSAGE.

Acceptance Criteria (each must have a named test):
- M51zzzc-AC1: the naming message is absent while the name box is empty and untouched, and absent for a valid name.
- M51zzzc-AC2: the naming message is present when the box holds a name that breaks FR64's rule, and present after Create is tapped with the box empty.
- M51zzzc-AC3: a server-side create refusal is still shown as before.
- The focused tests below pass, including every existing one UNCHANGED, and `bun run typecheck` exits 0.

Relevant Files:
- mobile/src/ui/projectsScreen.ts (validateProjectName, submitNewProject), mobile/src/app/projects.tsx (createError, handleCreate, the project-create-error Text)
- mobile/src/api/errorMessages.ts (PROJECT_INVALID_NAME_MESSAGE line ~37, server refusal mapping ~line 110)
- Existing tests that read or pin these and must keep passing UNCHANGED: mobile/src/ui/projectsScreen.test.ts, mobile/src/app-routing/keyboardHandling.test.ts, mobile/src/app-routing/projectToJobs.structure.test.ts, mobile/src/ui/screenLook.test.ts, mobile/src/api/errorMessages.test.ts

Files Allowed To Change:
- mobile/src/ui/projectsScreen.ts
- mobile/src/app/projects.tsx
- mobile/src/ui/projectNameWarning.test.ts (new)
- mobile/src/app-routing/projectNameWarning.structure.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests. Do NOT edit any existing test file at all. If an existing test fails because it pins the old behaviour and cannot pass with FR91 built, STOP: revert your change, and return BLOCKED naming the test, the assertion, and why — the owner must approve any existing-test edit.
- No server/ or shared/ file changes. No live action, no server restart. Never git stash, never commit (the orchestrator commits).
- Red -> Green -> Refactor: write the new tests first, see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/projectNameWarning.test.ts src/app-routing/projectNameWarning.structure.test.ts src/ui/projectsScreen.test.ts src/app-routing/keyboardHandling.test.ts src/app-routing/projectToJobs.structure.test.ts src/ui/screenLook.test.ts src/api/errorMessages.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
