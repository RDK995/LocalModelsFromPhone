#!/usr/bin/env python3
"""Read-only timing breakdown of feature planning (answers finished -> plan approved) for saved e2e runs.
Usage: python3 planning-time.py <e2e-dir> [--detail <run-id> | --summary <run-id>...]
Regenerate the report tables:  python3 .harness/evidence/M63zzzzzj/planning-time.py .harness/evidence/e2e
"""
import json, sys, os
from datetime import datetime, timezone

def ts(s):
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc).timestamp()

def fmt(t):
    return datetime.fromtimestamp(t, timezone.utc).strftime("%H:%M:%S.%f")[:-3]

def dur(s):
    return f"{s:.1f}s ({s/60:.2f} min)"

def load_run(d):
    feat = json.load(open(os.path.join(d, "feature.json")))
    posts = []
    with open(os.path.join(d, "requests.jsonl")) as f:
        for n, line in enumerate(f, 1):
            r = json.loads(line)
            if r["method"] == "POST" and "/features/" in r["path"]:
                posts.append((n, r["at"], r["path"].split("/features/")[1].split("/", 1)[1] if "/" in r["path"].split("/features/")[1] else ""))
    appr = [p for p in posts if p[2] == "plan/approve"]
    if not appr:
        return feat, None, None, "no plan/approve in requests.jsonl"
    a = appr[0]
    before = [p for p in posts if p[0] < a[0] and p[2] in ("enough", "answers")]
    if not before:
        return feat, None, a, "no /enough or /answers POST before approval"
    return feat, before[-1], a, None

def analyse(d):
    feat, s, a, err = load_run(d)
    if err:
        return dict(err=err)
    t0, t1 = ts(s[1]), ts(a[1])
    calls = []
    for i, m in enumerate(feat.get("model_calls") or []):
        end = ts(m["at"]); l = m["line"]
        if t0 < end <= t1 + 1:
            calls.append(dict(idx=i, end=end, start=end - l["wall_ms"] / 1000, wall=l["wall_ms"] / 1000,
                              step=l["step"], model=l["model"], attempt=l.get("attempt"), outcome=l.get("outcome"),
                              prompt_eval=l.get("prompt_eval_duration", 0) / 1e9, eval=l.get("eval_duration", 0) / 1e9,
                              load=l.get("load_duration", 0) / 1e9, eval_count=l.get("eval_count"),
                              prompt_tokens=l.get("prompt_eval_count"), think_chars=l.get("thinking_chars")))
    calls.sort(key=lambda c: c["start"])
    props = feat.get("checks_proposals") or []
    for c in calls:
        c["why"] = ""
        if c["step"] == "feature_checks":
            for p in props:
                if abs(ts(p["at"]) - c["end"]) < 0.5:
                    c["why"] = "accepted" if p.get("accepted") else "refused: " + (p.get("detail") or "")
                    c["fixup"] = bool(p.get("fixup"))
    return dict(feat=feat, s=s, a=a, t0=t0, t1=t1, calls=calls)

def gaps(r):
    out, cur = [], r["t0"]
    for c in r["calls"]:
        if c["start"] - cur > 0.0005 or c["start"] < cur - 0.0005:
            out.append((cur, c["start"], c["start"] - cur, f"before call {c['step']} a{c['attempt']}"))
        cur = max(cur, c["end"])
    out.append((cur, r["t1"], r["t1"] - cur, "after last call to approval"))
    return out

def retries(calls):
    # a retry = feature_checks call that follows a refused feature_checks call (attempt number >1 or restarted round)
    n = 0
    prev_refused = False
    for c in calls:
        if c["step"] == "feature_checks":
            if prev_refused: n += 1
            prev_refused = c["why"].startswith("refused")
    return n

