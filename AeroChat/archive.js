// Messages that no longer fit in memory (server.js keeps the newest 1,000 a room and 2,000 a DM) go here instead of being thrown away:
// <data>/archive/<chat>/<month>-<part>.gz, one message a line. Pictures and files stay in their own folders; a line only names them.
// All of it together stays under CAP; then the oldest months go first. A part stays small, so a search never needs much memory.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { promisify } = require('util');
const gunzip = promisify(zlib.gunzip);
const LIMITS = { cap: 200 * 1048576, part: 512 * 1024, look: 60 }; // look: the most parts one search opens
const NAME = /^(\d{4}-\d{2})-(\d{3})\.gz$/;
let root = '', total = null;

const init = dataDir => { root = path.join(dataDir, 'archive'); total = null; };
const dirOf = (kind, key) => path.join(root, kind + '-' + crypto.createHash('sha256').update(String(key)).digest('hex').slice(0, 24)); // names can hold anything
const parts = d => { try { return fs.readdirSync(d).filter(f => NAME.test(f)).sort(); } catch { return []; } };
const sizeOf = f => { try { return fs.statSync(f).size; } catch { return 0; } };
function all() { // every part of every chat
  let dirs = []; try { dirs = fs.readdirSync(root); } catch { return []; }
  return dirs.flatMap(d => parts(path.join(root, d)).map(f => ({ f: path.join(root, d, f), name: f, size: sizeOf(path.join(root, d, f)) })));
}
const slim = m => ({ id: m.id, from: m.from, ts: m.ts, ...(m.text ? { text: m.text } : {}), ...(m.poll ? { poll: { q: m.poll.q, opts: (m.poll.opts || []).map(o => ({ t: o.t })) } } : {}), ...(m.file ? { file: m.file } : {}), ...(m.pic ? { pic: m.pic } : {}), ...(m.reply ? { reply: m.reply } : {}) });

// Keeps these messages. Throws when the disk says no: the caller then holds on to them.
function add(kind, key, list) {
  const months = new Map();
  for (const m of list) if (m && !m.sys && !m.call && m.from && m.ts) { const k = new Date(m.ts).toISOString().slice(0, 7); months.set(k, [...(months.get(k) || []), slim(m)]); }
  if (!months.size) return;
  const d = dirOf(kind, key); fs.mkdirSync(d, { recursive: true });
  if (total === null) total = all().reduce((n, x) => n + x.size, 0);
  for (const [month, ms] of months) {
    const last = parts(d).filter(f => f.startsWith(month)).pop(), n = last ? +NAME.exec(last)[2] : 0, old = last ? sizeOf(path.join(d, last)) : 0;
    const more = last && old < LIMITS.part, f = path.join(d, `${month}-${String(more ? n : n + 1).padStart(3, '0')}.gz`);
    const add = zlib.gzipSync(ms.map(m => JSON.stringify(m) + '\n').join('')); // gzip pieces in a row are one valid file
    const h = fs.openSync(f + '.tmp', 'w'); // next to it, then swapped in: a crash never leaves half a part
    try { fs.writeSync(h, more ? Buffer.concat([fs.readFileSync(f), add]) : add); fs.fsyncSync(h); } finally { fs.closeSync(h); }
    fs.renameSync(f + '.tmp', f); total += add.length;
  }
  if (total > LIMITS.cap) for (const x of all().sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) { if (total <= LIMITS.cap) break; fs.unlinkSync(x.f); total -= x.size; }
}
// Newest first: calls each(message) until it returns false. after and before skip whole months.
async function each(kind, key, { after = 0, before = Infinity }, fn) {
  const d = dirOf(kind, key), from = after > 0 ? new Date(after).toISOString().slice(0, 7) : '', to = before < 8e15 ? new Date(before).toISOString().slice(0, 7) : '9';
  let n = 0;
  for (const f of parts(d).reverse()) {
    if (f.slice(0, 7) < from || f.slice(0, 7) > to) continue;
    if (++n > LIMITS.look) return;
    let text; try { text = String(await gunzip(await fs.promises.readFile(path.join(d, f)), { maxOutputLength: 64 * 1048576 })); } catch { continue; } // gone or damaged: the others still count
    const lines = text.split('\n');
    for (let i = lines.length - 1; i >= 0; i--) { if (!lines[i]) continue; let m; try { m = JSON.parse(lines[i]); } catch { continue; } if (fn(m) === false) return; }
  }
}
function drop(kind, key) { fs.rmSync(dirOf(kind, key), { recursive: true, force: true }); total = null; } // the chat was cleared or deleted: so is its past
const has = (kind, key) => parts(dirOf(kind, key)).length > 0;
module.exports = { init, add, each, has, drop, LIMITS, _dirOf: dirOf, _parts: parts };
