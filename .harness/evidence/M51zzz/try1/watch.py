#!/usr/bin/env python3
"""M51zzz try 1 copy of M51zzi try8/watch.py (unchanged logic). Original: M51zzi try 8 copy of try7 (unchanged logic), itself a copy of try6 (unchanged logic), itself a copy of try5 (unchanged logic), itself a copy of try4 (itself a copy of try3/watch.py (unchanged logic; itself a copy of try2/watch.py (adds jobs left live to the after-driver trail). Copy of M51zzg/watch.py extended for the six-job run: follows every job id as it
appears in live-run.log ("<job>: job <id> asked for"), checks every INTERVAL s for up
to BUDGET s, appending timestamped lines to <dir>/watch.log. Writes one
'JOB <spec> <id> FINAL <state> at <time>' line per job when it reaches a driver end
state (or the driver has moved on / exited). Reports a >= 900 s quiet gap (15-minute
rule); it never stops a job. Usage: watch.py <evidence_dir> [budget_s] [interval_s]"""
import json, os, re, sys, time, urllib.request, datetime

d = sys.argv[1]
budget = int(sys.argv[2]) if len(sys.argv) > 2 else 540
interval = int(sys.argv[3]) if len(sys.argv) > 3 else 60
tok = open(os.path.expanduser('~/.phone-models/token')).read().strip()
log = open(os.path.join(d, 'watch.log'), 'a')
seen_path = os.path.join(d, '.watch-seen.json')
S = json.load(open(seen_path)) if os.path.exists(seen_path) else {'seen': {}, 'final': {}}
END = {'ready_for_sign_off', 'stuck', 'approved', 'stopped', 'interrupted', 'not_agreed', 'thrown_away'}


def now(): return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def pid_alive():
    try:
        os.kill(int(open(os.path.join(d, 'driver.pid')).read()), 0)
        return True
    except Exception:
        return False


def parse(ts): return datetime.datetime.fromisoformat(ts.replace('Z', '+00:00'))


def jobs_in_log():
    out = []
    for line in open(os.path.join(d, 'live-run.log')):
        m = re.search(r' (\S+): job ([0-9a-f-]{36}) asked for', line)
        if m:
            out.append((m.group(1), m.group(2)))
    return out


def get(job):
    req = urllib.request.Request(f'http://127.0.0.1:7789/v1/jobs/{job}', headers={'Authorization': f'Bearer {tok}'})
    j = json.load(urllib.request.urlopen(req, timeout=30))
    return j.get('job', j)


def check():
    alive = pid_alive()
    quiet = None
    try:
        jl = jobs_in_log()
        for idx, (spec, job) in enumerate(jl):
            if job in S['final']:
                continue
            j = get(job)
            ev = j.get('events', [])
            seen = S['seen'].get(job, 0)
            for e in ev[seen:]:
                msg = str(e.get('message') or e.get('detail') or e.get('summary') or '')[:300].replace('\n', ' | ')
                log.write(f"{now()}   [{spec}] new-event {e.get('kind')} {e.get('at')} {msg}\n")
            S['seen'][job] = len(ev)
            last = ev[-1] if ev else {}
            age = int((datetime.datetime.now(datetime.timezone.utc) - parse(last['at'])).total_seconds()) if last.get('at') else -1
            st = j.get('state')
            log.write(f"{now()} [{spec}] job= {job} state= {st} waiting_for= {j.get('waiting_for')} events= {len(ev)} last= {last.get('kind')} {last.get('at')} age_s={age} driver_alive={'yes' if alive else 'no'}\n")
            moved_on = idx < len(jl) - 1
            if st in END or moved_on or not alive:
                why = '' if st in END else (' (driver moved to next job)' if moved_on else ' (driver exited)')
                log.write(f"{now()} JOB {spec} {job} FINAL {st} at {last.get('at')}{why}\n")
                S['final'][job] = st
                if st not in END:
                    S.setdefault('trail', []).append(job)
            elif age >= 900:
                mc = j.get('model_calls') or []
                lc = mc[-1] if mc else {}
                log.write(f"{now()} [{spec}] NO-NEW-EVENT for {age}s (15-minute rule reached) job= {job} last= {last.get('kind')} {last.get('at')} model_calls= {len(mc)} last_call= {lc.get('step')} {lc.get('at')} {lc.get('outcome')} updated_at= {j.get('updated_at')}\n")
                noted = S.setdefault('quiet_noted', [])
                if job not in noted:
                    noted.append(job)
                    quiet = (spec, job, age)
        # Jobs the driver gave up on while still live on the server: keep tracking them (they hold the queue).
        for spec, job in [(s, i) for s, i in jl if i in S.get('trail', [])]:
            j = get(job)
            ev = j.get('events', [])
            seen = S['seen'].get(job, 0)
            for e in ev[seen:]:
                msg = str(e.get('message') or e.get('detail') or e.get('summary') or '')[:300].replace('\n', ' | ')
                log.write(f"{now()}   [{spec} after-driver] new-event {e.get('kind')} {e.get('at')} {msg}\n")
            S['seen'][job] = len(ev)
            last = ev[-1] if ev else {}
            st = j.get('state')
            log.write(f"{now()} [{spec} after-driver] job= {job} server state= {st} events= {len(ev)} last= {last.get('kind')} {last.get('at')}\n")
            if st in END:
                log.write(f"{now()} [{spec} after-driver] job {job} reached server end state {st} at {last.get('at')} (driver had already recorded it)\n")
                S['trail'].remove(job)
        log.flush()
        json.dump(S, open(seen_path, 'w'))
    except Exception as ex:
        log.write(f"{now()} check-error {ex!r} driver_alive={'yes' if alive else 'no'}\n")
        log.flush()
    return alive, quiet


start = time.time()
for _ in range(10000):
    alive, quiet = check()
    if os.path.exists(os.path.join(d, 'live-run.exit')) and not alive:
        log.write(f"{now()} DRIVER EXITED (live-run.exit present, pid gone)\n")
        log.flush()
        print('DRIVER_EXITED')
        break
    if quiet:
        print('QUIET', *quiet)
        break
    if time.time() - start + interval > budget:
        print('BUDGET', 'final', S['final'])
        break
    time.sleep(interval)
