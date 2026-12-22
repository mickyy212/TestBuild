// Stage 39: event nights above the chat, "What you missed", the Account tab (password, sign out everywhere) and the admin's cards for them.
// window.AeroExtras(tools from app.js) -> { nights, nightSoon, missed, accountPane, adminNights, resetCode }
window.AeroExtras = function ({ $, el, S, api, toast, ask, makeWindow, joinRoom, sfx, adminAct, serverNow }) {
  let nightList = [];
  const day = ts => { const d = new Date(ts), t = new Date(), diff = Math.round((new Date(ts).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', ...(d.getFullYear() !== t.getFullYear() ? { year: 'numeric' } : {}) }); };
  const when = ts => `${day(ts)} ${new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

  // ---------- event nights: the next one shows above the chat, for everyone ----------
  function nights(list) {
    nightList = list || nightList;
    const bar = $('nightBar'), n = nightList[0];
    bar.innerHTML = ''; bar.style.display = n ? '' : 'none';
    if (!n) return;
    const live = serverNow() >= n.at;
    bar.append(el('span', { class: 'grow' }, el('b', { text: n.title }), ` · ${live ? 'on now' : when(n.at)} · ${n.room}`,
      n.going.length ? el('span', { class: 'sub', title: n.going.join(', '), text: ` · ${n.going.length} going` }) : null,
      nightList.length > 1 ? el('span', { class: 'sub', text: ` · ${nightList.length - 1} more planned` }) : null));
    if (live) bar.append(el('button', { class: 'btn tiny green', text: 'Go there', onclick: () => joinRoom(n.room) }));
    else bar.append(el('button', { class: 'btn tiny ' + (n.mine ? 'silver' : 'green'), id: 'nightGo', title: n.mine ? 'You get a reminder 15 minutes before. Click if you can’t come.' : 'Get a reminder 15 minutes before', 'aria-pressed': n.mine ? 'true' : 'false',
      text: n.mine ? 'You’re in' : 'I’m in', onclick: () => api('night', { id: n.id, go: !n.mine }) }));
  }
  setInterval(() => nights(), 60000); // "on now" and "Tomorrow" change with the clock
  function nightSoon(d) {
    sfx('alert');
    toast(`${d.text} Click to go there.`, { ms: 12000, onclick: () => joinRoom(d.room) });
    if (window.aero) window.aero.notify('alert', 'AeroChat event', d.text);
  }

  // ---------- what you missed ----------
  function missed(m) {
    const { el: w } = makeWindow('missed', { title: 'What you missed', width: 380, height: Math.min(innerHeight - 40, 130 + m.rooms.length * 62) });
    const body = el('div', { class: 'body', style: { overflowY: 'auto', flex: '1' } }, el('p', { class: 'hint', text: `Since ${when(m.since)}` }));
    for (const r of m.rooms) body.append(el('div', { class: 'card missed-room' },
      el('span', { class: 'grow' }, el('b', { text: r.name }), ` · ${r.n >= 99 ? '99+' : r.n} new`, el('div', { class: 'sub', text: `${r.last.from}: ${r.last.text}` })),
      el('button', { class: 'btn tiny green', text: 'Read', onclick: () => { w.close(); joinRoom(r.name); } })));
    w.append(body);
  }

  // ---------- Preferences > Account ----------
  const phoneEndpoint = async () => { try { return window.AeroPush ? await window.AeroPush.endpoint() : ''; } catch { return ''; } }; // this phone keeps its notifications
  const keep = r => { if (localStorage.aeroRemember) localStorage.aeroRemember = r.body.remember; };
  function accountPane(p) {
    const f = (label, ac) => { const i = el('input', { type: 'password', maxlength: 64, autocomplete: ac, style: { width: '100%' } }); return [el('label', { class: 'field' }, label, i), i]; };
    const [l1, old] = f('Current password', 'current-password'), [l2, pw] = f('New password (at least 8 characters)', 'new-password'), [l3, pw2] = f('New password again', 'new-password');
    const go = el('button', { class: 'btn small green', id: 'pwGo', text: 'Change password' }), out = el('button', { class: 'btn small silver', id: 'outAll', text: 'Sign out everywhere else' });
    old.id = 'pwOld'; pw.id = 'pwNew'; pw2.id = 'pwNew2';
    go.onclick = async () => {
      if (!old.value || !pw.value) return toast('Fill in your current and your new password.', { err: true });
      if (pw.value !== pw2.value) return toast('The new passwords don’t match.', { err: true });
      go.disabled = true;
      const r = await api('password', { old: old.value, pw: pw.value, push: await phoneEndpoint() });
      go.disabled = false;
      if (!r.ok) return;
      keep(r); old.value = pw.value = pw2.value = '';
      toast('Password changed. Your other devices have to sign on again.', { ms: 6000 });
    };
    out.onclick = async () => { const r = await api('signoutall', { push: await phoneEndpoint() }); if (r.ok) { keep(r); toast('Signed out everywhere else.'); } };
    p.append(el('h4', { text: 'Change your password' }), l1, l2, l3, el('div', { class: 'row', style: { justifyContent: 'flex-end', margin: '8px 0 14px' } }, go),
      el('h4', { text: 'Other devices' }), el('p', { class: 'hint', text: 'Ends every saved sign-on except this one, for example after you lose a phone. Saved sign-ons also end by themselves after 90 days without use.' }), out,
      el('p', { class: 'hint', style: { marginTop: '14px' }, text: 'Forgot your password? The admin can give you a reset code. Use it on the sign-on screen.' }));
  }

  // ---------- admin ----------
  async function resetCode(name) {
    const r = await api('admin', { action: 'resetcode', name });
    if (r.ok) ask({ title: `Reset code for ${r.body.name}`, label: `Send this code to ${r.body.name} privately. On the sign-on screen they click “I have a reset code”. It works once, for ${r.body.hours} hours. Their old password works until then.`, value: r.body.code });
  }
  function adminNights(d) {
    const title = el('input', { type: 'text', maxlength: 60, placeholder: 'Movie night', id: 'nightTitle', style: { flex: '1 1 100%' } });
    const at = el('input', { type: 'datetime-local', id: 'nightAt' });
    const room = el('select', { id: 'nightRoom' }, d.rooms.filter(r => r.perm && !['Requests', 'Galaxy News'].includes(r.name)).map(r => el('option', { value: r.name, text: r.name })));
    const t = new Date(); t.setHours(20, 0, 0, 0); if (t <= new Date()) t.setDate(t.getDate() + 1);
    at.value = new Date(t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    return [el('h4', { text: 'Event nights' }), el('p', { class: 'hint', text: 'The next one shows above everyone’s chat, in their own time zone. People who say “I’m in” get a reminder 15 minutes before.' }),
      ...(d.nights || []).map(n => el('div', { class: 'card' }, el('span', { class: 'grow', text: `${n.title} · ${when(n.at)} · ${n.room} · ${n.going.length} going` }), el('button', { class: 'btn tiny silver', text: 'Cancel', onclick: () => adminAct('nightdel', { id: n.id }) }))),
      el('div', { class: 'card', style: { flexWrap: 'wrap' } }, title, at, room, el('button', { class: 'btn tiny green', id: 'nightAdd', text: 'Plan it', onclick: () => adminAct('nightadd', { title: title.value, room: room.value, at: new Date(at.value).getTime() }) }))];
  }
  return { nights, nightSoon, missed, accountPane, adminNights, resetCode };
};
