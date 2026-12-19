"""Score a blind judge against the key. usage: python -I score.py <key.json> <judge.json> [label]"""
import json, sys
key = json.load(open(sys.argv[1])); j = json.load(open(sys.argv[2], encoding='utf8'))['images']
label = sys.argv[3] if len(sys.argv) > 3 else 'ours'
rows = {'real': [], 'ours': []}
for name, k in key.items():
    v = j.get(name)
    if not v: print('missing', name); continue
    rows[k['kind']].append((v['human_score'], v['verdict'], k['source'], v.get('tells', [])))
for kind in ('real', 'ours'):
    r = rows[kind]
    if not r: continue
    passed = sum(1 for x in r if x[1] == 'genuine')
    print(f"{('real era' if kind == 'real' else label):10s} mean human score {sum(x[0] for x in r) / len(r):4.1f}/10 · judged genuine {passed}/{len(r)}")
for x in sorted(rows['ours']):
    print(f"   {x[2]:18s} {x[0]:>2} {x[1]:10s} {'; '.join(x[3])[:110]}")
