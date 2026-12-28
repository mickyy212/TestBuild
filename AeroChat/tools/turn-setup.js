// Sets up the relay that calls use when two people can't reach each other directly (phones on mobile data, strict networks). Run once.
//   node tools/turn-setup.js        -> only shows what is there and what it would do
//   node tools/turn-setup.js go     -> installs coturn on the chat's server, opens its ports, and RESTARTS THE CHAT. Ask Joey first.
//   node tools/turn-setup.js off    -> stops the relay, closes the ports, restarts the chat; calls go back to direct only
// The password is made on the server and never leaves it. Sized for a 512 MB droplet: 40 ports, memory capped at 64 MB, 3 Mbit/s a call side.
// Good to know: people on a call learn the server's own address (without a relay they only see each other's).
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const mode = process.argv[2] || '';
if (!['', 'go', 'off'].includes(mode)) { console.error('Use: node tools/turn-setup.js [go|off]'); process.exit(1); }
const CFG = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.aerochat-server.json'), 'utf8').replace(/^\uFEFF/, ''));
if (!/^[\w@.-]+$/.test(CFG.service)) { console.error('The service name in the server settings looks wrong.'); process.exit(1); }
const PORTS = '49160:49199', DROP = `/etc/systemd/system/${CFG.service}.service.d`;
const restart = `systemctl daemon-reload; systemctl restart ${CFG.service}; sleep 3; echo "chat: $(systemctl is-active ${CFG.service}), page $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8790/)"`;
const LOOK = `echo "relay: $(systemctl is-active coturn 2>/dev/null)"; free -m | sed -n 2p; df -h / | tail -1; ls ${DROP}/turn.conf 2>/dev/null || echo "chat has no relay settings"; ufw status | grep -E '3478|49160' || echo "relay ports closed"`;
const GO = `set -e
export DEBIAN_FRONTEND=noninteractive
command -v turnserver >/dev/null || { apt-get update -q </dev/null >/dev/null; apt-get install -y -q --no-install-recommends coturn </dev/null; apt-get clean; } # not from stdin: that is this script
IP=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \\([0-9.]*\\).*/\\1/p')
[ -n "$IP" ] || { echo "no public address found"; exit 1; }
SECRET=$(sed -n 's/^static-auth-secret=//p' /etc/turnserver.conf 2>/dev/null | head -1); [ -n "$SECRET" ] || SECRET=$(openssl rand -hex 32)
umask 077
[ ! -f /etc/turnserver.conf ] || [ -f /etc/turnserver.conf.before-aerochat ] || cp /etc/turnserver.conf /etc/turnserver.conf.before-aerochat
cat > /etc/turnserver.conf <<EOF
listening-port=3478
listening-ip=$IP
relay-ip=$IP
min-port=49160
max-port=49199
fingerprint
use-auth-secret
static-auth-secret=$SECRET
realm=aerochat
total-quota=24
user-quota=8
max-bps=375000
no-tls
no-dtls
no-cli
no-tcp-relay
no-multicast-peers
no-software-attribute
simple-log
log-file=/dev/null
denied-peer-ip=0.0.0.0-0.255.255.255
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=100.64.0.0-100.127.255.255
denied-peer-ip=127.0.0.0-127.255.255.255
denied-peer-ip=169.254.0.0-169.254.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
EOF
chown root:turnserver /etc/turnserver.conf; chmod 640 /etc/turnserver.conf
[ ! -f /etc/default/coturn ] || sed -i 's/^#\\?TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn
mkdir -p /etc/systemd/system/coturn.service.d ${DROP}
printf '[Service]\\nMemoryMax=64M\\n' > /etc/systemd/system/coturn.service.d/small.conf
printf '[Service]\\nEnvironment=AEROCHAT_TURN_HOST=%s\\nEnvironment=AEROCHAT_TURN_SECRET=%s\\n' "$IP" "$SECRET" > ${DROP}/turn.conf
chmod 600 ${DROP}/turn.conf
ufw allow 3478/udp >/dev/null; ufw allow 3478/tcp >/dev/null; ufw allow ${PORTS}/udp >/dev/null
systemctl daemon-reload; systemctl enable -q coturn; systemctl restart coturn; sleep 2
systemctl is-active -q coturn || { echo "the relay did not start; the chat was left alone"; rm -f ${DROP}/turn.conf; systemctl daemon-reload; exit 1; }
${restart}
${LOOK}`;
const OFF = `systemctl disable -q --now coturn; rm -f ${DROP}/turn.conf; ufw delete allow 3478/udp >/dev/null; ufw delete allow 3478/tcp >/dev/null; ufw delete allow ${PORTS}/udp >/dev/null
${restart}
${LOOK}`;
if (!mode) console.log('Would install coturn (about 5 MB), open 3478 (udp, tcp) and 49160-49199 (udp), give the chat the relay\'s password and restart it. Now:');
const r = spawnSync(process.env.AEROCHAT_SSH || 'ssh', ['-i', path.join(os.homedir(), '.ssh', CFG.key), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', CFG.host, 'bash -s'], { input: { '': LOOK, go: GO, off: OFF }[mode], encoding: 'utf8' });
console.log(r.stdout.trim()); if (r.status !== 0) { console.error((r.stderr || String(r.error || '')).trim().slice(-800)); process.exit(1); }
