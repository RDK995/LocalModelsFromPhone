TASK M63zl-T2, attempt 2 (Cheap, haiku). The packet is .harness/tasks/M63zl-T2.md — read it in full; everything in it still applies. Escalated: no (attempt 2 of the Cheap tier).

Previous Attempt:
- Attempt 1 (Cheap/haiku) wrote .harness/e2e/routine.md (221 lines, now in the tree, uncommitted). Its greps all match, but the orchestrator rejected it on content against the requirements:
  1. Turn order contradicts FR138 "Rounds take the features in turn" and FR137 "A round is one approved fix built, reviewed and re-run": the Counters section (around lines 30-36) and step (5).3 (around line 140) send the loop back to the FIRST feature in the file after a fail, a fix or a new commit. Required instead: features are taken in turn, cycling through the file in order (after the last, the first). After a pass, the next feature in turn. After an agreed fix is built and the test server restarted, the feature that failed is run again (that is the "re-run"), then the loop carries on in turn from it. The streak counts passes one after another on the same code commit, wrapping around the file; a fail or a new code commit resets it to 0. The end condition is unchanged (streak equals three).
  2. Step (4).2's example fix milestone id "M63zm" is wrong: M63zm already exists (the first live round). Say instead "the next free suffix after the last planned M63 milestone and before M64 (for example M63zn)".
  3. Keep the stall rule in step (2).6 (busy real server: ask the owner whether to run the same feature again or stop; no round used), but say it is how this routine applies the requirement's "the diagnosis treats a stall then as not an app failure" so the owner can see it is a routine choice.
- Make ONLY these corrections; keep everything else. Then re-run the packet's Tests and also: grep -n -i 'first feature\|first in the file' .harness/e2e/routine.md must show no instruction that sends the loop back to the first feature after a fix, fail or commit (the very first run of the loop starting with the first feature is fine). Write the grep output to .harness/evidence/M63zl-T2-worker.log (this evidence file is allowed in this attempt).

Files Allowed To Change:
- .harness/e2e/routine.md
- .harness/evidence/M63zl-T2-worker.log (new)
