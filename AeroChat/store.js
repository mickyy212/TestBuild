// Safe saving and loading of the data files (accounts.json, rooms.json, world.json...).
// - A damaged file never counts as "first run": its last good copy (.bak) is used, or the server refuses to start.
// - A save that fails (disk full, file locked) is logged and tried again until it works.
// - The old file is kept as .bak, refreshed at most every 10 minutes, only from a file known to be good.
'use strict';
const fs = require('fs'), path = require('path');
const BAK_MS = 10 * 60 * 1000;
const files = new Map(); // path -> { pending, busy, gen, good, bakAt, fails }
const st = f => { let q = files.get(f); if (!q) files.set(f, q = { pending: null, busy: false, gen: 0, good: false, bakAt: 0, fails: 0, retry: null }); return q; };
const hooks = { log: m => console.error(m), problem: () => {} }; // problem(file, error | null): the server tells the admin

function readRaw(f) { try { return fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }
const parse = raw => { try { return { ok: true, v: JSON.parse(raw) }; } catch (e) { return { ok: false, e }; } };

// The file's contents, or null on a real first run (no file and no copy). Throws when it is damaged and no good copy exists.
function read(f) {
  const q = st(f), raw = readRaw(f), name = path.basename(f);
  q.gen++; q.pending = null; q.good = false; q.bakAt = 0;
  if (raw !== null) {
    const r = parse(raw);
    if (r.ok) { q.good = true; return r.v; }
    const keep = `${f}.damaged-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    fs.copyFileSync(f, keep);
    hooks.log(`${name} is damaged (${r.e.message}). Kept as ${path.basename(keep)}.`);
  }
  const bak = readRaw(f + '.bak');
  if (bak === null && raw === null) return null;
  const b = bak === null ? { ok: false } : parse(bak);
  if (!b.ok) throw new Error(`${name} is damaged and there is no good copy (${name}.bak). Not starting, so nothing gets overwritten. Put a backup of ${name} back in ${path.dirname(f)}.`);
  fs.writeFileSync(f + '.tmp', bak); fs.renameSync(f + '.tmp', f);
  q.good = true;
  hooks.log(`${name} was ${raw === null ? 'missing' : 'damaged'}: using its last good copy, from ${fs.statSync(f + '.bak').mtime.toISOString()}.`);
  return b.v;
}

function keepBak(f, q) { // the file being replaced becomes .bak
  if (!q.good || Date.now() - q.bakAt < BAK_MS || !fs.existsSync(f)) return;
  fs.copyFileSync(f, f + '.bak.tmp'); fs.renameSync(f + '.bak.tmp', f + '.bak');
  q.bakAt = Date.now();
}
function write(f, data) {
  const q = st(f);
  q.pending = JSON.stringify(data);
  if (q.retry) { clearTimeout(q.retry); q.retry = null; }
  if (!q.busy) run(f, q);
}
async function run(f, q) {
  q.busy = true;
  while (q.pending !== null) {
    const json = q.pending, gen = q.gen; q.pending = null;
    try {
      const h = await fs.promises.open(f + '.tmp', 'w');
      try { await h.writeFile(json); await h.sync(); } finally { await h.close(); }
      if (gen !== q.gen) continue; // a sync save (shutdown) or a reload happened meanwhile: that one is newer
      keepBak(f, q);
      fs.renameSync(f + '.tmp', f);
      q.good = true;
      if (q.fails) { hooks.log(`${path.basename(f)}: saving works again.`); q.fails = 0; hooks.problem(f, null); }
    } catch (e) {
      if (gen !== q.gen) continue;
      if (q.pending === null) q.pending = json;
      if (q.fails++ % 10 === 0) { hooks.log(`Could not save ${path.basename(f)}: ${e.message}. Trying again.`); hooks.problem(f, e); }
      q.retry = setTimeout(() => { q.retry = null; if (!q.busy) run(f, q); }, Math.min(60000, 1000 * 2 ** Math.min(q.fails - 1, 6)));
      if (q.retry.unref) q.retry.unref();
      break;
    }
  }
  q.busy = false;
}
// Shutdown: written before this returns. Its own .tmp name, so a save still under way can't mix with it.
function writeSync(f, data) {
  const q = st(f), json = JSON.stringify(data);
  q.gen++; q.pending = null; if (q.retry) { clearTimeout(q.retry); q.retry = null; }
  fs.writeFileSync(f + '.tmp-end', json);
  keepBak(f, q);
  fs.renameSync(f + '.tmp-end', f);
  q.good = true; q.fails = 0;
}
const failing = () => [...files].filter(([, q]) => q.fails).map(([f]) => f);
module.exports = { read, write, writeSync, failing, hooks };
