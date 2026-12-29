"""Blind-judge set builder (AERO_TOOLKIT/START_HERE.md §2 step 4).
usage: python -I make-set.py <real_dir> <ours_dir> <prefix> <out_dir> <key_file> [seed]
Copies every image in <real_dir> and every <prefix>-*.png in <ours_dir> into <out_dir> under random
names (img-XX.png; convert any JPG references to PNG first), in random order. The answer key goes to <key_file>, which must be
outside <out_dir> so the judges can't see it. Real reference screenshots stay local: never commit them."""
import json, os, random, sys
import shutil
real, ours, prefix, out, key = sys.argv[1:6]
rng = random.Random(int(sys.argv[6]) if len(sys.argv) > 6 else None)
items = [(os.path.join(real, f), 'real') for f in sorted(os.listdir(real)) if f.lower().endswith('.png')]
items += [(os.path.join(ours, f), 'ours') for f in sorted(os.listdir(ours)) if f.startswith(prefix + '-') and f.endswith('.png')]
rng.shuffle(items)
os.makedirs(out, exist_ok=True)
answer = {}
for i, (src, kind) in enumerate(items, 1):
    name = f'img-{i:02d}.png'
    shutil.copyfile(src, os.path.join(out, name))
    answer[name] = {'kind': kind, 'source': os.path.basename(src)}
json.dump(answer, open(key, 'w'), indent=1)
print(len(items), 'images ->', out)
