# M28-T3 diagnosis: Coding-mode flip shows Chat again on returning to Models

Commit: cdce88d77f8a997c37d733325ddaf89e98fd82a8
Confidence: **CONFIRMED** (reproduced the hook's exact logic against the real controller and store; see Evidence).

## Owner's report
"When I flip to coding this state isn't persisted, it stays on chat whenever I go back to models."

## Root cause (one sentence)
`useAppMode` (`mobile/src/ui/useAppMode.tsx:56-57`) caches the first `appModeController.init()` promise in the module-level `initPromise` (line 49) and calls `initPromise.then(setMode)` on **every** mount, so every screen mounted after a flip has its local state overwritten with the mode as it was at app start (normally `"chat"`), even though the controller and AsyncStorage both correctly hold `"coding"`.

## Where the mode is held
- Persisted: AsyncStorage key `app_mode`, `mobile/src/store/appMode.ts:11,18-28` — saved correctly on flip.
- In memory: the module-level controller `appModeController`, `mobile/src/ui/useAppMode.tsx:22-24`, backed by `createAppModeController` in `mobile/src/ui/appMode.ts:24-52`. `flip()` (`appMode.ts:39-44`) sets the in-memory mode and saves it — correct.
- Per component: `useState` in `useAppMode`, `mobile/src/ui/useAppMode.tsx:52`, seeded from `appModeController.getMode()` (correct value at mount).

## Where it is lost
`mobile/src/ui/useAppMode.tsx:54-59`:

```ts
useEffect(() => {
  const off = appModeController.subscribe(setMode);
  if (!initPromise) initPromise = appModeController.init();
  initPromise.then(setMode);   // <- line 57
  return off;
}, []);
```

`initPromise` is created once per JS session and resolves once, with the mode read from storage at launch. A promise's resolved value never changes, so on any later mount line 57 schedules `setMode(<launch-time mode>)` as a microtask right after the effect, clobbering the correct value from line 52. Subscription updates only fire on later flips, so nothing corrects it.

Why the owner sees it on the Models screen specifically:
- Models is reached with `router.push("/models")` (`app/conversations.tsx:102`, `app/chat.tsx:366,516,528`) and leaving it pops/unmounts it, so each visit is a fresh mount of `ModelsScreen` (`app/models.tsx:49-50`, calls `useAppMode()`) and of `ModeSwitch` (`app/models.tsx:249`; `ModeSwitch` calls `useAppMode()` at `useAppMode.tsx:69`). Both re-mount and both get reset to `"chat"`.
- Screens that stayed mounted underneath in the stack (conversations/chat) keep the right mode via the subscription; only fresh mounts are wrong. Any freshly pushed Conversations/Chat screen (`app/conversations.tsx:35`, `app/chat.tsx:105`) is hit by the same bug.
- An app restart would show the right mode (storage says `"coding"`, so the new session's first `init()` returns `"coding"`) — consistent with "isn't persisted" being a display bug, not a storage bug.

Secondary consequence (same cause, worth noting for the fix's test): after returning, the switch *displays* Chat while the controller is in coding. Tapping the "Coding" segment (unselected per display, `useAppMode.tsx:121-123`) calls `modeFlipRestore.flip()`, which branches on `controller.getMode()` (`mobile/src/ui/modeFlipRestore.ts:136`) — i.e. on "coding" — and runs `leaveCoding()`, flipping the app *to chat* (including the FR52 swap-back) when the owner asked for coding.

## Follow-up detail from the owner: tapping Coding jumps to Conversations
Owner, verbatim (relayed by the orchestrator): "It's impossible to show clicking coding goes straight back to conversations but when you go back into models it's still set to chat".

Explanation (PROBABLE from reading; expo-router's behaviour for `replace` called from an unfocused screen was not run):
- The owner typically reaches Models from an open chat (`app/chat.tsx:366` pushes `/models`), so a chat-mode Chat screen stays mounted underneath Models in the Stack, subscribed to the controller via `useAppMode` (`app/chat.tsx:105`).
- Flipping to Coding notifies that subscriber, so the Chat screen's `mode` becomes `"coding"`; its conversation is a chat-mode one, so `belongsToOtherMode` (`app/chat.tsx:219-220`) becomes true and the effect at `app/chat.tsx:221-223` calls `router.replace("/conversations")`. The router acts on the focused route, i.e. Models is replaced by a fresh Conversations screen — the "goes straight back to conversations" the owner sees. This jump is FR51's "each mode opens only its own conversations" rule firing from a background screen, not the persistence bug itself, but it is why the owner always leaves Models immediately after flipping.
- That fresh Conversations screen, and the Models screen the owner then pushes (`app/conversations.tsx:102`), are new mounts, so both hit the stale `initPromise.then(setMode)` at `mobile/src/ui/useAppMode.tsx:57` and show chat mode (the switch shows Chat; the freshly mounted Conversations list would likewise list chat-mode conversations), while the controller and storage hold `"coding"`. Same root cause as above.
- Whether the jump to Conversations is wanted on flip is a product question not settled by FR49/FR51 (FR51 says a conversation opens only in its own mode; it does not say flipping on Models should navigate away). Flagged, not decided here. Fixing the root cause does not by itself stop the jump.

## Evidence
1. Throwaway reproduction (outside the repo, `/private/tmp/.../scratchpad/repro.ts`, run with `bun` from `mobile/`): imports the real `createAppModeController` and `createAppModeStore` with an in-memory storage port, and runs the `useAppMode` mount logic (lines 52 and 55-58) verbatim, outside React. Output:
   ```
   first visit to Models: controller=chat displayed=chat stored=(unset)
   after flip: controller=coding stored=coding
   return to Models: controller=coding displayed=chat stored=coding
   ```
   Controller and storage are `coding`; the freshly mounted hook shows `chat`.
2. Existing tests pass and do not cover the hook: `bun test src/ui/appMode.test.ts src/store/appMode.test.ts src/ui/modeFlipRestore.test.ts` → 22 pass, 0 fail. They test the store, controller and flip flow, not `useAppMode.tsx`'s mount behaviour, which is why this shipped green.

Ruled out: storage write (saved correctly), controller flip (correct), server (mode is not held or derived on the server; `flip()` in `appMode.ts` takes no client), `modeFlipRestore` itself (its paths call `controller.flip()` correctly at `modeFlipRestore.ts:72,77`).

## What the requirements say
FR49 (`.harness/requirements.md:431-433`): "One control in the app flips it between **chat mode** ... and **coding mode**. The current mode is stored on the phone and restored when the app reopens." AC38 (`requirements.md:639`): "the mode survives an app restart". The requirements state the mode is app-wide and persisted across restarts; they do not explicitly say "survives navigating between screens", but FR49 describes a single app mode, so a screen showing a different mode from the app's actual mode contradicts it. Restart persistence itself works.

## Smallest fix (proposal only, not applied)
In `mobile/src/ui/useAppMode.tsx`, stop feeding the cached init promise's stale value into each mount: replace `initPromise.then(setMode)` with `initPromise.then(() => setMode(appModeController.getMode()))` (or drop the `.then` entirely and rely on `init()` notifying subscribers via `set()`, `appMode.ts:28-31,35`, since the subscription is registered before `init()` is first called). That keeps the current value on later mounts and still picks up the stored value on the first. Because the hook lives in a `.tsx` file importing React Native, a bun test would most simply cover it by extracting the mount logic into a small pure helper (e.g. in `mobile/src/ui/appMode.ts`) and adding a case to `mobile/src/ui/appMode.test.ts`: init → flip → "remount" → expect `coding`. `mobile/src/ui/modeFlipRestore.test.ts` could add a case that the flip direction matches the displayed mode after a remount, but the appMode test alone covers the root cause.
