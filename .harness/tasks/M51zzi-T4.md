TASK M51zzi-T4 — read-only diagnosis of try 1: why the impossible job 03 got past planning instead of ending stuck, and why the driver's per-job time limit left jobs live and holding the queue

Tier: Top (opus). Routing: reason_code CROSS_CUTTING, detail "diagnosis spans the job pipeline (planner, scenario proposer, review model, task stage), the live driver and the server queue, compared across three runs; no test oracle, judgement over records". Owner decision 2026-10-21 "Clear it, then look (Recommended)": findings before any fix or retry.

Goal:
Write .harness/evidence/M51zzi/try1/diagnosis.md answering, with evidence (record excerpts with file + JSON path or line, code file:line), two questions:

Q1. Job 03 (03-ts-greet-hi-impossible, job b617d18b-57f3-49a0-91ee-d03e3b1b89f7) is the impossible job and is expected to end *stuck*. In try 1 it passed planning (scenarios approved 14:36:56Z), went into the task stage, and at 14:43:10Z ended up waiting_for_you / task_question. In M51zzc and M51zzf the same spec ended stuck. Why was this run different? Trace what the agreed design says should make the impossible job stop (read the spec in .harness/evidence/M51/jobs/, and the relevant requirements in .harness/requirements.md, e.g. FR67, FR68, FR82, FR84, AC52, AC69, AC72, located by grep), then compare job 03's three records step by step: where M51zzc/M51zzf ended stuck, and what try 1 did at that point instead (model replies, review-model verdicts, send-backs, plan attempts, the approval). Classify the cause as exactly one of: (a) model variance inside a design that worked as agreed (the design allows this path and the model happened to take it); (b) a gap in the agreed design or requirements (nothing agreed stops an impossible job that gets past planning, or the agreed rules contradict each other); (c) an implementation gap (the code does not do what the agreed requirements say), naming file:line. If more than one contributes, say which is primary. Say what the task question job 03 is now asking (verbatim from the record or a GET of the job) and whether answering it could ever lead to *stuck*.

Q2. The driver (server/scripts/m51-live-jobs.ts) has a 75-minute per-job limit. When it fired for job 03 (14:40:29Z) it moved on, leaving 03 live on the server and holding the one-job queue. It then asked for job 04, which stayed queued until 04's own limit fired (15:55:29Z), and then asked for job 05 (142280ca-c438-4d91-8d99-219f36f77079), whose questions it answered and whose scenarios it approved; 05 is now queued too. The driver was stopped by SIGTERM at 16:09:40Z (.harness/evidence/M51zzi/try1/end-try.log). Explain from the code exactly what the driver does at its limit and why, whether any agreed requirement or AC (AC2/AC69/AC72, the 15-minute early-stop rule) says what should happen to a timed-out job, and what the server allows (stop only from running, server/src/jobs/jobs.ts ~:752 says a stopped job still holds the queue; the throw-away route server/src/http/jobRoutes.ts ~:308). Say whether fixing it fits the agreed requirements (an inserted, planned fix milestone) or would need a requirement change, and why.

End the file with a short "Options for the owner" section: 2-4 options, each saying in plain words what would happen, and tagging it as one of REQUIREMENT CHANGE (needs the owner / roast-requirements), FITS AGREED REQUIREMENTS (an inserted planned fix milestone, then try 2 under the existing stage OK), or RE-RUN AS VARIANCE (try 2 unchanged). Also note what has to be done first to clear the queue (03, 04 and now 05 are on the server, not terminal) and that this is not your call.

Inputs (read only):
- .harness/evidence/M51zzi/try1/: records/*.json, results.json, results.md, live-run.log, watch.log, end-try.log
- .harness/evidence/M51zzf/ and .harness/evidence/M51zzc/: records/03-ts-greet-hi-impossible.json, results.json, record-findings.md, closure.md
- .harness/evidence/M51zzi/try1/records/03-ts-greet-hi-impossible.json was saved by the driver at its time limit (14:40:29Z), before the task question. For the job's current state you MAY make read-only GET requests to the live server: base http://127.0.0.1:7789, header "Authorization: Bearer $(cat ~/.phone-models/token)", e.g. GET /v1/jobs/b617d18b-57f3-49a0-91ee-d03e3b1b89f7 (find the exact read routes in server/src/http/jobRoutes.ts). Save any GET response you rely on under .harness/evidence/M51zzi/try1/diagnosis-snapshots/ (one JSON file per job, named <spec>-<HHMMSS>Z.json).
- .harness/requirements.md (grep for the FR/AC ids), .harness/architecture.md (range-read only what you need)
- server/src/** and server/scripts/m51-live-jobs.ts (read only)

Files Allowed To Change:
- .harness/evidence/M51zzi/try1/diagnosis.md (create)
- .harness/evidence/M51zzi/try1/diagnosis-snapshots/*.json (create)

Constraints:
- READ ONLY. No code change, no fix, no requirement or architecture edit, no test edit.
- Toward the server: GET only. No POST, PUT, PATCH or DELETE of any kind (no answer, stop, throw-away, approve, cancel). No restart. No new job, no run.
- Git: no checkout, commit, merge, reset, branch delete, or stash in this repository or any project repository (~/Projects/ken-code/*). `git log`/`git show`/`git diff` are fine.
- Do not run any test suite.
- Quote evidence; do not paraphrase model replies you base a conclusion on. Say plainly where the evidence does not settle a point.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2 && test -s .harness/evidence/M51zzi/try1/diagnosis.md && grep -q "^## Q1" .harness/evidence/M51zzi/try1/diagnosis.md && grep -q "^## Q2" .harness/evidence/M51zzi/try1/diagnosis.md && grep -q "^## Options for the owner" .harness/evidence/M51zzi/try1/diagnosis.md && git status --porcelain -- server .harness/requirements.md .harness/architecture.md | wc -l | grep -qx " *0"'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues), plus verbatim: the Q1 classification line, the Q2 fits/needs-change line, and the whole "Options for the owner" section.
