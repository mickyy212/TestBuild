// Page files: version tag (ETag), 304 when unchanged, compressed text, new tag after a hot copy. Port 8840, throwaway data.
process.env.PORT = '8840';
const path = require('path'), fs = require('fs'), http = require('http'), zlib = require('zlib');
const DATA = path.join(__dirname, 'testdata-static');
fs.rmSync(DATA, { recursive: true, force: true });
const chat = require('../server.js');
const results = [];
const check = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
const get = (p, headers = {}) => new Promise(resolve => http.get({ host: '127.0.0.1', port: 8840, path: p, headers }, res => {
  const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => resolve({ status: res.statusCode, h: res.headers, body: Buffer.concat(parts) }));
}));
const unzip = r => r.h['content-encoding'] === 'br' ? zlib.brotliDecompressSync(r.body) : r.h['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.body) : r.body;
const PUB = path.join(__dirname, '..', 'public');

(async () => {
  await chat.start({ dataDir: DATA, log: () => {} });
  let before = 0, after = 0, repeat = 0;
  for (const p of ['/', '/civ-ui.js', '/art.js', '/scene.css', '/voice.js']) {
    const disk = fs.readFileSync(path.join(PUB, p === '/' ? 'index.html' : p.slice(1)));
    const plain = await get(p);
    const br = await get(p, { 'Accept-Encoding': 'gzip, deflate, br' });
    const gz = await get(p, { 'Accept-Encoding': 'gzip' });
    check(`${p} plain is the file`, plain.status === 200 && plain.body.equals(disk) && !plain.h['content-encoding']);
    check(`${p} brotli unpacks to the file`, br.h['content-encoding'] === 'br' && unzip(br).equals(disk) && br.h.vary === 'Accept-Encoding');
    check(`${p} gzip unpacks to the file`, gz.h['content-encoding'] === 'gzip' && unzip(gz).equals(disk));
    check(`${p} keeps no-cache`, br.h['cache-control'] === 'no-cache');
    const again = await get(p, { 'Accept-Encoding': 'br', 'If-None-Match': br.h.etag });
    check(`${p} unchanged -> 304, nothing sent`, again.status === 304 && again.body.length === 0 && again.h.etag === br.h.etag);
    before += disk.length; after += br.body.length; repeat += again.body.length;
  }
  // an art picture: not compressed again, still tagged, long cache kept
  const art = fs.readdirSync(path.join(PUB, 'art')).find(f => /^px-[a-z0-9-]+\.png$/.test(f));
  const a = await get('/art/' + art, { 'Accept-Encoding': 'br' });
  check('art png sent as is, tagged, 1-day cache', a.status === 200 && !a.h['content-encoding'] && a.h.etag && a.h['cache-control'] === 'public, max-age=86400');
  check('art png 304', (await get('/art/' + art, { 'If-None-Match': a.h.etag })).status === 304);
  check('unknown file still 404', (await get('/nope.js')).status === 404 && (await get('/art/nope-nope.png')).status === 404);

  // hot copy: a changed file gets a new tag at once and the old tag no longer matches
  const f = path.join(PUB, 'handmade.js'), orig = fs.readFileSync(f), st = fs.statSync(f);
  try {
    const t1 = (await get('/handmade.js')).h.etag;
    fs.writeFileSync(f, Buffer.concat([orig, Buffer.from('\n// hot copy test\n')]));
    const r2 = await get('/handmade.js', { 'If-None-Match': t1 });
    check('hot-copied file: new tag, full new body', r2.status === 200 && r2.h.etag !== t1 && r2.body.toString().includes('hot copy test'));
  } finally { fs.writeFileSync(f, orig); fs.utimesSync(f, st.atime, st.mtime); }

  console.log(results.join('\n'));
  console.log(`\nfirst load ${before} -> ${after} bytes (${(before / after).toFixed(1)}x smaller); repeat load ${repeat} bytes`);
  const fails = results.filter(r => r.startsWith('FAIL')).length;
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