def detail(d, run):
    r = analyse(os.path.join(d, run))
    W = r["t1"] - r["t0"]
    print(f"### {run}: window {r['s'][2]} (requests.jsonl line {r['s'][0]}, {r['s'][1]}) -> plan/approve (line {r['a'][0]}, {r['a'][1]}) = {dur(W)}\n")
    print("| # | start | end | duration | kind (line.step) | model | attempt | model time: prompt-eval / generate / load | tokens in/out | outcome / why retried |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    for k, c in enumerate(r["calls"], 1):
        print(f"| {k} | {fmt(c['start'])} | {fmt(c['end'])} | {c['wall']:.1f}s | {c['step']} | {c['model']} | {c['attempt']} | {c['prompt_eval']:.1f}s / {c['eval']:.1f}s / {c['load']:.1f}s | {c['prompt_tokens']}/{c['eval_count']} | {c['outcome']}{'; ' + c['why'] if c['why'] else ''} |")
    print("\nGaps not covered by any model call (start of window to first call, between calls, last call to approval):\n")
    print("| from | to | length | where |\n|---|---|---|---|")
    for g in gaps(r):
        print(f"| {fmt(g[0])} | {fmt(g[1])} | {g[2]:.3f}s | {g[3]} |")
    print("\nTotals per kind of call:\n")
    print("| kind | calls | time | share of window |\n|---|---|---|---|")
    tot = {}
    for c in r["calls"]:
        tot.setdefault(c["step"], [0, 0.0]); tot[c["step"]][0] += 1; tot[c["step"]][1] += c["wall"]
    for k, (n, t) in sorted(tot.items(), key=lambda x: -x[1][1]):
        print(f"| {k} | {n} | {t:.1f}s ({t/60:.2f} min) | {100*t/W:.1f}% |")
    cs = sum(c["wall"] for c in r["calls"]); gs = sum(g[2] for g in gaps(r))
    print(f"\nCheck: window {W:.3f}s = calls {cs:.3f}s + gaps {gs:.3f}s -> unexplained remainder {W-cs-gs:.3f}s (gaps are explained by no call at all; if wall_ms were exact the remainder would be 0).")
    # model-time split inside feature_checks
    fc = [c for c in r["calls"] if c["step"] == "feature_checks"]
    if fc:
        print(f"\nfeature_checks model-reported split: prompt-eval {sum(c['prompt_eval'] for c in fc):.1f}s, generate {sum(c['eval'] for c in fc):.1f}s, load {sum(c['load'] for c in fc):.1f}s, sum {sum(c['prompt_eval']+c['eval']+c['load'] for c in fc):.1f}s of wall {sum(c['wall'] for c in fc):.1f}s (the rest is unaccounted inside the call, e.g. thinking, queueing).")
        refused = [c for c in fc if c['why'].startswith('refused')]
        print(f"feature_checks calls refused (retried): {len(refused)} of {len(fc)}, {sum(c['wall'] for c in refused):.1f}s = {100*sum(c['wall'] for c in refused)/W:.1f}% of the window.")

def summary_row(d, run):
    r = analyse(os.path.join(d, run))
    if "err" in r:
        return f"| {run} | n/a | n/a | n/a | n/a | {r['err']} |"
    W = r["t1"] - r["t0"]
    tot = {}
    for c in r["calls"]:
        tot.setdefault(c["step"], [0, 0.0]); tot[c["step"]][0] += 1; tot[c["step"]][1] += c["wall"]
    if not r["calls"]:
        return f"| {run} | {dur(W)} | 0 | 0 | none recorded | start={r['s'][2]} line {r['s'][0]}; feature.json model_calls has no call inside the window |"
    top = sorted(tot.items(), key=lambda x: -x[1][1])[:3]
    tops = "; ".join(f"{k} x{n} {t/60:.1f} min" for k, (n, t) in top)
    cs = sum(c["wall"] for c in r["calls"])
    return f"| {run} | {dur(W)} | {len(r['calls'])} | {retries(r['calls'])} | {tops} | start={r['s'][2]} (line {r['s'][0]}); calls cover {cs/60:.1f} min, uncovered {(W-cs)/60:.1f} min |"

if __name__ == "__main__":
    d = sys.argv[1]
    print("## vs5mqp detail\n")
    detail(d, "2026-11-12T08-02-22-353Z-vs5mqp")
    runs = ["2026-11-11T23-41-14-309Z-7ucvha", "2026-11-12T01-58-38-164Z-twm6jh", "2026-11-12T03-16-36-176Z-cm9zin",
            "2026-11-12T11-29-24-017Z-g48dmq", "2026-11-12T12-36-19-678Z-572c8x", "2026-11-12T14-26-47-866Z-smr8pj",
            "2026-11-12T15-25-06-342Z-ihrhde", "2026-11-12T17-49-02-346Z-kx2of4", "2026-11-12T18-42-25-658Z-7ffwv2",
            "2026-11-12T20-02-04-832Z-wjb23c"]
    print("\n## other runs\n\n| run | window | calls | retries | top 3 time sinks | notes |\n|---|---|---|---|---|---|")
    for r in runs:
        print(summary_row(d, r))
