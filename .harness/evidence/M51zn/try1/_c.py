import json,sys,collections
d=json.load(open(sys.argv[1]))['jobs']
c=collections.Counter(j['state'] for j in d)
print(dict(c))
for j in d:
    if j['state'] not in('stuck','thrown_away','ready_for_sign_off'): print('NOT-IDLE',j['id'],j['state'])
