// The desktop app's own update (desktop/update.js): only a newer, complete and unchanged installer gets through. Port 8893.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const U = require('../desktop/update.js'), PORT = '8893', DIR = path.join(__dirname, 'testdata-update');
let bad = 0; const check = (n, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : '  ' + x}`); };
const EXE = crypto.randomBytes(300000), sha = b => crypto.createHash('sha256').update(b).digest('hex');
let serve = EXE, code = 200, hits = 0;
const srv = http.createServer((q, r) => { hits++; r.writeHead(code); r.end(code === 200 ? serve : 'no'); });
const fails = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
(async () => {
  fs.rmSync(DIR, { recursive: true, force: true }); await new Promise(r => srv.listen(+PORT, '127.0.0.1', r));
  const url = `http://127.0.0.1:${PORT}/app/AeroChat-Setup.exe`, d = { version: '1.3.0', size: EXE.length, sha256: sha(EXE) };
  check('a newer version is offered', U.offer(d, '1.2.0')?.version === '1.3.0');
  check('the same or an older one is not', !U.offer(d, '1.3.0') && !U.offer(d, '2.0.0'));
  check('odd answers are not', !U.offer(null, '1.0.0') && !U.offer({ ...d, sha256: 'x' }, '1.0.0') && !U.offer({ ...d, size: 9e9 }, '1.0.0') && !U.offer({ ...d, version: '../9' }, '1.0.0'));
  const u = U.offer(d, '1.0.0'), seen = [], f = await U.download(url, u, DIR, { progress: p => seen.push(p) });
  check('downloaded, byte for byte', fs.readFileSync(f).equals(EXE) && path.dirname(f) === DIR && seen.at(-1) === 100);
  const n = hits; await U.download(url, u, DIR); check('not fetched twice', hits === n);
  fs.writeFileSync(f, 'swapped'); check('a file changed on the disk is noticed', !await U.good(f, u));
  serve = Buffer.from(EXE); serve[1000] ^= 1; check('a damaged download is refused', /damaged/.test(await fails(() => U.download(url, u, DIR))) && !fs.readdirSync(DIR).length, fs.readdirSync(DIR).join());
  serve = EXE.subarray(0, 1000); check('a cut-off one too', /damaged/.test(await fails(() => U.download(url, u, DIR))));
  serve = Buffer.concat([EXE, EXE]); check('and one that is too big', /bigger/.test(await fails(() => U.download(url, u, DIR))));
  code = 404; check('no file on the server', /404/.test(await fails(() => U.download(url, u, DIR))));
  srv.close(); fs.rmSync(DIR, { recursive: true, force: true });
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
