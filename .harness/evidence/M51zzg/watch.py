#!/usr/bin/env python3
"""Bounded live watch of one job: checks every INTERVAL s for up to BUDGET s,
appending timestamped lines to <dir>/watch.log. Exits early on a terminal state
or when the last job event is >= 900 s old (the 15-minute rule; it only reports,
it never stops the job). Usage: watch.py <evidence_dir> <job_id> [budget_s] [interval_s]"""
import json, os, sys, time, urllib.request, datetime

d, job = sys.argv[1], sys.argv[2]
budget = int(sys.argv[3]) if len(sys.argv) > 3 else 540
interval = int(sys.argv[4]) if len(sys.argv) > 4 else 60
tok = open(os.path.expanduser('~/.phone-models/token')).read().strip()
log = open(os.path.join(d, 'watch.log'), 'a')
seen_path = os.path.join(d, '.watch-seen')
seen = int(open(seen_path).read()) if os.path.exists(seen_path) else 0
TERMINAL = {'ready_for_sign_off', 'stuck', 'thrown_away', 'signed_off', 'stopped', 'interrupted', 'waiting_for_you'}

def now(): return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
def pid_alive():
    try: os.kill(int(open(os.path.join(d, 'driver.pid')).read()), 0); return 'yes'
    except Exception: return 'no'
def parse(ts): return datetime.datetime.fromisoformat(ts.replace('Z', '+00:00'))

start = time.time()
while True:
    try:
        req = urllib.request.Request(f'http://127.0.0.1:7789/v1/jobs/{job}', headers={'Authorization': f'Bearer {tok}'})
        j = json.load(urllib.request.urlopen(req, timeout=30))
        j = j.get('job', j)
        ev = j.get('events', [])
        for e in ev[seen:]:
            msg = str(e.get('message') or e.get('detail') or e.get('summary') or '')[:300].replace('\n', ' | ')
            log.write(f"{now()}   new-event {e.get('kind')} {e.get('at')} {msg}\n")
        seen = len(ev)
        last = ev[-1] if ev else {}
        age = int((datetime.datetime.now(datetime.timezone.utc) - parse(last['at'])).total_seconds()) if last.get('at') else -1
        st = j.get('state')
        log.write(f"{now()} state= {st} waiting_for= {j.get('waiting_for')} events= {len(ev)} last= {last.get('kind')} {last.get('at')} age_s={age} driver_alive={pid_alive()}\n")
        log.flush(); open(seen_path, 'w').write(str(seen))
        if st in TERMINAL and not (st == 'waiting_for_you' and pid_alive() == 'yes'):
            log.write(f"{now()} TERMINAL state {st}\n"); log.flush(); print('TERMINAL', st); break
        if age >= 900:
            log.write(f"{now()} NO-NEW-EVENT for {age}s (15-minute rule reached)\n"); log.flush(); print('QUIET', age); break
    except Exception as ex:
        log.write(f"{now()} check-error {ex!r} driver_alive={pid_alive()}\n"); log.flush()
    if time.time() - start + interval > budget:
        print('BUDGET', st if 'st' in dir() else '?', 'events', seen); break
    time.sleep(interval)
