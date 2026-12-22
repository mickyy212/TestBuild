// Stage 39: Star Colonies on a phone: a quick check-in instead of the big game screens (those need a wide screen).
// What needs you, one button that collects and harvests everything, and a way into the full game. Loaded on the first tap.
window.AeroCheckin = function ({ el, api, toast, makeWindow, serverNow, openFull }) {
  let RES = null;
  const amounts = o => Object.entries(o || {}).map(([k, n]) => [k, Math.floor(n)]).filter(([k, n]) => n > 0 && RES[k]).map(([k, n]) => `${RES[k].name} ${n.toLocaleString()}`).join(' · ');
  const left = t => { const m = Math.max(1, Math.round((t - serverNow()) / 60000)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} d ${Math.floor(m % 1440 / 60)} h`; };
  return async function open() {
    const { el: w, existed } = makeWindow('checkin', { title: 'Star Colonies', width: 380, height: 520 });
    const body = existed ? w.querySelector('.body') : el('div', { class: 'body checkin' });
    if (!existed) w.append(body);
    const full = el('button', { class: 'btn silver', id: 'ciFull', text: 'Open the full game', onclick: () => { w.close(); openFull(); } });
    async function draw() {
      const r = await api('civ.state', { static: !RES });
      if (!r.ok || !w.isConnected) return;
      if (r.body.static) RES = r.body.static.RES;
      const me = r.body.me;
      if (!me.home) { body.replaceChildren(el('p', { text: 'You don’t have a colony yet. Pick your home world in the full game. It’s easiest on a computer.' }), full); return; }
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
      body.replaceChildren(
        ...raids.map(i => el('div', { class: 'card ci-raid' }, el('b', { text: `${i.name} are heading for ${i.planetName}` }), el('div', { class: 'sub', text: 'Open the full game to defend it.' }))),
        all,
        ...cols.map(c => {
          const ripe = c.plots.filter(p => p.crop && p.ready <= t).length, empty = c.plots.filter(p => !p.crop).length, busy = c.buildings.filter(b => b.done && b.done > t).sort((a, b) => a.done - b.done)[0];
          const lines = [amounts(c.buf) ? 'Waiting: ' + amounts(c.buf) : 'Nothing to collect yet', ripe ? `${ripe} crop${ripe === 1 ? '' : 's'} ready to harvest` : null, empty ? `${empty} empty plot${empty === 1 ? '' : 's'}` : null,
            busy ? `Builders done in ${left(busy.done)}` : 'Builders are free'].filter(Boolean);
          return el('div', { class: 'card ci-colony' }, el('div', { class: 'grow' }, el('b', { text: c.planet.name }), ` · ${Math.floor(c.pop)} colonists`, ...lines.map(x => el('div', { class: 'sub', text: x }))));
        }),
        el('div', { class: 'card' }, el('div', { class: 'grow' }, el('b', { text: 'In storage' }), el('div', { class: 'sub', text: amounts(me.res) || 'Empty' }))),
        full);
    }
    draw();
  };
};
