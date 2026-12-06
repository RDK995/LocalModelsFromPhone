HANDOFF for M64-T18 (written by the orchestrator; the first attempt was INTERRUPTED at its turn limit without a report).

Persisted from the interrupted attempt (in .harness/evidence/M64/): readiness-T18-server.log, readiness-T18-server.exit, jobs-T18.json, features-T18.json, feature-a32f6a77-T18.json, job-86c0f29e-T18.json, bundle-check-T18.log. These are captures, not verified results: re-read them, and re-run any command whose output you need for the record (all GET/read-only). You may overwrite them only if a capture is broken (empty, token present, or wrong).

NOT written yet: readiness-T18.md and step-list-T18.md.

SCOPE CHANGE for this continuation: do steps 1-6 and 8 of the packet only. Step 7 (the new phone step list, step-list-T18.md) has been MOVED to a separate task, M64-T19 - do NOT write step-list-T18.md, and in readiness-T18.md make the "Step list" section say "moved to M64-T19". Keep the work bounded: jobs-T18.json is 8 MB - use jq on it, never cat it. Write readiness-T18.md as early as you can and fill it in, so nothing is lost if you are cut off again.
