// Sends a COMMIT to the live server. The files come out of git, never from loose files in a folder, so what is live always has a commit.
//   node tools/sync.js            -> only shows what the live server runs and what would change
//   node tools/sync.js server     -> saves a small copy of the data, sends this commit, restarts the chat (a few seconds). Ask Joey first.
//   node tools/sync.js hot        -> the same without a restart; refused when a server file changed
//   node tools/sync.js rollback   -> puts back the code from before the last send and restarts
//   node tools/sync.js app        -> puts desktop/dist/AeroChat-Setup.exe up as the newest desktop app (apps then tell people about it)
// It stops when: something in AeroChat/ isn't committed, or the live commit isn't in this branch (somebody else's work would be undone).
// --force skips the second check. Run it from any checkout or worktree.
// How to reach the live server is private: .aerochat-server.json in your user folder, never in this repo.
// Fields: host (user@address), key (file name in .ssh), root (server folder), service, wrecks.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os'), { spawnSync } = require('child_process');
const SRC = path.join(__dirname, '..');
const CFG_FILE = path.join(os.homedir(), '.aerochat-server.json');
let CFG = null;
try { CFG = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8').replace(/^\uFEFF/, '')); } catch { /* told below */ }
if (!CFG || !(CFG.host && CFG.key && CFG.root && CFG.service)) { console.error(`Missing or incomplete ${CFG_FILE}: nothing was sent.`); process.exit(1); }
const KEY = path.join(os.homedir(), '.ssh', CFG.key), HOST = CFG.host, SERVICE = CFG.service;
const BASE = CFG.root, APP = BASE + '/app';
const SERVER_FILES = ['server.js', 'civ.js', 'pet.js', 'whatsnew.js', 'store.js', 'archive.js']; // changing these needs a restart
const isServer = f => SERVER_FILES.includes(f) || /^civ\/[\w-]+\.js$/.test(f); // the game's own files are in civ/
const isLive = f => isServer(f) || /^public\/.+\.(js|css|html|png|jpg|svg|webp)$/.test(f);
const mode = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '', FORCE = process.argv.includes('--force');
const stop = m => { console.log('STOPPED: ' + m + '\nNothing was sent.'); process.exit(1); };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

function git(...a) {
  const r = spawnSync('git', ['-C', SRC, ...a], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`git ${a[0]}: ${String(r.stderr || r.error).trim()}`);
  return r.stdout;
}
function ssh(cmd, input) {
  const r = spawnSync(process.env.AEROCHAT_SSH || 'ssh', ['-i', KEY, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', HOST, cmd], { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`server command failed (${cmd.slice(0, 60)}): ${String(r.stderr || r.error).trim()}`);
  return String(r.stdout);
}
function restart() {
  const out = ssh(`systemctl restart ${SERVICE} && sleep 3; systemctl is-active ${SERVICE}; curl -s -o /dev/null -w "page %{http_code}\\n" http://127.0.0.1:8790/; true`).trim();
  console.log(out);
  if (!/^active/m.test(out) || !/page 200/.test(out)) { console.log('THE CHAT IS NOT RUNNING RIGHT. Undo with: node tools/sync.js rollback   (log: journalctl -n 50, for the chat\'s service)'); process.exit(1); }
}

if (!['', 'server', 'hot', 'rollback', 'app'].includes(mode)) stop(`there is no "${mode}". See the top of tools/sync.js.`);
if (mode === 'rollback') {
  ssh(`test -d ${APP}.prev && rm -rf ${APP}.bad && mv ${APP} ${APP}.bad && mv ${APP}.prev ${APP}`);
  console.log('put back the previous code (the pushed code is in app.bad)');
  restart();
  process.exit(0);
}
if (mode === 'app') {
  const exe = path.join(SRC, 'desktop', 'dist', 'AeroChat-Setup.exe');
  if (!fs.existsSync(exe)) stop('there is no desktop/dist/AeroChat-Setup.exe. Build it first (README, "Building the desktop app").');
  const b = fs.readFileSync(exe), version = JSON.parse(fs.readFileSync(path.join(SRC, 'desktop', 'package.json'))).version, D = BASE + '/downloads';
  ssh(`mkdir -p ${D} && cat > ${D}/AeroChat-Setup.exe.new`, b);
  if (!ssh(`sha256sum ${D}/AeroChat-Setup.exe.new`).startsWith(sha(b))) stop('the installer arrived damaged. Try again.');
  ssh(`cat > ${D}/latest.json.new && mv ${D}/AeroChat-Setup.exe.new ${D}/AeroChat-Setup.exe && mv ${D}/latest.json.new ${D}/latest.json && chmod -R a+rX ${D}`, JSON.stringify({ version, size: b.length, sha256: sha(b) }));
  console.log(`AeroChat ${version} is up (${(b.length / 1048576).toFixed(0)} MB). Apps check every 6 hours.`);
  process.exit(0);
}

// what this commit holds
const dirty = String(git('status', '--porcelain', '--', '.')).trim();
if (dirty) { if (mode) stop('these changes are not committed:\n' + dirty); console.log('Not committed yet (would not be sent):\n' + dirty + '\n'); }
const head = String(git('rev-parse', 'HEAD')).trim(), prefix = String(git('rev-parse', '--show-prefix')).trim();
const tree = new Map(), want = []; // live file -> its bytes in the commit
for (const line of String(git('ls-tree', '-r', '-z', '--full-tree', 'HEAD', '--', ...(prefix ? [prefix] : []))).split('\0').filter(Boolean)) {
  const f = line.slice(line.indexOf('\t') + 1).slice(prefix.length);
  if (isLive(f)) want.push([f, line.split(/\s+/)[2]]);
}
{ // all files from one git process (one per file took half a minute)
  const r = spawnSync('git', ['-C', SRC, 'cat-file', '--batch'], { input: want.map(x => x[1]).join('\n') + '\n', maxBuffer: 1 << 29 });
  if (r.status !== 0) stop('git cat-file: ' + (r.stderr || r.error));
  let at = 0;
  for (const [f, id] of want) {
    const nl = r.stdout.indexOf(10, at), [got, kind, size] = r.stdout.subarray(at, nl).toString().split(' ');
    if (got !== id || kind !== 'blob') stop(`could not read ${f} from git`);
    tree.set(f, r.stdout.subarray(nl + 1, nl + 1 + +size)); at = nl + 1 + +size + 1;
  }
}
const missing = SERVER_FILES.filter(f => !tree.has(f)); if (missing.length) stop('the commit has no ' + missing.join(', '));

// what the server runs
const remote = new Map();
// every file's hash, then for text files the hash without \r (files sent the old way have Windows line endings)
const listing = ssh(`cd ${APP} && find . -type f -exec sha256sum {} + && echo == && for f in *.js civ/*.js public/*.js public/*.css public/*.html; do [ -f "$f" ] && echo "$(tr -d '\\r' < "$f" | sha256sum | cut -c1-64)  ./$f"; done; true`).split('\n==\n');
listing.forEach((part, i) => { for (const line of part.split('\n')) { const m = /^(\w{64}) [ *]\.\/(.+)$/.exec(line); if (m) { const r = remote.get(m[2]) || [m[1], m[1]]; r[i] = m[1]; remote.set(m[2], r); } } });
const live = ssh(`cat ${APP}/COMMIT 2>/dev/null; true`).trim();
const text = f => /\.(js|css|html|svg)$/.test(f);
const diff = [...tree].filter(([f, b]) => { const r = remote.get(f); return !r || (text(f) ? r[1] !== sha(Buffer.from(b.toString('latin1').replace(/\r/g, ''), 'latin1')) : r[0] !== sha(b)); }).map(([f]) => f); // line endings don't count
const needsRestart = diff.filter(isServer);
console.log(`this commit: ${head.slice(0, 7)} ${String(git('log', '-1', '--format=%s')).trim()}`);
console.log(`live server: ${live ? live.slice(0, 7) : 'no commit recorded (sent the old way)'}`);
console.log(diff.length ? `${diff.length} file(s) to send: ${diff.join(', ')}` : 'in sync');
if (live && spawnSync('git', ['-C', SRC, 'merge-base', '--is-ancestor', live, 'HEAD']).status !== 0) {
  const m = `the live commit ${live.slice(0, 7)} is not part of this branch: sending would undo it. Merge it first.`;
  if (mode && !FORCE) stop(m); console.log('⚠ ' + m);
}
if (!mode) process.exit(0);
if (!diff.length) { console.log('nothing to send'); process.exit(0); }
if (mode === 'hot' && needsRestart.length) stop(`${needsRestart.join(', ')} changed too, and need a restart: use "server" (ask Joey first).`);

// send: the commit's bytes, in one go, next to a copy of what was there
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aero-send-'));
try {
  for (const f of diff) { const p = path.join(tmp, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, tree.get(f)); }
  fs.writeFileSync(path.join(tmp, 'COMMIT'), head + '\n');
  const t = spawnSync('tar', ['-czf', '-', '-C', tmp, '.'], { maxBuffer: 1 << 28 });
  if (t.status !== 0) stop('tar failed: ' + t.stderr);
  if (mode === 'server') {
    // A copy of the data first, without what people sent (kept 24 hours only) and the archive of old messages: under 1 MB. The newest 10 stay (the owner's choice, 2026-12-28).
    // Put one back by hand: stop the service, unpack it in data, start the service. rollback only changes the code.
    if (!/^\/[\w-]+\/[\w./-]*[\w-]$/.test(BASE) || BASE.includes('..')) stop('the root in the server settings looks wrong: ' + BASE);
    ssh(`rm -rf ${BASE}/backups/*/dmfiles ${BASE}/backups/*/pics`);
    const U = `${BASE}/backups/updates`, name = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.tgz';
    // tar's 1 means a file was saved while it read: fine, they are swapped in whole. Anything worse stops the send
    const size = ssh(`umask 077; mkdir -p ${U} && { tar -czf ${U}/${name}.part --exclude=./pics --exclude=./dmfiles --exclude=./archive -C ${BASE}/data . || [ $? -eq 1 ]; } && tar -tzf ${U}/${name}.part | grep -qx ./accounts.json && mv ${U}/${name}.part ${U}/${name} && ls -1 ${U}/*.tgz | sort -r | tail -n +11 | xargs -r rm -- && stat -c %s ${U}/${name}`).trim();
    console.log(`data copy: backups/updates/${name} (${Math.ceil(size / 1024)} KB)`);
  }
  ssh(`set -e; rm -rf ${APP}.prev; cp -a ${APP} ${APP}.prev; tar -xzf - -C ${APP}; chown -R ${SERVICE}:${SERVICE} ${APP}`, t.stdout);
  console.log(`sent ${diff.length} file(s) of ${head.slice(0, 7)}`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (mode === 'server') restart();
