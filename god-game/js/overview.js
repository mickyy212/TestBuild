'use strict';
/* Far view: when world pixels get too small to read, people and buildings are redrawn at a readable size, with town names. */
const OV = { cv: null, c: null, dpr: 1, labels: true, rects: [], pc: new Map() };
/* The camera. Far out it looks across the study at the cabinet; as you lean in it can stay low among the people, or rise to look straight down. */
const CAM = { k: 0, s: 0, c: 1, F: 600, x: 0, y: 0, D: 1, ex: 0, ey: 0, ez: 1, U: 0, a: 0, ys: 0, yc: 1, lift: 0 };
const TABLE_UP = -4, FLOOR = -400;
const ANGLES = { table: .86, eye: 1.33, above: 0 };
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// the model's surface: a softened copy of the land and sea, so hills roll instead of bristling
const sur = new Float32Array(GN), surT = new Uint8Array(GN * 4), SCL = .42;
function softLand() { for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let s = 0, w = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const k = 3 - Math.max(Math.abs(a), Math.abs(b)), g = Y * GW + X; s += (gH[g] + gW[g]) * k; w += k; } const g = y * GW + x; sur[g] = clamp(s / w - G.sea, -3, 120); surT[g * 4] = (sur[g] + 3) * 2.07; } }
const relief = (x, y) => { if (!CAM.k) return 0; const u = clamp(x / 4 - .5, 0, GW - 1.001), v = clamp(y / 4 - .5, 0, GH - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, g = j * GW + i; return ((sur[g] * (1 - a) + sur[g + 1] * a) * (1 - b) + (sur[g + GW] * (1 - a) + sur[g + GW + 1] * a) * b) * SCL * CAM.k; };
function camSet() {
  const cw = cvs.clientWidth, ch = cvs.clientHeight, z = view.z, C = CAM, w = smooth((z - minZ()) / (1.7 - minZ())), a = Math.min(.99 + (ANGLES[view.angle] - .99) * w, 1.4) - (view.angle === 'eye' ? C.lift : 0), k = clamp(a / .35, 0, 1), yaw = (view.yaw - .40 + .16 * w) * smooth(a / .35);
  C.a = a; C.k = k; C.s = Math.sin(a); C.c = Math.cos(a); C.ys = Math.sin(yaw); C.yc = Math.cos(yaw); C.F = 1.1 * ch; C.x = view.x + cw / z / 2; C.y = view.y + ch / z / 2; C.D = C.F / z; C.U = view.camU * k;
  const q = C.D * C.s; C.ex = C.x + q * C.ys; C.ey = C.y + q * C.yc; C.ez = C.U + C.D * C.c; C.hw = cw / 2; C.hh = ch / 2; view.tilt = k; return C;
}
function camFrame(dt) { // ease the look-at height, and never let the lens sink into a hill
  camSet(); let u = 0, n = 0; for (const o of [0, 12, -12]) for (const p of [0, 12, -12]) { u += relief(CAM.x + o, CAM.y + p); n++; } view.camU += (u / n * w1() - view.camU) * Math.min(1, dt * 5);
  if (view.angle === 'eye') { let hi = -1e9; for (let t = .25; t <= 1; t += .125) { const x = CAM.x + (CAM.ex - CAM.x) * t, y = CAM.y + (CAM.ey - CAM.y) * t; if (inW(x | 0, y | 0)) hi = Math.max(hi, relief(x, y) + 5 - (CAM.U + (CAM.ez - CAM.U) * t)); } CAM.lift = clamp(CAM.lift + (hi > 0 ? dt * .9 : hi < -9 ? -dt * .35 : 0), 0, .75); } else CAM.lift = 0;
}
const w1 = () => smooth((view.z - minZ()) / (1.7 - minZ()));
function rayAt(sx, sy) { const C = CAM, X = sx - C.hw, Y = sy - C.hh, a = X, b = -C.F * C.s + Y * C.c; return [a * C.yc + b * C.ys, -a * C.ys + b * C.yc, -C.F * C.c - Y * C.s]; }
function unproj(sx, sy, up = 0, far = 1e9) { const C = CAM, r = rayAt(sx, sy), l = Math.hypot(r[0], r[1]), t = Math.min(r[2] < -1e-3 ? (C.ez - up) / -r[2] : 1e9, far / l); return [C.ex + t * r[0], C.ey + t * r[1]]; }
function proj(x, y, up = 0) { const C = CAM, rx = x - C.x, ry = y - C.y, vx = rx * C.yc - ry * C.ys, vy = rx * C.ys + ry * C.yc - C.D * C.s, vz = up - C.ez, q = -vy * C.s - vz * C.c; if (q < C.D * .12) return [-9999, -9999, 0]; return [C.hw + C.F * vx / q, C.hh - C.F * (-vy * C.c + vz * C.s) / q, C.F / q]; }
function toWorld(sx, sy) {
  camSet(); if (!CAM.k) return [view.x + sx / view.z, view.y + sy / view.z]; const C = CAM, r = rayAt(sx, sy), top = 51 * C.k; if (r[2] > -1e-3) return unproj(sx, sy, C.U, C.D * 4);
  let t = Math.max(0, (C.ez - top) / -r[2]); const t1 = (C.ez + 4) / -r[2], dt = Math.max(.5, (t1 - t) * Math.hypot(...r) / 400) / Math.hypot(...r); for (; t < t1; t += dt) { const x = C.ex + r[0] * t, y = C.ey + r[1] * t; if (inW(x | 0, y | 0) && C.ez + r[2] * t < relief(x, y)) return [x, y]; } return unproj(sx, sy, 0, 4000);
}
const anchor = (sx, sy) => { camSet(); return CAM.k ? unproj(sx, Math.max(sy, CAM.hh * .75), CAM.U, CAM.D * 3) : [view.x + sx / view.z, view.y + sy / view.z]; };
function hiddenAt(x, y, up) { const C = CAM; if (C.k < .5) return false; const dx = C.ex - x, dy = C.ey - y, dz = C.ez - up, l = Math.hypot(dx, dy); if (l < 4) return false; for (let d = 5; d < 70; d *= 1.5) { const t = d / l; if (t > .9) break; const X = x + dx * t, Y = y + dy * t; if (inW(X | 0, Y | 0) && relief(X, Y) > up + dz * t + 2.5) return true; } return false; }
let treeL = [], treeT = -9; // a shuffled list of standing trees, refreshed now and then
function treeList(time) { if (time - treeT > 1.6 || time < treeT) { treeT = time; treeL = []; for (let i = 0; i < N; i++) if (tree[i]) treeL.push(i); treeL.sort((a, b) => (Math.imul(a, 40503) & 0xffff) - (Math.imul(b, 40503) & 0xffff)); } return treeL; }
function pixCanvas(P, night) {
  const k = night ? 'cn' : 'cd'; if (P[k]) return P[k]; const c = document.createElement('canvas'), w = c.width = P.w + 2, h = c.height = P.h + 2, x = c.getContext('2d'), im = x.createImageData(w, h), D = new Uint32Array(im.data.buffer);
  const at = (a, b) => a >= 0 && b >= 0 && a < P.w && b < P.h ? P.d[b * P.w + a] : 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = at(i - 1, j - 1);
    if (!v) { if (at(i - 2, j - 1) || at(i, j - 1) || at(i - 1, j - 2) || at(i - 1, j)) D[j * w + i] = P.soft ? rgb(16, 40, 24, 110) : rgb(24, 18, 28, 215); continue; }
    const a = v >>> 24, r = v & 255, g = v >> 8 & 255, b = v >> 16 & 255;
    D[j * w + i] = a === 254 && night && (i * 7 + j * 5) % 4 ? rgb(255, 208, 106) : night && a !== 253 ? rgb(r * .46, g * .52, Math.min(255, b * .80 + 10)) : rgb(r, g, b);
  }
  x.putImageData(im, 0, 0); return P[k] = c;
}
function personPix(p, fr, water) {
  const ch = !adult(p), old = age(p) > 48, t = p.civ.t, fight = p.job === 'fight', key = [p.civ.ci, p.skin, old ? 9 : p.hair, ch, fr, water ? (t.steam ? 2 : t.sail ? 1 : 3) : 0, water ? '' : p.car, fight, p.sick > 0].join();
  let P = OV.pc.get(key); if (P) return P; const C = rgb(...p.civ.col), sk = p.sick ? hx('a8c070') : SKIN[p.skin], ha = old ? hx('d8d8d8') : HAIR[p.hair];
  if (water && t.sail) { P = new Pix(7, 7); const hull = t.steam ? hx('5b6974') : hx('7a4b2b'); P.r(0, 5, 7, 1, hull).r(1, 6, 5, 1, mul(hull, .7)); if (t.steam) P.r(2, 3, 4, 2, SNOWC).r(3, 1, 1, 2, C); else P.r(3, 0, 1, 5, WOODD).r(4, 1, 2, 3, hx('f4ecd8')).r(4, 2, 2, 1, C); }
  else if (water) { P = new Pix(3, 2); P.r(0, 0, 3, 1, ha).r(0, 1, 3, 1, sk); }
  else if (ch) { P = new Pix(2, 4); P.r(0, 0, 2, 1, ha).r(0, 1, 2, 1, sk).r(0, 2, 2, 2, C); }
  else { P = new Pix(4, 6); P.r(0, 0, 3, 1, fight ? METAL : ha).r(0, 1, 3, 1, sk).r(0, 2, 3, 3, C).r(2, 2, 1, 3, mul(C, .74)); const l = hx('3a3038'); fr ? P.p(0, 5, l).p(2, 5, l) : P.p(1, 5, l).p(2, 5, l); if (p.car) P.r(3, 2, 1, 2, { food: hx('f0c040'), wood: hx('9a663c'), stone: hx('c4c4cc'), ore: hx('5fd0c8') }[p.car] || STONE); else if (fight) P.r(3, 0, 1, 4, METAL); }
  if (OV.pc.size > 3000) OV.pc.clear(); OV.pc.set(key, P); return P;
}
/* Near view: people and animals get finer art than the land, so faces, clothes, tools and loads read clearly. */
const mirror = P => { const Q = new Pix(P.w, P.h); for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) Q.d[y * P.w + x] = P.d[y * P.w + P.w - 1 - x]; return Q; };
function nearPerson(p, fr, T) {
  const ch = !adult(p), old = age(p) > 48, t = p.civ.t, e = p.civ.era, war = p.job === 'fight', wk = p.st === 2 && p.job2 !== 'walk' && !p.car ? 1 + fr : 0, look = T < 4 && t.furs ? 1 : T > 27 && t.shade ? 2 : e >= 5 ? 3 : 0;
  const key = ['n', p.civ.ci, p.skin, old ? 9 : p.hair, p.sex, ch, wk ? 0 : fr, wk, look, p.car, war ? (e >= 4 ? 2 : 1) : 0, p.sick > 0, p.f < 0, p.job === 'study', !!p.hero].join(); let P = OV.pc.get(key); if (P) return P;
  const C = rgb(...p.civ.col), D = mul(C, .7), sk = p.sick ? hx('a8c070') : SKIN[p.skin], sd2 = mul(sk, .8), ha = old ? hx('dcdcdc') : HAIR[p.hair], leg = hx('4a3d48'), boot = hx('2c2530'), fur = hx('d9cbb4');
  if (ch) { P = new Pix(7, 9); P.r(1, 0, 5, 4, sk).r(1, 0, 5, 1, ha).r(1, 1, 1, 2, ha).p(4, 2, boot).r(2, 4, 3, 3, C).r(2, 4, 1, 3, D); fr ? P.r(1, 7, 1, 2, boot).r(5, 7, 1, 2, boot) : P.r(2, 7, 1, 2, boot).r(4, 7, 1, 2, boot); }
  else {
    P = new Pix(10, 13); const top = look === 2 ? hx('f2ead6') : look === 1 ? hx('8a6a4c') : C;
    P.r(2, 1, 5, 4, sk).r(2, 4, 5, 1, sd2).r(2, 0, 5, 2, ha).r(1, 1, 1, 3, ha).p(5, 3, boot); if (p.sex === 0) P.r(1, 2, 1, 4, ha).r(2, 2, 1, 2, ha);
    if (look === 1) P.r(1, 0, 6, 1, fur).r(1, 1, 1, 4, fur); if (look === 2) P.r(1, 0, 6, 1, top).r(1, 1, 1, 4, top); if (look === 3 && p.sex) P.r(2, 0, 5, 1, boot).r(1, 1, 7, 1, boot); if (war) P.r(1, 0, 6, 2, METAL).r(1, 0, 3, 1, SNOWC);
    P.r(2, 5, 5, 5, top).r(2, 5, 1, 5, mul(top, .7)); if (look === 1) P.r(2, 5, 5, 1, fur); P.r(2, 8, 5, 1, look ? C : D); if (p.sex === 0) P.r(1, 9, 7, 2, look === 2 ? top : D);
    if (fr && !wk) P.r(1, 10, 2, 2, leg).r(6, 10, 2, 2, leg).r(1, 12, 2, 1, boot).r(6, 12, 2, 1, boot); else P.r(2, 10, 2, 2, leg).r(5, 10, 2, 2, leg).r(2, 12, 2, 1, boot).r(5, 12, 2, 1, boot);
    if (p.car) { const k = { food: ['e8b83a', 'c4502f'], wood: ['a06a3c', '6b4427'], stone: ['c0c0c8', '85858f'], ore: ['5fd0c8', '2f8f88'] }[p.car] || ['b9b9c0', '8b8b93']; P.r(6, 5, 4, 2, hx(k[0])).r(6, 7, 4, 1, hx(k[1])).r(5, 8, 3, 1, sk); }
    else if (war) { P.r(6, 7, 2, 1, sk); if (e >= 4) P.r(5, 6, 5, 1, boot).r(4, 7, 2, 1, WOOD); else P.r(8, 1, 1, 10, WOOD).p(8, 0, SNOWC).p(8, 1, METAL); }
    else if (wk && p.job === 'study') P.r(6, 6, 3, 3, hx('f4ecd8')).r(7, 6, 1, 3, hx('a8553f')).p(6, 8, sk);
    else if (wk === 1) P.r(6, 4, 1, 3, sk).r(7, 1, 1, 4, WOOD).r(6, 0, 4, 1, METAL); else if (wk) P.r(6, 7, 2, 1, sk).r(8, 7, 1, 2, WOOD).r(9, 6, 1, 4, METAL); else P.r(5, 6, 1, 3, mul(top, 1.15)).p(5, 9, sk);
    if (p.hero) P.r(2, 0, 5, 1, GLOW).p(2, 1, GLOW).p(4, 1, GLOW).p(6, 1, GLOW);
  }
  if (p.f < 0) P = mirror(P); if (OV.pc.size > 3000) OV.pc.clear(); OV.pc.set(key, P); return P;
}
function nearAnimal(a, fr) {
  const f = Math.cos(a.a) < 0, key = ['an', a.sp, fr, f].join(); let P = OV.pc.get(key); if (P) return P; P = new Pix(11, 9); const c = hx(['a8713c', 'd2ab6c', 'efeae0'][a.sp]), d = mul(c, .7), k = hx('33262a');
  P.r(1, 3, 7, 3, c).r(1, 5, 7, 1, d).r(7, 1, 3, 3, c).p(10, 3, k).p(8, 2, k); if (a.sp === 0) P.r(7, 0, 1, 1, hx('5f4326')).r(9, 0, 1, 1, hx('5f4326')).p(0, 3, SNOWC); if (a.sp === 1) P.r(3, 2, 3, 1, c); fr ? P.r(1, 6, 1, 3, d).r(3, 6, 1, 2, d).r(6, 6, 1, 2, d).r(8, 6, 1, 3, d) : P.r(2, 6, 1, 3, d).r(3, 6, 1, 3, d).r(6, 6, 1, 3, d).r(7, 6, 1, 3, d);
  if (f) P = mirror(P); OV.pc.set(key, P); return P;
}
function drawOver(time) {
  const el = OV.cv, w = el.clientWidth, h = el.clientHeight, d = OV.dpr = Math.min(2, devicePixelRatio || 1), W2 = Math.round(w * d), H2 = Math.round(h * d); if (el.width !== W2 || el.height !== H2) { el.width = W2; el.height = H2; }
  const c = OV.c, z = view.z; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W2, H2); c.imageSmoothingEnabled = false; OV.rects.length = 0;
  const X = x => Math.round((x - view.x) * z * d), Y = y => Math.round((y - view.y) * z * d), at2 = (x, y, up) => { if (!CAM.k) return [X(x), Y(y), z]; const q = proj(x, y, up ?? relief(x, y)); return [Math.round(q[0] * d), Math.round(q[1] * d), q[2]]; },  night = 1 - view.day, inn = (x, y, m) => x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m;
  const put = (P, x, y, s, part = 1) => { // x,y: bottom centre in device pixels
    const a = pixCanvas(P, false), hh = Math.max(2, Math.round(a.height * part)), dx = Math.round(x - a.width * s / 2), dy = y - hh * s; if (night < .95) c.drawImage(a, 0, a.height - hh, a.width, hh, dx, dy, a.width * s, hh * s);
    if (night > .05) { c.globalAlpha = night; c.drawImage(pixCanvas(P, true), 0, a.height - hh, a.width, hh, dx, dy, a.width * s, hh * s); c.globalAlpha = 1; }
  };
  const T3 = view.tilt > .5; if (typeof drawPeopleOfRoom === 'function' && CAM.k) drawPeopleOfRoom(c, at2, time, d, w, h);
  if (typeof drawTable === 'function') drawTable(c, at2, inn, time, d);
  if (T3) standUp(c, at2, inn, put, time, d, night);
  else if (view.far && view.mode === 0 || view.far && view.mode === 4) {
    const bs = Math.max(1, Math.round((d >= 1.5 ? 1.5 : 2) * d)), ps = Math.max(1, Math.round(2 * d)), L = [];
    for (const b of blds.values()) if (inn(b.x, b.y, 24)) L.push([b.k === 'farm' ? b.y - 400 : b.y, b, 0]);
    for (const p of people) if (p.hp > 0 && inn(p.x, p.y, 8)) L.push([p.y + .5, p, 1]);
    if (z > 1.1) for (const a of G.animals) if (inn(a.x, a.y, 5)) L.push([a.y, a, 2]);
    L.sort((a, b) => a[0] - b[0]);
    for (const [, o, k] of L) {
      if (k === 0) {
        const P = bSprite(o), [x, y_] = at2(o.x + o.w / 2, o.y + 1), y = y_ + bs; c.fillStyle = 'rgba(12,16,28,.30)'; if (o.k !== 'farm') c.fillRect(x - P.w * bs / 2 + bs * 2, y - bs * 2, P.w * bs, bs * 2); put(P, x, y, bs, o.prog);
        let f = 0; for (let u = 0; u < o.w; u += 2) if (S2[((o.y - (u % o.d)) * W + o.x + u) * 4]) f++; if (f) for (let u = 0; u < 9; u++) { const q = (time * 9 + u * 3.7) % 7; c.fillStyle = q < 2 ? '#ffe08a' : q < 4.5 ? '#ff9a3c' : '#e8553e'; c.fillRect(x + ((u * 5 % 9) - 4) * bs, y - (3 + q * 1.4) * bs, bs * 1.6 | 0, bs * 2); }
      } else if (k === 1) { const i = clamp(o.y | 0, 0, H - 1) * W + clamp(o.x | 0, 0, W - 1), wet_ = wat[i] > 1.2 && S2[i * 4 + 1] < 120; const [px, py] = at2(o.x + .5, o.y + 1); put(personPix(o, (o.st === 1 || o.st === 3) && ((o.walk || 0) * .8 | 0) & 1, wet_), px, py + ps, ps); if (o.fgt > 6) { c.fillStyle = '#ff4a3a'; c.fillRect(px, py - 8 * ps, ps, ps * 2); } }
      else { const [x, y] = at2(o.x, o.y + 1), s = Math.max(1, Math.round(1.5 * d)); c.fillStyle = 'rgba(24,18,28,.75)'; c.fillRect(x - s * 2, y - s * 4, s * 5, s * 4); c.fillStyle = night > .5 ? ['#4a3828', '#62543f', '#767888'][o.sp] : ['#a8743f', '#d8b272', '#f0ece4'][o.sp]; c.fillRect(x - s, y - s * 3, s * 3, s * 2); }
    }
    for (const p of people) if (p.hero && inn(p.x, p.y, 8)) { const [x, y_] = at2(p.x + .5, p.y), y = y_ - 9 * ps, s = 2 * d; c.fillStyle = '#1a1220'; c.fillRect(x - s * 2, y - s, s * 4, s * 3); c.fillStyle = '#ffd166'; c.fillRect(x - s, y - s * .5, s * 2, s * 2); }
    for (const a of G.actors) if (BSP[a.k] && inn(a.x, a.y, 40)) { const P = beastPix(a, time), s = Math.max(1, Math.round(2 * d)), cv = pixCanvas(P, false), [x, gy] = at2(a.x, a.y), y = gy - Math.round((a.z || 0) * z * d * .7); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - 6 * s, gy, 12 * s, 2 * s); c.save(); c.translate(x, y); if (a.f < 0) c.scale(-1, 1); c.drawImage(cv, -cv.width * s / 2 | 0, -cv.height * s, cv.width * s, cv.height * s); c.restore(); }
    if (sel && sel.hp > 0) { c.strokeStyle = '#fff'; c.lineWidth = 2 * d; const [x, y] = at2(sel.x, sel.y); c.strokeRect(x - 3 * ps, y - 7 * ps, 7 * ps, 9 * ps); }
  }
  if (!view.far && !T3) {
    const s = Math.max(1, Math.round(z * d * .4)), L = []; for (const p of people) if (p.hp > 0 && inn(p.x, p.y, 8)) L.push([p.y, p, 1]); for (const a of G.animals) if (inn(a.x, a.y, 8)) L.push([a.y, a, 0]); L.sort((a, b) => a[0] - b[0]);
    for (const [, o, man] of L) {
      const ox = clamp(o.x | 0, 0, W - 1), oy = clamp(o.y | 0, 0, H - 1), i = oy * W + ox, x = X(o.x + .5), y = Y(o.y + 1); if (zb[Math.max(0, i - 2 * W)] > oy) continue; // behind a building
      const swim = man && wat[i] > 1.2 && S2[i * 4 + 1] < 120; if (!swim) { c.fillStyle = 'rgba(10,14,26,.34)'; c.fillRect(x - 4 * s, y - s, 9 * s, 2 * s); }
      if (!man) { put(nearAnimal(o, o.go && (time * 5 | 0) & 1), x, y + s, s); continue; }
      put(swim ? personPix(o, 0, true) : nearPerson(o, o.st === 2 ? (time * 3 + o.id | 0) & 1 : (o.st === 1 || o.st === 3) && ((o.walk || 0) * .8 | 0) & 1, Tc[gidx(ox, oy)]), x, y + s, swim ? s + 1 : s);
      if (o.fgt > 6) { c.fillStyle = '#ff4a3a'; c.fillRect(x - s, y - 17 * s, 2 * s, 3 * s); }
    }
    if (sel && sel.hp > 0) { const x = X(sel.x + .5), y = Y(sel.y + 1), w1 = 8 * s, h1 = 17 * s, q = 3 * s; c.strokeStyle = '#1a1220'; for (const [lw, st] of [[s + 2 * d, '#1a1220'], [s, '#fff']]) { c.lineWidth = lw; c.strokeStyle = st; c.beginPath(); for (const [a, b] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { const px = x + a * w1, py = y + 2 * s - b * h1; c.moveTo(px - a * q, py); c.lineTo(px, py); c.lineTo(px, py + (b ? q : -q)); } c.stroke(); } }
  }
  if (OV.labels && !view.far && z < 10) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${15 * d}px "Pixelify Sans","Trebuchet MS",sans-serif`; for (const p of people) if (p.hero && inn(p.x, p.y, 10)) { const s = heroName(p), w2 = c.measureText(s).width + 12 * d, [x, y_] = at2(p.x + 1, p.y - (T3 ? 0 : 8)), y = y_ - (T3 ? 9 * z + 14 : 12) * d; c.fillStyle = 'rgba(28,16,14,.80)'; c.fillRect(Math.round(x - w2 / 2), Math.round(y - 10 * d), Math.round(w2), Math.round(20 * d)); c.fillStyle = '#ffd166'; c.fillText(s, x, y + d); } }
  if (!OV.labels || z > 3.2) return; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const big = new Set();
  const T = towns.filter(t => !t.dead && inn(t.x, t.y, 60)).sort((a, b) => b.pop - a.pop);
  for (const t of T) {
    const lead = !big.has(t.civ.id); big.add(t.civ.id); const fs = (z < 1.2 ? 13 : lead ? 15 : 13) * d, [x, y_] = at2(t.x, t.y), y = y_ + (view.far ? 18 * d : 14 * z * d * .5 + 10 * d); c.font = `600 ${fs}px "Pixelify Sans","Trebuchet MS",sans-serif`;
    if (z < 1.2 && !lead) continue; const s = t.name, tw = c.measureText(s).width + 20 * d, th = fs * 1.35, r = [x - tw / 2, y - th / 2, tw, th]; if (OV.rects.some(q => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1])) continue; r.push(t); OV.rects.push(r);
    c.fillStyle = 'rgba(28,16,14,.55)'; c.fillRect(...r.slice(0, 4).map(Math.round)); c.fillStyle = `rgb(${t.civ.col.join()})`; c.fillRect(Math.round(r[0]), Math.round(r[1]), Math.round(5 * d), Math.round(th)); if (Object.keys(t.civ.war).length) { c.fillStyle = '#ff5a48'; c.fillRect(Math.round(r[0]), Math.round(r[1] + th), Math.round(tw), Math.round(2 * d)); }
    c.fillStyle = '#f6ecd3'; c.fillText(s, x + 2 * d, y + d);
  }
}
/* the leaning view: trees, houses, people and beasts stand on the land like models */
function standUp(c, at2, inn, put, time, d, night) {
  const L = [], z = view.z, sy = CAM.ys, cy = CAM.yc, far = z < 1.2, dep = (x, y) => x * sy + y * cy, W2 = OV.cv.width, H2 = OV.cv.height, add = (x, y, k, o) => { const u = relief(x, y), q = at2(x, y, u); if (q[2] <= 0 || q[0] < -90 * d || q[0] > W2 + 90 * d || q[1] < -20 * d || q[1] > H2 + 160 * d) return; if (hiddenAt(x, y, u + (k ? 3 : 5))) return; L.push([dep(x, y), k, o, q[0], q[1], q[2]]); };
  const tl = treeList(time), cap = far ? 190 : 260; let n = 0; for (let j = 0; j < tl.length && n < cap; j++) { const i = tl[j], x = i % W, y = (i / W) | 0; if (tree[i] && inn(x, y, 6)) { add(x + .5, y + 1, 0, i); n++; } }
  const shown = new Map(); // from across the room a town is a handful of roofs
  for (const b of blds.values()) if (b.k !== 'farm' && inn(b.x, b.y, 30)) { if (z < 1.1) { const m = shown.get(b.town) || 0; if (m > 5) continue; shown.set(b.town, m + 1); } add(b.x + b.w / 2, b.y + 1, 1, b); }
  if (z > 1.1) for (const p of people) if (p.hp > 0 && inn(p.x, p.y, 8)) add(p.x + .5, p.y + 1, 2, p);
  if (z > 2.4) for (const a of G.animals.slice(0, 60)) if (inn(a.x, a.y, 8)) add(a.x, a.y + 1, 3, a);
  for (const a of G.actors) if (BSP[a.k] && inn(a.x, a.y, 60)) add(a.x, a.y + 1, 4, a);
  L.sort((a, b) => a[0] - b[0]);
  for (const [, k, o, x, y, sc] of L) {
    const px = sc * d; // screen pixels per world pixel here
    if (k === 0) { const s = Math.max(1, Math.round(px)); c.fillStyle = 'rgba(8,16,10,.26)'; c.fillRect(x - 2 * s, y - s, 5 * s, s + 1); put(trees[tree[o] - 1], x, y + s, s); }
    else if (k === 1) { const P = bSprite(o), s = Math.max(1, Math.round(Math.max(px, 1.5 * d))); c.fillStyle = 'rgba(8,12,10,.36)'; c.fillRect(x - P.w * s / 2, y - 2 * s, (P.w + 3) * s, 3 * s); put(P, x, y + s, s, o.prog); let f = 0; for (let u = 0; u < o.w; u += 2) if (S2[((o.y - (u % o.d)) * W + o.x + u) * 4]) f++; if (f) for (let u = 0; u < 9; u++) { const q = (time * 9 + u * 3.7) % 7; c.fillStyle = q < 2 ? '#ffe08a' : q < 4.5 ? '#ff9a3c' : '#e8553e'; c.fillRect(x + ((u * 5 % 9) - 4) * s, y - (3 + q * 1.6) * s, Math.ceil(s * 1.5), s * 2); } }
    else if (k === 2) {
      const i = clamp(o.y | 0, 0, H - 1) * W + clamp(o.x | 0, 0, W - 1), swim = wat[i] > 1.2 && S2[i * 4 + 1] < 120, near = px * .42 >= 1, s = near ? Math.max(1, Math.round(px * .42)) : Math.max(1, Math.round(1.5 * d));
      c.fillStyle = 'rgba(8,12,10,.36)'; if (!swim) c.fillRect(x - (near ? 4 : 2) * s, y - s, (near ? 9 : 5) * s, 2 * s); const walk = (o.st === 1 || o.st === 3) && ((o.walk || 0) * .8 | 0) & 1;
      put(near && !swim ? nearPerson(o, o.st === 2 ? (time * 3 + o.id | 0) & 1 : walk, Tc[gidx(i % W, (i / W) | 0)]) : personPix(o, walk, swim), x, y + s, s);
      const top = y - (near ? 16 : 9) * s; if (o.fgt > 6) { c.fillStyle = '#ff4a3a'; c.fillRect(x - s, top, 2 * s, 2 * s); } if (o.hero && !near) { c.fillStyle = '#1a1220'; c.fillRect(x - 3 * d, top - 3 * d, 6 * d, 6 * d); c.fillStyle = '#ffd166'; c.fillRect(x - 2 * d, top - 2 * d, 4 * d, 4 * d); }
      if (o === sel) { c.strokeStyle = '#fff'; c.lineWidth = 2 * d; c.strokeRect(x - 7 * s, top - 2 * s, 14 * s, y - top + 5 * s); }
    } else if (k === 3) { const s = Math.max(1, Math.round(px * .45)); c.fillStyle = 'rgba(8,12,10,.30)'; c.fillRect(x - 4 * s, y - s, 9 * s, 2 * s); put(nearAnimal(o, o.go && (time * 5 | 0) & 1), x, y + s, s); }
    else { const P = beastPix(o, time), s = Math.max(2, Math.round(px)), cv = pixCanvas(P, false), up = Math.round((o.z || 0) * px * CAM.s); c.fillStyle = 'rgba(0,0,0,.40)'; c.fillRect(x - 7 * s, y - s, 14 * s, 3 * s); c.save(); c.translate(x, y - up); if (o.f < 0) c.scale(-1, 1); c.drawImage(cv, -cv.width * s / 2 | 0, -cv.height * s, cv.width * s, cv.height * s); c.restore(); if (o.hp > 0) { const m = o.k === 'dragon' ? 900 : 2600, bw = 40 * d, by = y - up - (cv.height + 4) * s; c.fillStyle = '#2a1418'; c.fillRect(x - bw / 2, by, bw, 4 * d); c.fillStyle = '#ff5a48'; c.fillRect(x - bw / 2, by, bw * o.hp / m, 4 * d); } }
  }
  // falling, spinning and flying things rise off the board
  const css = v => { const a = v >>> 24; return `rgba(${v & 255},${v >> 8 & 255},${v >> 16 & 255},${a > 250 ? 1 : a / 255})`; };
  for (const p of G.parts) { const q = at2(p.x, p.y, relief(p.x, p.y) + Math.max(0, p.z)); if (q[2] <= 0) continue; const s = Math.max(1, Math.round(q[2] * d * .9)); c.fillStyle = css((p.kind === 1 ? p.col & 0xffffff | 0x90000000 : p.col) >>> 0); c.fillRect(q[0], q[1], s, s); }
  for (const a of G.actors) { if (BSP[a.k] || BEAST[a.k]) continue; const g = relief(a.x, a.y); dpHook = (x, y, v) => { const q = at2(x, a.y, g + a.y - y); if (q[2] <= 0) return; const s = Math.ceil(q[2] * d); c.fillStyle = css(v); c.fillRect(q[0], q[1], s, s); }; drawActor(a, time); dpHook = null; }
}
const labelAt = (x, y) => { const r = OV.rects.find(r => x * OV.dpr >= r[0] && x * OV.dpr <= r[0] + r[2] && y * OV.dpr >= r[1] && y * OV.dpr <= r[1] + r[3]); return r && r[4]; };
