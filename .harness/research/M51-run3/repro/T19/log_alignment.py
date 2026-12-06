"""T19: line up the server's FR41 job-model log (server.log, copied here as server-log-job-model-calls.jsonl;
the copy holds every `job_model_call` line in ~/Library/Logs/phone-models/server.log on 2026-10-12) with the
plan/split/worker model calls saved in the two M51 records that reached the task stage
(run 1 04-py-farewell, rerun 01-ts-farewell). Read-only.

Run: python3 -I .harness/research/M51-run3/repro/T19/log_alignment.py <repo root>
Exits 0 when (1) the log and records have the same call sequence (plan/split = P, worker = w) and
(2) every worker reply rejected as "not JSON" is exactly a call that hit num_predict (eval_count == 4096) with
thinking on, and every such call was rejected as "not JSON".
"""
import json
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
here = root / ".harness/research/M51-run3/repro/T19"
log = [json.loads(l[l.index("{"):]) for l in (here / "server-log-job-model-calls.jsonl").read_text().splitlines() if l.strip()]
rec = []
for f in ["records/04-py-farewell.json", "rerun/records/01-ts-farewell.json"]:
    j = json.loads((root / ".harness/evidence/M51" / f).read_text())
    for i, m in enumerate(j["model_calls"]):
        if m["step"] in ("plan", "split", "worker"):
            rec.append((f, i, m))

seq_log = "".join("P" if r["step"] == "plan" else "w" for r in log)
seq_rec = "".join("P" if m["step"] in ("plan", "split") else "w" for _, _, m in rec)
print("log    :", seq_log)
print("records:", seq_rec)
assert seq_log == seq_rec, "sequences differ"

NUM_PREDICT = 4096  # server/src/jobs/jobModel.ts:46
hit, notjson, rows = 0, 0, []
for (f, i, m), r in zip(rec, log):
    capped = (r["eval_count"] or 0) >= NUM_PREDICT
    nj = m["step"] == "worker" and m.get("detail", "").startswith("Your reply was not JSON")
    hit += capped
    notjson += nj
    if capped or nj:
        rows.append(f"{f}:model_calls[{i}] outcome={m['outcome']} detail={m.get('detail','')[:40]!r} | log think={r['think']} eval_count={r['eval_count']} thinking_chars={r['thinking_chars']} prompt_eval_count={r['prompt_eval_count']} wall_ms={r['wall_ms']}")
        assert capped and nj and r["think"] is True, rows[-1]
print("\n".join(rows))
w = [r for r in log if r["step"] == "worker"]
pe = sorted(r["prompt_eval_count"] for r in log if r["prompt_eval_count"])
print(f"num_predict hits={hit} not-JSON rejections={notjson}")
print(f"worker calls={len(w)} think on={sum(1 for r in w if r['think'])} largest prompt_eval_count (all 96 calls)={pe[-1]} (num_ctx 32768)")
nothink_bad = [r for r in w if r["think"] is False and (r["eval_count"] or 0) >= NUM_PREDICT]
assert hit == notjson == 11 and not nothink_bad and pe[-1] < 32768 / 2
print("OK")
