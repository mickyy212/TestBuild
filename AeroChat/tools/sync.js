// Shows (and copies) what differs between the working copy, the git repo folder and the live server.
//   node tools/sync.js            -> list differences only
//   node tools/sync.js repo       -> copy changed files into the repo folder (then commit there)
//   node tools/sync.js hot        -> copy changed page files (public/*) to the live server: live now, no restart
//   node tools/sync.js server     -> copy changed page + server files (server.js, civ.js, pet.js, whatsnew.js), back up the data, restart (a few seconds)
//   node tools/sync.js rollback   -> put back the code from before the last hot/server push and restart
// The live chat runs on a server (since 2026-12-17); how to reach it is in a private file (see CFG_FILE).
// The working copy (this folder) is the source of truth.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const SRC = path.join(__dirname, '..');
const REPO = 'C:/Users/Fekre/ClaudeFiles/OutThereSharedWrecks/AeroChat';
// Server details are private: they live in .aerochat-server.json in your user folder, never in this repo.
// Fields: host (user@address), key (file name in .ssh), root (server folder), service, wrecks.
const CFG_FILE = path.join(require('os').homedir(), '.aerochat-server.json');
let CFG = null;
try { CFG = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8').replace(/^\uFEFF/, '')); } catch {}
if (CFG && !(CFG.host && CFG.key && CFG.root && CFG.service)) CFG = null;
if (!CFG && process.argv[2] !== 'repo') { console.error(`Missing or incomplete ${CFG_FILE}: nothing was sent.`); process.exit(1); }
CFG = CFG || {};
const KEY = path.join(require('os').homedir(), '.ssh', CFG.key || '');
const HOST = CFG.host;
const ROOT = CFG.root, SERVICE = CFG.service;
const APP = ROOT + '/app';
const SERVER_FILES = ['server.js', 'civ.js', 'pet.js', 'whatsnew.js']; // changing these needs a restart (server.js loads whatsnew.js)
const SKIP = /^(node_modules|dist|data-backup|uidata-|testdata-|\.runlogs|.*\.png$|.*\.json$|.*\.exe$)/;

function ssh(cmd, input) {
  const r = spawnSync('ssh', ['-i', KEY, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', HOST, cmd], { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`server command failed (${cmd.slice(0, 60)}): ${String(r.stderr || r.error).trim()}`);
  return String(r.stdout);
}
function remoteHashes() {
  const m = new Map();
  for (const line of ssh(`cd ${APP} && find . -type f -exec sha256sum {} +`).split('\n')) {
    const [h, f] = line.trim().split(/\s+/); if (f) m.set(f.replace(/^\.\//, ''), h);
  }
  return m;
}
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
// Sends files to the server, keeping the code that was there as app.prev (for rollback).
function push(list) {
  const t = spawnSync('tar', ['-czf', '-', '-C', SRC, ...list], { maxBuffer: 1 << 28 });
  if (t.status !== 0) throw new Error('tar failed: ' + t.stderr);
  ssh(`rm -rf ${APP}.prev && cp -a ${APP} ${APP}.prev && tar -xzf - -C ${APP} && chown -R ${SERVICE}:${SERVICE} ${APP}`, t.stdout);
}
function restart() {
  console.log(ssh(`systemctl restart ${SERVICE} && sleep 3 && systemctl is-active ${SERVICE} && curl -s -o /dev/null -w "page %{http_code}\\n" http://127.0.0.1:8790/`).trim());
}

function walk(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (SKIP.test(e.name) || e.name.startsWith('.')) continue;
    if (e.isDirectory()) { if (['public', 'tests', 'tools', 'desktop'].includes(r.split('/')[0]) && !/desktop\/(node_modules|dist)/.test(r)) out.push(...walk(dir, r)); }
    else out.push(r);
  }
  return out;
}
const same = (a, b) => fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b));
const files = walk(SRC).filter(f => /\.(js|html|css|md|nsh|ps1)$/.test(f) || f === 'desktop/package.json');
const mode = process.argv[2];

const repoDiff = files.filter(f => fs.existsSync(path.join(SRC, f)) && !same(path.join(SRC, f), path.join(REPO, f)));
console.log(`repo folder: ${repoDiff.length ? repoDiff.length + ' changed: ' + repoDiff.join(', ') : 'in sync'}`);

if (mode === 'repo') {
  for (const f of repoDiff) { fs.mkdirSync(path.dirname(path.join(REPO, f)), { recursive: true }); fs.copyFileSync(path.join(SRC, f), path.join(REPO, f)); }
  console.log(`copied ${repoDiff.length} file(s) into the repo folder`);
}

if (mode === 'rollback') {
  ssh(`test -d ${APP}.prev && rm -rf ${APP}.bad && mv ${APP} ${APP}.bad && mv ${APP}.prev ${APP}`);
  console.log('put back the previous code (the pushed code is in app.bad)');
  restart();
} else if (mode !== 'repo') {
  const remote = remoteHashes();
  // page art (png) counts for the server too: new pictures in public/art must reach it
  const liveFiles = [...files.filter(f => f.startsWith('public/') || SERVER_FILES.includes(f)),
    ...walkAll(path.join(SRC, 'public')).filter(f => f.endsWith('.png'))];
  const liveDiff = [...new Set(liveFiles)].filter(f => remote.get(f) !== sha(path.join(SRC, f)));
  const serverDiff = liveDiff.filter(f => SERVER_FILES.includes(f));
  const page = liveDiff.filter(f => f.startsWith('public/'));
  console.log(`live server: ${liveDiff.length ? liveDiff.length + ' changed: ' + liveDiff.join(', ') : 'in sync'}`);
  if (serverDiff.length && mode !== 'server') console.log(`  ⚠ server files differ (${serverDiff.join(', ')}): use \`node tools/sync.js server\` (restarts the chat for a few seconds; ask Joey first).`);
  if (mode === 'hot') {
    if (page.length) push(page);
    console.log(`hot-copied ${page.length} page file(s) to the server (live now, no restart)`);
  }
  if (mode === 'server') {
    if (!liveDiff.length) { console.log('nothing to send'); process.exit(0); }
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    ssh(`mkdir -p ${ROOT}/backups && cp -a ${ROOT}/data ${ROOT}/backups/${stamp} && ls -1d ${ROOT}/backups/* | head -n -20 | xargs -r rm -rf`);
    console.log(`backed up the server's data to ${ROOT}/backups/${stamp}`);
    push(liveDiff);
    console.log(`sent ${liveDiff.length} file(s); restarting`);
    restart();
  }
}

function walkAll(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) out.push(...walkAll(dir, r)); else out.push('public/' + r);
  }
  return out;
}
