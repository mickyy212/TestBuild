// Stage 39: Star Colonies on a phone: a quick check-in instead of the big game screens (those need a wide screen).
// What needs you, every timer, one button that collects and harvests everything, and the Hub, Hangar and Defense menus. Loaded on the first tap.
window.AeroCheckin = function ({ el, api, toast, makeWindow, serverNow, openHub, openHangar, openDefense }) {
  let RES = null, BUILD = {};
  const amounts = o => Object.entries(o || {}).map(([k, n]) => [k, Math.floor(n)]).filter(([k, n]) => n > 0 && RES[k]).map(([k, n]) => `${RES[k].name} ${n.toLocaleString()}`).join(' · ');
  const left = t => { const s = Math.max(0, Math.ceil((t - serverNow()) / 1000)), m = Math.floor(s / 60); return m < 60 ? `${m}:${String(s % 60).padStart(2, '0')}` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} d ${Math.floor(m % 1440 / 60)} h`; };
  return async function open() {
    const { el: w, existed } = makeWindow('checkin', { title: 'Star Colonies', width: 380, height: 520 });
    const body = existed ? w.querySelector('.body') : el('div', { class: 'body checkin' });
    if (!existed) w.append(body);
    const go = (id, text, fn) => el('button', { class: 'btn', id, text, onclick: () => { w.close(); fn(); } });
    const menus = el('div', { class: 'ci-go' }, go('ciHub', 'Hub', openHub), go('ciHangar', 'Hangar', openHangar), go('ciDef', 'Defense', () => openDefense()));
    let timers = [], again = 0;
    const tick = setInterval(() => {
      if (!w.isConnected) return clearInterval(tick);
      for (const t of timers) { t.out.textContent = t.at > serverNow() ? left(t.at) : t.done; if (t.at <= serverNow() && t.at > serverNow() - 60000 && Date.now() - again > 15000) { again = Date.now(); draw(); } }
    }, 1000);
    async function draw() {
      const r = await api('civ.state', { static: !RES });
      if (!r.ok || !w.isConnected) return;
      if (r.body.static) { RES = r.body.static.RES; BUILD = r.body.static.BUILD; }
      const me = r.body.me;
      if (!me.home) { body.replaceChildren(el('p', { text: 'You don’t have a colony yet. Pick your home world to start.' }), go('ciFound', 'Pick a home world', () => openDefense())); return; }
      const cols = (await Promise.all(me.colonies.map(id => api('civ.colony', { planet: id }, { quiet: true })))).filter(x => x.ok).map(x => x.body.colony);
      if (!w.isConnected) return;
      const all = el('button', { class: 'btn green', id: 'ciAll', text: 'Collect and harvest everything' });
      all.onclick = async () => {
        all.disabled = true;
        const g = await api('civ.gather');
        if (g.ok) toast(amounts(g.body.got) ? `You got ${amounts(g.body.got)}.` : 'Nothing to collect yet.', { ms: 5000 });
        draw();
      };
      const t = serverNow(), raids = (me.invasions || []).filter(i => i.ownerKey === cols[0]?.ownerKey);
      timers = [];
      const timer = (text, at, done, red) => { const out = el('b', { text: at > t ? left(at) : done }); timers.push({ out, at, done }); return el('div', { class: 'ci-timer' + (red ? ' red' : '') }, el('span', { text }), out); };
      const rows = [...raids.map(i => timer(`Raid on ${i.planetName}`, i.hitAt, 'any second', true)),
        ...cols.flatMap(c => [...c.buildings.filter(b => b.done && b.done > t).map(b => timer(`${(BUILD[b.kind] || {}).name || 'Building'} on ${c.planet.name}`, b.done, 'done')),
          ...(ps => ps.length ? [timer(`Next crop on ${c.planet.name}`, Math.min(...ps.map(p => p.ready)), 'ready')] : [])(c.plots.filter(p => p.crop && p.ready > t))]),
        me.research ? timer('Research', me.research.done, 'done') : null, me.yard ? timer('New ship', me.yard.done, 'done') : null].filter(Boolean);
      body.replaceChildren(
        ...raids.map(i => el('div', { class: 'card ci-raid' }, el('div', { class: 'grow' }, el('b', { text: `${i.name} are heading for ${i.planetName}` })), el('button', { class: 'btn red', text: 'Defend', onclick: () => { w.close(); openDefense(i.planet); } }))),
        menus, all,
        rows.length ? el('div', { class: 'card ci-timers' }, el('div', { class: 'grow' }, el('b', { text: 'Timers' }), ...rows)) : '',
        ...cols.map(c => {
          const ripe = c.plots.filter(p => p.crop && p.ready <= t).length, empty = c.plots.filter(p => !p.crop).length, busy = c.buildings.filter(b => b.done && b.done > t).sort((a, b) => a.done - b.done)[0];
          const lines = [amounts(c.buf) ? 'Waiting: ' + amounts(c.buf) : 'Nothing to collect yet', ripe ? `${ripe} crop${ripe === 1 ? '' : 's'} ready to harvest` : null, empty ? `${empty} empty plot${empty === 1 ? '' : 's'}` : null,
            busy ? null : 'Builders are free'].filter(Boolean);
          return el('div', { class: 'card ci-colony' }, el('div', { class: 'grow' }, el('b', { text: c.planet.name }), ` · ${Math.floor(c.pop)} colonists`, ...lines.map(x => el('div', { class: 'sub', text: x }))));
        }),
        el('div', { class: 'card' }, el('div', { class: 'grow' }, el('b', { text: 'In storage' }), el('div', { class: 'sub', text: amounts(me.res) || 'Empty' }))));
    }
    draw();
  };
};
