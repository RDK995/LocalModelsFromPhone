# One-off watcher, owner-approved 2026-10-29: saves the feature's live model words
# every second while the owner presses "Try again". Read-only GETs. Stops 60 s after
# the feature goes back to waiting, or after 20 minutes.
import json, os, sys, time, urllib.request

F = "a32f6a77-652d-43e8-be72-eec27b24617f"
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
tok = open(os.path.expanduser("~/.phone-models/token")).read().strip()


def get(p):
    r = urllib.request.Request("http://127.0.0.1:7789/v1/features/" + F + p,
                               headers={"Authorization": "Bearer " + tok})
    return json.load(urllib.request.urlopen(r, timeout=10))


log = open(os.path.join(OUT, "events.log"), "a")
def note(s):
    log.write(time.strftime("%H:%M:%S ") + s + "\n"); log.flush()

last_key, snap, prev_len, n = None, None, 0, 0
started, seen_active, idle = time.time(), False, 0
note("start")
while time.time() - started < 1200:
    try:
        L = get("/live")
    except Exception as e:
        note(f"ERR {e}"); time.sleep(2); continue
    key = (L.get("kind"), L.get("step"))
    cur = len(L.get("thinking", "")) + len(L.get("words", ""))
    if (key != last_key or cur < prev_len) and snap is not None:
        n += 1
        json.dump(snap, open(os.path.join(OUT, f"call{n:02d}.json"), "w"), indent=1)
        note(f"saved call{n:02d} {last_key} words={len(snap.get('words',''))} thinking={len(snap.get('thinking',''))}")
    if key != last_key:
        note(f"now {key}")
    last_key, snap, prev_len = key, L, cur
    if L.get("kind") != "waiting":
        seen_active, idle = True, 0
    elif seen_active:
        idle += 1
        if idle > 60:
            break
    time.sleep(1)
if snap is not None:
    n += 1
    json.dump(snap, open(os.path.join(OUT, f"call{n:02d}.json"), "w"), indent=1)
json.dump(get(""), open(os.path.join(OUT, "feature-after.json"), "w"), indent=1)
note("END")
