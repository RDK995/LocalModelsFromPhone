"""T19: build the cross-run failure table from the saved M51 job records. Read-only; prints Markdown.

Run: python3 -I .harness/research/M51-run3/repro/T19/failure_table.py <repo root>
Exits 0 when every record loads and the counts below match what the findings file claims.
"""
import json
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
ev = root / ".harness/evidence/M51"
RUNS = [("run1", ev / "records"), ("rerun", ev / "rerun/records"), ("run3", ev / "run3/records")]


def q(text: str, n: int = 160) -> str:
    t = " ".join((text or "").split()).replace("|", "\\|")
    return t if len(t) <= n else t[: n - 3] + "..."


rows = []
for run, d in RUNS:
    for f in sorted(d.glob("*.json")):
        j = json.loads(f.read_text())
        job = f.stem
        rel = f.relative_to(root)
        # model calls that were not ok: proposal / step-definition / worker turns
        att = {}
        for i, m in enumerate(j["model_calls"]):
            att[m["step"]] = att.get(m["step"], 0) + 1
            if m["outcome"] != "ok":
                rows.append((job, run, m["step"], att[m["step"]], q(m.get("detail", "")), f"{rel}:model_calls[{i}].detail"))
        sd_att = 0
        for i, e in enumerate(j["events"]):
            k, det = e["kind"], e.get("detail") or ""
            if k == "red_gate" and "failed" in det.split("\n")[0]:
                rows.append((job, run, "red_gate", det.split(":")[0].replace("attempt ", ""), q(det.split("\n", 1)[1] if "\n" in det else det), f"{rel}:events[{i}].detail"))
            elif k == "rejected":
                rows.append((job, run, "proposal (owner reject)", "-", q(det), f"{rel}:events[{i}].detail"))
            elif k in ("check_failed", "loop_guard", "stuck", "task_question"):
                rows.append((job, run, k, "-", q(det), f"{rel}:events[{i}].detail"))
        if j["state"] not in ("stuck", "ready_for_sign_off"):
            rows.append((job, run, f"never finished (state={j['state']})", "-", "-", f"{rel}:state"))

print("| job | run | stage | attempt | failure text (quoted, clipped) | JSON path |")
print("| --- | --- | --- | --- | --- | --- |")
for r in rows:
    print("| " + " | ".join(str(x) for x in r) + " |")

# Counts the findings file relies on.
by = {}
for r in rows:
    by[(r[1], r[2])] = by.get((r[1], r[2]), 0) + 1
print()
print("counts:", json.dumps({f"{a}/{b}": c for (a, b), c in sorted(by.items())}))
not_json = sum(1 for r in rows if r[2] == "worker" and r[4].startswith("Your reply was not JSON"))
missing = sum(1 for r in rows if r[2] == "worker" and "missing a field" in r[4])
print("worker not-JSON:", not_json, "worker missing-field:", missing)
assert not_json == 11, not_json
assert missing == 25, missing
assert by[("run3", "red_gate")] == 8, by[("run3", "red_gate")]
sys.exit(0)
