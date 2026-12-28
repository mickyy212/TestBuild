// Fetches a newer desktop app and checks it before anything runs. Kept apart from main.js so tests can run it without Electron.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { newer } = require('./links');
const MAX = 600 * 1048576;

// latest.json from the chat server -> { version, size, sha256 }, or null when it isn't newer or doesn't look right
function offer(d, have) {
  if (!d || !newer(d.version, have)) return null;
  if (!Number.isInteger(d.size) || d.size < 1 || d.size > MAX || !/^[0-9a-f]{64}$/.test(String(d.sha256))) return null;
  return { version: String(d.version), size: d.size, sha256: d.sha256 };
}
function hashOf(file) {
  return new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(file).on('error', no).on('data', b => h.update(b)).on('end', () => ok(h.digest('hex'))); });
}
const good = async (file, u) => { try { return fs.statSync(file).size === u.size && await hashOf(file) === u.sha256; } catch { return false; } };

// Downloads the installer into dir and returns its path. Throws when it is cut off, too big, or not the file latest.json described.
async function download(url, u, dir, { fetch: get = fetch, progress = () => {} } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const name = `AeroChat-Setup-${u.version}.exe`, file = path.join(dir, name), part = file + '.part';
  if (await good(file, u)) return file; // fetched earlier, put off with "Later"
  for (const f of fs.readdirSync(dir)) if (/^AeroChat-Setup-[\d.]+\.exe(\.part)?$/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
  const r = await get(url);
  if (!r.ok || !r.body) throw new Error('the server answered ' + r.status);
  const out = await fs.promises.open(part, 'w'); let n = 0, told = -1;
  try {
    for await (const b of r.body) {
      n += b.length; if (n > u.size) throw new Error('the download is bigger than it should be');
      await out.write(b);
      const p = Math.floor(n / u.size * 100); if (p !== told) progress(told = p);
    }
  } finally { await out.close(); }
  if (!await good(part, u)) { fs.rmSync(part, { force: true }); throw new Error('the download arrived damaged'); }
  fs.renameSync(part, file);
  return file;
}
module.exports = { offer, download, good };
