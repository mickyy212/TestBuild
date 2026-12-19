// Post-process the built prototype: Asadal photos, animations, Galaxy screen, invasions.
const fs = require("fs");
module.exports = function (F) {
let h = fs.readFileSync(F, "utf8");
const R = (a, b, all) => {
  if (!h.includes(a)) throw new Error("missing: " + a.slice(0, 90));
  h = all ? h.split(a).join(b) : h.replace(a, () => b);
};
// Apply a function to one screen's section only.
const sec = (id, fn) => {
  const a = h.indexOf(`<section class="screen" id="s-${id}">`);
  const b = h.indexOf("</section>", a) + 10;
  if (a < 0) throw new Error("no section " + id);
  h = h.slice(0, a) + fn(h.slice(a, b)) + h.slice(b);
};
const need = (s, a) => { if (!s.includes(a)) throw new Error("missing in section: " + a.slice(0, 90)); };

// ---------- Sign in ----------
sec("signin", s => {
  s = s.replace(/<img src="img\/clown\.jpg" alt="Clownfish in a bubble" style="[^"]*"/, '<img src="img/a58.jpg" alt="Tropical fish in a bubble" style="object-position: 72% 24%; transform: scale(1.5); transform-origin: 72% 24%"');
  s = s.replace(/<img src="img\/goldfish\.jpg" alt="Goldfish in a bubble" style="[^"]*"/, '<img src="img/a59.jpg" alt="Fish bowl in a bubble" style="object-position: 46% 70%; transform: scale(1.5); transform-origin: 46% 70%"');
  return s.split("img/bubble2.jpg").join("img/a43.jpg");
});

// ---------- Chat ----------
sec("chat", s => {
  s = s.replace(/<img src="img\/clouds\.jpg"[^>]*><img src="img\/grassdrops\.jpg"[^>]*>/, '<img src="img/a44.jpg" alt="" style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 45%">');
  need(s, "left: 72px; top: 56px;");
  s = s.replace("left: 72px; top: 56px;", "left: 128px; top: 68px;");
  s = s.split("img/clown.jpg").join("img/a58.jpg").split("img/bubble2.jpg").join("img/a43.jpg");
  s = s.replace(/src="img\/lagoon\.jpg" id="banner"/, 'src="img/a53.jpg" id="banner"');
  return s;
});

// ---------- Colonies ----------
const cardMap = { grassdrops: "a96", splash: "a79", lookup: "a76", bubble2: "a19", clouds: "a27", clover: "a105" };
sec("colonies", s => {
  s = s.replace(/<img src="img\/(\w+)\.jpg" alt="" style="width: 100%; height: 122px; object-fit: cover; filter: saturate\(1\.3\)"/g,
    (m, n) => `<img class="cimg" src="img/${cardMap[n]}.jpg" alt="" style="width: 100%; height: 122px; object-fit: cover; filter: saturate(1.2)"`);
  s = s.replace(/<img src="img\/clown\.jpg" alt="Clownfish in a bubble" style="[^"]*"/, '<img src="img/a58.jpg" alt="Tropical fish in a bubble" style="object-position: 72% 24%; transform: scale(1.5); transform-origin: 72% 24%"');
  s = s.replace(/<img src="img\/goldfish\.jpg" alt="Goldfish in a bubble" style="[^"]*"/, '<img src="img/a59.jpg" alt="Fish bowl in a bubble" style="object-position: 46% 70%; transform: scale(1.5); transform-origin: 46% 70%"');
  s = s.replace(/<img src="img\/aurora\.jpg" alt="" style="position: absolute; inset: 0;/, '<img src="img/a28.jpg" alt="" class="cspace" style="position: absolute; inset: 0;');
  // Planet: wrap the sphere so a moon and a shuttle can orbit outside its clip.
  const sp = '<div style="position: relative; width: 190px; height: 190px; border-radius: 50%; overflow: hidden; margin-top: 8px;';
  need(s, sp);
  s = s.replace(sp, '<div class="owrap"><div class="moon"><img src="img/a43.jpg" alt=""></div><div class="cship"><svg viewBox="0 0 40 24" width="30" height="18"><use href="#shipShape"></use></svg></div><div style="position: absolute; inset: 0; width: 190px; height: 190px; border-radius: 50%; overflow: hidden;');
  s = s.replace(/<img src="img\/lagoon\.jpg" alt="Ocean planet" style="[^"]*">/, '<img id="cPlanet" class="spinw" src="img/a15.jpg" alt="Your colony world" style="width: 100%; height: 100%; object-fit: cover; filter: saturate(1.3) brightness(1.05)">');
  const nm = '</div>\n          <div style="position: relative; color: #fff; font-size: 20px; font-weight: 800; text-shadow: 0 1px 4px rgba(0,0,0,.6)">Lumen Haven</div>';
  need(s, nm);
  s = s.replace(nm, '</div></div>\n          <div id="cName" style="position: relative; color: #fff; font-size: 20px; font-weight: 800; text-shadow: 0 1px 4px rgba(0,0,0,.6)">Lumen Haven</div>');
  need(s, ">Star Colonies · Lumen Haven</span>");
  s = s.replace(">Star Colonies · Lumen Haven</span>", ' id="cTitle">Star Colonies · Lumen Haven</span>');
  need(s, '<span style="flex-grow: 1"></span><button aria-label="Close"');
  s = s.replace('<span style="flex-grow: 1"></span><button aria-label="Close"', '<span style="flex-grow: 1"></span><button id="toMap" class="mapbtn">Star Map</button><button aria-label="Close"');
  s = s.replace('<div class="stage">', '<div class="stage"><div id="cAlert" class="calert" hidden><span class="ufo-mini"></span><span>Wobbly Mothership incoming! <b class="acount">30</b>s</span><button class="defbtn">Defend</button></div>');
  return s;
});

// ---------- JS data swaps ----------
R('const IMG={lagoon:"img/lagoon.jpg",splash:"img/splash.jpg",butterfly:"img/butterfly.jpg",clouds:"img/clouds.jpg",clover:"img/clover.jpg",towers:"img/towers.jpg"};',
  'const IMG={lagoon:"img/a53.jpg",splash:"img/a79.jpg",butterfly:"img/a108.jpg",clouds:"img/a5.jpg",clover:"img/a44.jpg",towers:"img/a36.jpg"};');
R('const AV={Coralie:"img/clown.jpg",Marina:"img/bubble2.jpg",Flutterby:"img/butterfly.jpg",Dewdrop:"img/clover.jpg"};',
  'const AV={Coralie:"img/a58.jpg",Marina:"img/a43.jpg",Flutterby:"img/a21.jpg",Dewdrop:"img/a44.jpg"};');
R('const shopItems=[["Bubble Hat","img/bubble2.jpg",40],["Koi Friend","img/goldfish.jpg",80],["Clover Bed","img/clover.jpg",60],["Reef Wallpaper","img/clown.jpg",120]];',
  'const shopItems=[["Bubble Hat","img/a19.jpg",40],["Fishbowl Friend","img/a59.jpg",80],["Moss Cottage","img/a44.jpg",60],["Splash Wallpaper","img/a57.jpg",120]];');
R('byText(chat,"Galaxy").addEventListener("click",()=>toast("My Little Galaxy opens here"));', 'byText(chat,"Galaxy").addEventListener("click",()=>location.hash="galaxy");');
R(`$('[aria-label="Galaxy"]',chat).addEventListener("click",()=>toast("My Little Galaxy opens here"));`, `$('[aria-label="Galaxy"]',chat).addEventListener("click",()=>location.hash="galaxy");`);
R('["signin","chat","colonies","mood"].includes(h)', '["signin","chat","galaxy","colonies","mood"].includes(h)');
R('<a href="#chat">Chat</a>', '<a href="#chat">Chat</a><a href="#galaxy">Galaxy</a>');
R('<title>AeroChat: Frutiger Aero redesign</title>', '<title>AeroChat: Frutiger Aero redesign</title>');

// ---------- Galaxy screen ----------
const RES = k => `<span class="rp"><i class="ri ri-${k}"></i>${k} <b class="g-${k}">0</b></span>`;
const galaxy = `<section class="screen" id="s-galaxy"><div class="stage"><div style="position: relative; width: 1280px; height: 800px; overflow: hidden">
<div class="ascene"><img class="kb" src="img/a28.jpg" alt=""><div class="neb"></div><div class="stars s1"></div><div class="stars s2"></div></div>
<div class="gwin">
 <div class="ghd"><span class="gorb"></span>My Little Galaxy · Star Map<span style="flex:1"></span>${RES("Energy")}${RES("Food")}${RES("Crystal")}<span class="rp"><i class="ri ri-Bub"></i><b class="bubN">150</b> Bubbles</span><button class="gx" id="gClose" aria-label="Back to chat">✕</button></div>
 <div class="gbody">
  <div class="map" id="map">
   <svg class="lanes" id="lanes" width="874" height="676" aria-hidden="true"></svg>
   <div id="planets"></div>
   <div class="orbitHome" id="orbitHome"><div class="oship o1"><svg viewBox="0 0 40 24" width="30" height="18"><use href="#shipShape"></use></svg></div><div class="oship o2"><svg viewBox="0 0 40 24" width="26" height="16"><use href="#shipShape"></use></svg></div></div>
   <div id="fx"></div>
   <div class="galert" id="gAlert" hidden><span class="ufo-mini"></span><span>The <b>Wobbly Mothership</b> is heading for Lumen Haven! <b class="acount">30</b>s</span><button class="defbtn" id="gDefend">Send defenders</button></div>
  </div>
  <aside class="side">
   <div class="card" id="pcard"></div>
   <div class="card"><div class="ct">Fleet</div><div id="fleet"></div></div>
   <div class="card"><div class="ct">Alien activity <span id="trophies" class="troph"></span></div><div id="alien" class="small">All quiet. The cute aliens are napping.</div><button class="bbtn" id="demoInv">Start a demo invasion</button></div>
   <div class="card grow"><div class="ct">Galaxy log</div><div id="glog" class="small"></div></div>
  </aside>
 </div>
</div>
</div></div></section>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
 <linearGradient id="shg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#c8eeff"/><stop offset="1" stop-color="#2f9ee6"/></linearGradient>
 <linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e8ff"/><stop offset=".48" stop-color="#a47cf6"/><stop offset=".52" stop-color="#7a4ae8"/><stop offset="1" stop-color="#b294ff"/></linearGradient>
 <radialGradient id="dg" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#f4fff6"/><stop offset=".5" stop-color="#9dffb8"/><stop offset="1" stop-color="#2fb35a"/></radialGradient>
 <g id="shipShape"><path d="M4 12 Q10 2 26 4 Q38 8 38 12 Q38 16 26 20 Q10 22 4 12z" fill="url(#shg)" stroke="#0b6fae" stroke-width="1.2"/><path d="M9 7 Q20 4 30 7" stroke="#fff" stroke-width="2" fill="none" opacity=".9"/><circle cx="27" cy="11.5" r="3.6" fill="#7fe0ff" stroke="#0b6fae"/><path d="M9 6 L2 1 L7 10z M9 18 L2 23 L7 14z" fill="#68c625" stroke="#3c8f10" stroke-width=".8"/><ellipse class="flame" cx="2.5" cy="12" rx="3.5" ry="2.2" fill="#ffd84a"/></g>
 <g id="ufoShape"><ellipse class="beam" cx="60" cy="66" rx="26" ry="7" fill="#b8ffef" opacity=".55"/><path d="M38 36 Q60 2 82 36z" fill="url(#dg)" stroke="#2e9a4a" stroke-width="1.5"/><ellipse cx="52" cy="25" rx="4.5" ry="5" fill="#fff"/><circle cx="53" cy="26" r="2.4" fill="#12324a"/><ellipse cx="68" cy="25" rx="4.5" ry="5" fill="#fff"/><circle cx="69" cy="26" r="2.4" fill="#12324a"/><path d="M55 32 Q60 35 65 32" stroke="#12324a" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="60" cy="42" rx="56" ry="15" fill="url(#mg)" stroke="#4b23a0" stroke-width="1.5"/><ellipse cx="46" cy="36" rx="22" ry="4" fill="#fff" opacity=".7"/><circle class="lt" cx="22" cy="44" r="3.4" fill="#ffd84a"/><circle class="lt l2" cx="42" cy="49" r="3.4" fill="#7fe0ff"/><circle class="lt" cx="60" cy="51" r="3.4" fill="#ff8ad8"/><circle class="lt l2" cx="78" cy="49" r="3.4" fill="#7fe0ff"/><circle class="lt" cx="98" cy="44" r="3.4" fill="#ffd84a"/></g>
</defs></svg>
`;
R('<div id="toasts"', galaxy + '<div id="toasts"');

// ---------- CSS ----------
const css = `
/* photo backdrops: slow drift + rising bubbles */
.ascene{position:absolute;inset:0;overflow:hidden;background:#3a8fd8}
.ascene .kb{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(1.15);animation:kb 46s ease-in-out infinite alternate;transform-origin:60% 40%}
@keyframes kb{to{transform:scale(1.09) translate(-1.2%,-.8%)}}
.ascene .sheen{position:absolute;inset:0;background:radial-gradient(ellipse at 80% 0%,rgba(255,255,255,.45),rgba(255,255,255,0) 45%);mix-blend-mode:screen;pointer-events:none}
.rb{position:absolute;bottom:-120px;border-radius:50%;pointer-events:none;animation-name:rise,sway;animation-timing-function:linear,ease-in-out;animation-iteration-count:infinite,infinite;animation-direction:normal,alternate;background:radial-gradient(circle at 30% 24%,rgba(255,255,255,.98) 0,rgba(255,255,255,.85) 6%,rgba(255,255,255,0) 18%),radial-gradient(circle,rgba(255,255,255,0) 58%,rgba(190,230,255,.3) 76%,rgba(255,190,250,.4) 90%,rgba(255,255,255,.9) 100%)}
@keyframes rise{from{transform:translateY(0)}to{transform:translateY(-1000px)}}
@keyframes sway{from{margin-left:-14px}to{margin-left:14px}}
/* pet */
#s-chat #pet{transition:left 1.8s ease-in-out,transform .25s!important;animation:petbob 2.4s ease-in-out infinite}
@keyframes petbob{50%{translate:0 -6px}}
#s-chat #pet span:nth-child(-n+2){animation:blink 4.5s infinite;transform-origin:50% 50%}
@keyframes blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
.heart{position:absolute;color:#ff5fa8;font-size:18px;font-weight:900;text-shadow:0 0 4px #fff;pointer-events:none;animation:heart 1.1s ease-out forwards}
@keyframes heart{to{transform:translateY(-46px) scale(1.4);opacity:0}}
/* colonies */
#s-colonies .owrap{position:relative;width:190px;height:190px;margin-top:8px;flex-shrink:0}
#s-colonies .spinw{animation:spinw 26s linear infinite alternate}
@keyframes spinw{from{object-position:0% 50%}to{object-position:100% 50%}}
#s-colonies .cspace{animation:kb 30s ease-in-out infinite alternate}
.moon{position:absolute;left:50%;top:50%;width:0;height:0;animation:orbit 11s linear infinite;z-index:2}
.moon img{position:absolute;left:112px;top:-17px;width:34px;height:34px;border-radius:50%;object-fit:cover;object-position:50% 40%;border:1px solid rgba(255,255,255,.8);box-shadow:0 0 12px rgba(160,255,200,.8)}
@keyframes orbit{to{transform:rotate(360deg)}}
.cship{position:absolute;left:-40px;top:20px;z-index:3;animation:cship 9s ease-in-out infinite}
@keyframes cship{0%{transform:translate(-30px,-40px);opacity:0}10%{opacity:1}55%{transform:translate(120px,40px) scale(.9)}70%{transform:translate(150px,70px) scale(.2);opacity:0}100%{transform:translate(150px,70px) scale(.2);opacity:0}}
#s-colonies .cimg{animation:pan 16s ease-in-out infinite alternate}
#s-colonies .ccard:nth-child(2n) .cimg{animation-delay:-8s}
@keyframes pan{from{object-position:50% 30%}to{object-position:50% 70%}}
#s-colonies .ccard > div > div:nth-child(3) > div{position:relative;overflow:hidden;transition:width .6s}
#s-colonies .ccard > div > div:nth-child(3) > div:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(45deg,rgba(255,255,255,.4) 0 6px,rgba(255,255,255,0) 6px 12px);background-size:17px 17px;animation:stripes 1s linear infinite}
@keyframes stripes{to{background-position:17px 0}}
.floaty{position:absolute;z-index:80;font:800 15px "Segoe UI",sans-serif;color:#2c8a00;text-shadow:0 0 6px #fff,0 0 2px #fff;pointer-events:none;animation:heart 1.3s ease-out forwards}
.mapbtn{height:22px;padding:0 12px;margin-right:8px;border-radius:999px;border:1px solid #5a2fb0;color:#fff;font:700 12px "Segoe UI",sans-serif;background:linear-gradient(180deg,#d6c2ff,#8a5cf0 50%,#6d3fe0 51%,#a07cf6);cursor:pointer}
.calert,.galert{position:absolute;z-index:20;display:flex;align-items:center;gap:10px;padding:8px 10px 8px 12px;border-radius:999px;background:linear-gradient(180deg,rgba(255,245,252,.95),rgba(240,215,255,.92));border:1px solid #fff;box-shadow:0 0 0 2px rgba(150,80,240,.6),0 10px 26px rgba(60,0,120,.4);font:600 14px "Segoe UI",sans-serif;color:#4b1a8f;animation:alertp 1.4s ease-in-out infinite}
.calert{left:360px;top:30px}
.galert{left:50%;bottom:16px;transform:translateX(-50%);white-space:nowrap}
.calert[hidden],.galert[hidden]{display:none}
@keyframes alertp{50%{box-shadow:0 0 0 5px rgba(150,80,240,.25),0 10px 26px rgba(60,0,120,.4)}}
.ufo-mini{width:30px;height:18px;border-radius:50%;background:radial-gradient(ellipse at 50% 20%,#9dffb8 0 28%,transparent 30%),linear-gradient(180deg,#d9c6ff,#7a4ae8);animation:wob 1.2s ease-in-out infinite}
.defbtn{height:30px;padding:0 14px;border-radius:999px;border:1px solid #3c8f10;color:#fff;font:800 13px "Segoe UI",sans-serif;background:linear-gradient(180deg,#c9f78c,#68c625 50%,#4aa912 51%,#8adf47);cursor:pointer;text-shadow:0 1px 1px rgba(20,70,0,.6)}
@keyframes wob{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg) translateY(-2px)}}
/* galaxy */
#s-galaxy .neb{position:absolute;left:50%;top:50%;width:1500px;height:1500px;margin:-750px 0 0 -750px;background:conic-gradient(from 0deg,rgba(120,200,255,.0),rgba(120,200,255,.35),rgba(200,140,255,.0) 25%,rgba(140,255,220,.3) 45%,rgba(120,200,255,0) 60%,rgba(255,170,240,.28) 80%,rgba(120,200,255,0));filter:blur(40px);mix-blend-mode:screen;animation:orbit 140s linear infinite;opacity:.7}
#s-galaxy .stars{position:absolute;inset:0;background-image:radial-gradient(1.6px 1.6px at 20px 30px,#fff,transparent),radial-gradient(1.2px 1.2px at 90px 120px,#fff,transparent),radial-gradient(2px 2px at 160px 60px,#cfefff,transparent),radial-gradient(1.3px 1.3px at 230px 170px,#fff,transparent),radial-gradient(1.8px 1.8px at 60px 200px,#ffe9fb,transparent);background-size:260px 230px;animation:tw2 3.6s ease-in-out infinite}
#s-galaxy .stars.s2{background-size:340px 300px;background-position:120px 80px;animation-delay:-1.8s}
@keyframes tw2{50%{opacity:.35}}
.gwin{position:absolute;left:40px;top:28px;width:1200px;height:744px;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;background:linear-gradient(180deg,rgba(255,255,255,.32),rgba(160,215,255,.14));backdrop-filter:blur(6px) saturate(150%);-webkit-backdrop-filter:blur(6px) saturate(150%);border:1px solid rgba(255,255,255,.85);box-shadow:0 0 0 1px rgba(0,40,100,.5),0 24px 60px rgba(0,10,40,.6);font-family:"Segoe UI","Nunito Sans",sans-serif}
.ghd{height:44px;flex-shrink:0;display:flex;align-items:center;gap:8px;padding:0 12px;color:#fff;font-weight:700;font-size:15px;text-shadow:0 1px 2px rgba(0,40,90,.6);background:linear-gradient(180deg,#9fe0ff 0%,#3fb0ee 48%,#1590d8 52%,#4cc0f4 100%);border-bottom:1px solid #0b6fae;position:relative}
.ghd:after{content:"";position:absolute;left:0;right:0;top:0;height:46%;background:linear-gradient(rgba(255,255,255,.5),rgba(255,255,255,.08));pointer-events:none}
.gorb{width:20px;height:20px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f0ffd8,#5fcf2e 55%,#2e8f12);border:1px solid #fff}
.rp{position:relative;z-index:1;display:flex;align-items:center;gap:6px;height:28px;padding:0 12px 0 6px;border-radius:999px;background:#fff;border:1px solid #a9cfe8;color:#08304f;font-size:13px;font-weight:600;text-shadow:none}
.ri{width:16px;height:16px;border-radius:50%;border:1px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.1)}
.ri-Energy{background:radial-gradient(circle at 35% 30%,#fffbe0,#ffc21a)}.ri-Food{background:radial-gradient(circle at 35% 30%,#f0ffd8,#5fcf2e)}.ri-Crystal{background:radial-gradient(circle at 35% 30%,#f6eaff,#a46cf0)}.ri-Bub{background:radial-gradient(circle at 32% 26%,#fff 0,#bff0ff 22%,#2aa9e8 75%)}
.gx{position:relative;z-index:1;width:46px;height:24px;border-radius:5px;border:1px solid #7a1606;color:#fff;font-weight:800;background:linear-gradient(#f9b2a0,#d8401c 50%,#c22d0c 51%,#e8642c);cursor:pointer}
.gbody{flex:1;min-height:0;display:flex;gap:12px;padding:12px}
.map{position:relative;width:874px;height:676px;flex-shrink:0;border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 30% 60%,rgba(40,120,220,.25),rgba(4,18,60,.45));border:1px solid rgba(255,255,255,.55);box-shadow:inset 0 0 40px rgba(0,10,40,.5)}
.lanes{position:absolute;inset:0}
.lanes line{stroke:rgba(170,235,255,.55);stroke-width:2;stroke-dasharray:3 9;stroke-linecap:round;animation:flow 1.6s linear infinite}
@keyframes flow{to{stroke-dashoffset:-24}}
.pl{position:absolute;padding:0;border:0;background:none;cursor:pointer;border-radius:50%;animation:pbob 6s ease-in-out infinite}
@keyframes pbob{50%{translate:0 -8px}}
.pl .ph{position:absolute;inset:0;border-radius:50%;overflow:hidden;box-shadow:0 0 26px rgba(120,210,255,.7),0 0 0 2px rgba(255,255,255,.75)}
.pl .ph img{width:100%;height:100%;object-fit:cover;transition:filter .8s}
.pl .ph:after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 30% 24%,rgba(255,255,255,.9) 0,rgba(255,255,255,.4) 9%,rgba(255,255,255,0) 28%),radial-gradient(circle,rgba(255,255,255,0) 60%,rgba(170,235,255,.3) 84%,rgba(255,255,255,.75) 100%);box-shadow:inset -10px -14px 24px rgba(0,30,80,.45)}
.pl.unk .ph img{filter:grayscale(.85) blur(3px) brightness(.6)}
.pl.unk .ph:before{content:"?";position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;color:#fff;font:800 30px "Segoe UI",sans-serif;text-shadow:0 0 10px #7fe0ff}
.pl .lbl{position:absolute;left:50%;top:calc(100% + 8px);transform:translateX(-50%);white-space:nowrap;padding:2px 10px;border-radius:999px;background:rgba(255,255,255,.88);color:#08304f;font:700 12px "Segoe UI",sans-serif;box-shadow:0 2px 6px rgba(0,20,60,.4)}
.pl.col .lbl{background:linear-gradient(180deg,#e8ffd0,#b8ef80);color:#1f5a00}
.pl .ring{position:absolute;inset:-10px;border-radius:50%;border:2px dashed rgba(170,255,140,.85);animation:orbit 14s linear infinite;display:none}
.pl.col .ring{display:block}
.pl.sel .ph{box-shadow:0 0 30px rgba(255,240,140,.9),0 0 0 3px #ffe36a}
.pl.threat .ring{display:block;border-color:rgba(255,120,200,.95);animation:orbit 3s linear infinite}
.pl .flag{position:absolute;right:4%;top:-14px;width:22px;height:26px;display:none}
.pl.col .flag{display:block}
.pl .flag:before{content:"";position:absolute;left:2px;top:0;width:2px;height:26px;background:#fff}
.pl .flag:after{content:"";position:absolute;left:4px;top:1px;width:16px;height:11px;border-radius:2px;background:linear-gradient(180deg,#c9f78c,#4aa912);animation:flagw 1.6s ease-in-out infinite;transform-origin:0 50%}
@keyframes flagw{50%{transform:skewY(8deg) scaleX(.9)}}
.ship{position:absolute;left:0;top:0;margin:-9px 0 0 -15px;z-index:5;filter:drop-shadow(0 0 6px rgba(160,230,255,.9));pointer-events:none}
.flame{animation:flame .25s ease-in-out infinite alternate}
@keyframes flame{to{opacity:.4;transform:scaleX(1.6);transform-origin:6px 12px}}
.orbitHome{position:absolute;width:0;height:0;animation:orbit 10s linear infinite;z-index:4;pointer-events:none}
.oship{position:absolute;filter:drop-shadow(0 0 5px rgba(160,230,255,.9))}
.o1{left:84px;top:-9px;transform:rotate(90deg)}.o2{left:-104px;top:-8px;transform:rotate(-90deg)}
.oship.away{display:none}
.ufo{position:absolute;left:0;top:0;margin:-40px 0 0 -60px;z-index:6;pointer-events:none}
.ufo svg{animation:wob 1.6s ease-in-out infinite;filter:drop-shadow(0 6px 14px rgba(120,60,240,.6))}
.ufo.hit svg{animation:shake .12s linear infinite}
@keyframes shake{0%{transform:translate(-3px,1px) rotate(-4deg)}50%{transform:translate(3px,-1px) rotate(4deg)}100%{transform:translate(-3px,1px) rotate(-4deg)}}
.lt{animation:tw2 .9s ease-in-out infinite}.lt.l2{animation-delay:-.45s}
.beam{animation:tw2 1.4s ease-in-out infinite}
.pop{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;z-index:7;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,0) 50%,rgba(190,240,255,.9) 70%,rgba(255,200,250,.9) 85%,rgba(255,255,255,0) 100%);animation:pop .55s ease-out forwards}
@keyframes pop{from{transform:scale(.2);opacity:1}to{transform:scale(1.8);opacity:0}}
.zap{position:absolute;height:3px;border-radius:2px;background:linear-gradient(90deg,rgba(127,224,255,0),#bff5ff,#fff);transform-origin:0 50%;z-index:6;pointer-events:none;animation:zap .3s ease-out forwards}
@keyframes zap{to{opacity:0}}
.side{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}
.side .card{border-radius:12px;padding:10px 12px;background:linear-gradient(180deg,rgba(255,255,255,.92),rgba(220,242,255,.88));border:1px solid #fff;box-shadow:0 0 0 1px rgba(0,60,120,.25);color:#08304f}
.side .grow{flex:1;min-height:0;overflow:hidden}
.ct{font-weight:800;font-size:13px;color:#0b5c94;margin-bottom:6px;display:flex;align-items:center;gap:6px}
.small{font-size:12.5px;line-height:1.45;color:#2a5878}
.pc-top{display:flex;gap:12px;align-items:center}
.pc-ph{width:84px;height:84px;border-radius:50%;object-fit:cover;flex-shrink:0;border:2px solid #fff;box-shadow:0 0 0 1px #6cbcec,0 4px 10px rgba(0,60,120,.3)}
.pc-name{font-weight:800;font-size:17px}
.pc-st{font-size:12px;font-weight:700;margin-top:2px}
.bbtn{width:100%;height:32px;margin-top:8px;border-radius:999px;border:1px solid #0b6fae;color:#fff;font:700 13px "Segoe UI",sans-serif;background:linear-gradient(180deg,#86d9ff,#1e98e0 50%,#0b7cc4 51%,#43b8f2);cursor:pointer;text-shadow:0 1px 1px rgba(0,40,90,.5)}
.bbtn.green{border-color:#3c8f10;background:linear-gradient(180deg,#c9f78c,#68c625 50%,#4aa912 51%,#8adf47)}
.bbtn.purple{border-color:#5a2fb0;background:linear-gradient(180deg,#d6c2ff,#8a5cf0 50%,#6d3fe0 51%,#a07cf6)}
.bbtn:disabled{filter:grayscale(.8);opacity:.6;cursor:default}
.frow{display:flex;align-items:center;gap:8px;height:26px;font-size:13px}
.frow svg{flex-shrink:0}.frow b{flex:1;font-weight:600}.frow span{font-size:11.5px;font-weight:700;padding:1px 8px;border-radius:999px;background:#e3f3ff;color:#0b5c94}
.frow span.busy{background:#fff2c2;color:#8a5a00}
.troph{margin-left:auto;font-size:12px;color:#8a5a00}
#glog div{padding:2px 0;border-bottom:1px dashed rgba(0,80,140,.15)}
`;
R("</style></head>", css + "</style></head>");

// ---------- JS ----------
const js = `
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const T=ms=>RM?40:ms;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// pet: wanders, bobs, blinks, hearts on click
{const pet=$("#pet"),pod=pet.parentElement;
 setInterval(()=>{if(RM||!$("#s-chat").classList.contains("on"))return;pet.style.left=(10+Math.random()*124)+"px";},4200);
 pet.addEventListener("click",()=>{const s=document.createElement("span");s.className="heart";s.textContent="\\u2665";s.style.left=(parseFloat(pet.style.left)+18)+"px";s.style.top="54px";pod.append(s);setTimeout(()=>s.remove(),1200);});}
// shared resources between colony and galaxy
const syncRes=()=>{for(const k in res)$$(".g-"+k).forEach(e=>e.textContent=res[k].textContent);};
new MutationObserver(syncRes).observe($("#s-colonies"),{subtree:true,childList:true,characterData:true});syncRes();
const floaty=(el,txt,col)=>{const r=el.getBoundingClientRect(),d=document.createElement("div");d.className="floaty";d.textContent=txt;if(col)d.style.color=col;d.style.left=(r.left+r.width/2-30)+"px";d.style.top=(r.top-10+scrollY)+"px";d.style.position="absolute";document.body.append(d);setTimeout(()=>d.remove(),1400);};
$$("#s-colonies .ccard button").forEach(b=>b.addEventListener("click",()=>{const a=b.textContent.trim();if(a==="Harvest")floaty(b,"+40 Food");else if(a==="Collect")floaty(b,"+15 Crystal","#7a3fd8");else if(a==="Upgrade"&&+res.Energy.textContent>=0)floaty(b,"Level up!","#0b6fae");}));
$("#toMap").addEventListener("click",()=>location.hash="galaxy");
$("#gClose").addEventListener("click",()=>location.hash="chat");
// ----- galaxy -----
const SHIP='<svg viewBox="0 0 40 24" width="30" height="18"><use href="#shipShape"></use></svg>';
const G={sel:0,inv:null,troph:0,seen:false,
 planets:[
 {n:"Lumen Haven",img:"img/a84.jpg",x:200,y:430,s:132,st:"col",type:"Glass-globe world",desc:"Your home colony: bubble towers in a glass globe."},
 {n:"Skyward",img:"img/a27.jpg",x:165,y:150,s:76,st:"unk",type:"Highway world",desc:"Sky roads loop around a sunny glass city."},
 {n:"Seedling",img:"img/a43.jpg",x:450,y:230,s:90,st:"unk",type:"Garden world",desc:"A tiny globe with one brave sprout on top."},
 {n:"Aqua Bowl",img:"img/a59.jpg",x:470,y:530,s:86,st:"unk",type:"Ocean world",desc:"Warm water full of striped fish."},
 {n:"Mossy Nook",img:"img/a44.jpg",x:700,y:400,s:100,st:"unk",type:"Lush world",desc:"Soft moss houses and butterflies everywhere."},
 {n:"Bloomfield",img:"img/a87.jpg",x:730,y:150,s:80,st:"unk",type:"Meadow world",desc:"Rolling grass with a city on the hill."}],
 lanes:[[0,1],[0,2],[0,3],[2,5],[2,4],[3,4],[4,5]],
 fleet:{scout:{n:"Bubble Scout",st:"Docked"},ark:{n:"Seedling Ark",st:"Docked"},g1:{n:"Guardian Ray",st:"Docked"},g2:{n:"Guardian Dot",st:"Docked"}}};
const home=G.planets[0];
const glog=t=>{const d=document.createElement("div");d.textContent=now()+"  "+t;$("#glog").prepend(d);};
$("#lanes").innerHTML=G.lanes.map(([a,b])=>{const p=G.planets[a],q=G.planets[b];return '<line x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'"/>';}).join("");
$("#planets").innerHTML=G.planets.map((p,i)=>'<button class="pl" data-p="'+i+'" style="left:'+(p.x-p.s/2)+'px;top:'+(p.y-p.s/2)+'px;width:'+p.s+'px;height:'+p.s+'px;animation-delay:'+(-i*1.3)+'s"><span class="ring"></span><span class="ph"><img src="'+p.img+'" alt=""></span><span class="flag"></span><span class="lbl"></span></button>').join("");
const oh=$("#orbitHome");oh.style.left=home.x+"px";oh.style.top=home.y+"px";
function renderPlanets(){$$(".pl").forEach(b=>{const p=G.planets[b.dataset.p];b.classList.toggle("unk",p.st==="unk");b.classList.toggle("col",p.st==="col");b.classList.toggle("sel",+b.dataset.p===G.sel);b.classList.toggle("threat",p===home&&!!G.inv);b.querySelector(".lbl").textContent=p.st==="unk"?"Unknown world":p.n;b.setAttribute("aria-label",p.st==="unk"?"Unknown world":p.n);});}
function renderFleet(){$("#fleet").innerHTML=Object.values(G.fleet).map(f=>'<div class="frow">'+SHIP.replace('width="30" height="18"','width="24" height="15"')+'<b>'+esc(f.n)+'</b><span class="'+(f.st==="Docked"?"":"busy")+'">'+esc(f.st)+'</span></div>').join("");}
function renderSide(){const p=G.planets[G.sel],unk=p.st==="unk",cols=G.planets.filter(q=>q.st==="col").length;
 let st=unk?'<div class="pc-st" style="color:#6a6a8a">Not explored yet</div>':p.st==="col"?'<div class="pc-st" style="color:#2c8a00">Your colony</div>':'<div class="pc-st" style="color:#0b6fae">Explored, ready to colonize</div>';
 let btn=unk?'<button class="bbtn" id="act" data-a="explore" '+(G.fleet.scout.st!=="Docked"?"disabled":"")+'>Explore with Bubble Scout</button>':p.st==="col"?'<button class="bbtn green" id="act" data-a="visit">Visit colony</button>':'<button class="bbtn purple" id="act" data-a="colonize" '+(G.fleet.ark.st!=="Docked"?"disabled":"")+'>Send colony ship (300 Energy, 100 Food)</button>';
 $("#pcard").innerHTML='<div class="pc-top"><img class="pc-ph" src="'+p.img+'" alt="" style="'+(unk?"filter:grayscale(.85) blur(2px) brightness(.7)":"")+'"><div><div class="pc-name">'+esc(unk?"Unknown world":p.n)+'</div><div class="small">'+esc(unk?"Send a scout to find out what is here.":p.type)+'</div>'+st+'</div></div>'+(unk?"":'<div class="small" style="margin-top:6px">'+esc(p.desc)+'</div>')+btn+'<div class="small" style="margin-top:6px;text-align:right">Colonies: <b>'+cols+'</b> / 6</div>';}
function renderAll(){renderPlanets();renderFleet();renderSide();}
$("#planets").addEventListener("click",e=>{const b=e.target.closest(".pl");if(!b)return;G.sel=+b.dataset.p;renderAll();});
function fly(a,b,ms,extra){const el=document.createElement("div");el.className="ship";el.innerHTML=SHIP;$("#fx").append(el);const an=Math.atan2(b.y-a.y,b.x-a.x);
 const anim=el.animate([{transform:"translate("+a.x+"px,"+a.y+"px) rotate("+an+"rad) scale(.6)"},{transform:"translate("+(a.x+(b.x-a.x)*.15)+"px,"+(a.y+(b.y-a.y)*.15)+"px) rotate("+an+"rad) scale(1)",offset:.15},{transform:"translate("+b.x+"px,"+b.y+"px) rotate("+an+"rad) scale(1)"}],{duration:T(ms),easing:"ease-in-out",fill:"forwards"});
 return anim.finished.then(()=>el);}
const edge=(p,q,pad)=>{const d=Math.hypot(q.x-p.x,q.y-p.y)||1,r=(p.s||0)/2+(pad||8);return{x:p.x+(q.x-p.x)*r/d,y:p.y+(q.y-p.y)*r/d};};
async function explore(i){const p=G.planets[i],f=G.fleet.scout;if(f.st!=="Docked")return;f.st="Exploring";$(".o1").classList.add("away");renderAll();glog("Bubble Scout left for an unknown world.");
 let el=await fly(edge(home,p),edge(p,home),2600);el.remove();p.st="exp";for(let k=0;k<3;k++)pop(p.x+(Math.random()-.5)*p.s*.6,p.y+(Math.random()-.5)*p.s*.6,k*120);
 toast("Discovered "+p.n+": "+p.type+"!");glog("Discovered "+p.n+" ("+p.type+").");renderAll();
 el=await fly(edge(p,home),edge(home,p),2200);el.remove();f.st="Docked";$(".o1").classList.remove("away");renderAll();}
async function colonize(i){const p=G.planets[i],f=G.fleet.ark;if(f.st!=="Docked")return;
 if(+res.Energy.textContent<300||+res.Food.textContent<100){toast("Need 300 Energy and 100 Food. Harvest and collect on your colony!");return;}
 addRes("Energy",-300);addRes("Food",-100);f.st="Colonizing";$(".o2").classList.add("away");renderAll();glog("Seedling Ark launched toward "+p.n+".");
 const el=await fly(edge(home,p),{x:p.x,y:p.y},3400);await el.animate([{opacity:1},{opacity:0,transform:getComputedStyle(el).transform+" scale(.1)"}],{duration:T(500),fill:"forwards"}).finished;el.remove();
 p.st="col";for(let k=0;k<6;k++)pop(p.x+(Math.random()-.5)*p.s,p.y+(Math.random()-.5)*p.s,k*110);setBub(bubbles+20);
 toast("New colony founded on "+p.n+"! +20 Bubbles");glog("Colony founded on "+p.n+".");f.st="Docked";$(".o2").classList.remove("away");renderAll();}
function visit(i){const p=G.planets[i];$("#cTitle").textContent="Star Colonies · "+p.n;$("#cName").textContent=p.n;$("#cPlanet").src=i===0?"img/a15.jpg":p.img;location.hash="colonies";}
$("#pcard").addEventListener("click",e=>{const b=e.target.closest("#act");if(!b||b.disabled)return;({explore,colonize,visit})[b.dataset.a](G.sel);});
function pop(x,y,delay){setTimeout(()=>{const d=document.createElement("div");d.className="pop";d.style.left=x+"px";d.style.top=y+"px";$("#fx").append(d);setTimeout(()=>d.remove(),600);},delay||0);}
// ----- invasions -----
const UFO_FROM={x:930,y:-60},UFO_TO={x:home.x+80,y:home.y-96},DUR=30000;
function setAlert(on){$("#gAlert").hidden=!on;$("#cAlert").hidden=!on;}
function startInvasion(){if(G.inv)return;const el=document.createElement("div");el.className="ufo";el.innerHTML='<svg viewBox="0 0 120 80" width="120" height="80"><use href="#ufoShape"></use></svg>';$("#fx").append(el);
 const anim=el.animate([{transform:"translate("+UFO_FROM.x+"px,"+UFO_FROM.y+"px)"},{transform:"translate("+UFO_TO.x+"px,"+UFO_TO.y+"px)"}],{duration:T(DUR),easing:"linear",fill:"forwards"});
 G.inv={el,anim,def:false};setAlert(true);renderAll();$("#alien").textContent="A Wobbly Mothership is drifting toward Lumen Haven. It wants your snacks!";glog("Alien sighting: the Wobbly Mothership!");toast("Alien alert! The Wobbly Mothership is coming");
 G.inv.tick=setInterval(()=>{const left=Math.max(0,Math.ceil((T(DUR)-(anim.currentTime||0))/1000));$$(".acount").forEach(e=>e.textContent=left);},250);
 anim.onfinish=()=>{if(!G.inv||G.inv.def)return;lose();};}
const ufoPos=()=>{const a=G.inv.anim,p=Math.min(1,(a.currentTime||0)/T(DUR));return{x:UFO_FROM.x+(UFO_TO.x-UFO_FROM.x)*p,y:UFO_FROM.y+(UFO_TO.y-UFO_FROM.y)*p};};
async function leave(pos){const el=G.inv.el;el.classList.remove("hit");await el.animate([{transform:"translate("+pos.x+"px,"+pos.y+"px)",opacity:1},{transform:"translate(960px,-140px) scale(.5)",opacity:0}],{duration:T(1800),easing:"ease-in",fill:"forwards"}).finished;el.remove();}
async function endInv(){clearInterval(G.inv.tick);setAlert(false);G.inv=null;renderAll();}
async function lose(){const pos=ufoPos();for(let k=0;k<5;k++)pop(home.x+(Math.random()-.5)*90,home.y+(Math.random()-.5)*90,k*150);const lost=Math.min(80,+res.Food.textContent);addRes("Food",-lost);
 toast("The mothership snatched "+lost+" Food and wobbled off. Send defenders next time!");glog("Raid: lost "+lost+" Food.");$("#alien").textContent="The aliens got away with snacks. They will be back...";await leave(pos);endInv();}
async function defend(){if(!G.inv||G.inv.def)return;const g1=G.fleet.g1,g2=G.fleet.g2;G.inv.def=true;G.inv.anim.pause();const pos=ufoPos();
 g1.st=g2.st="Defending";renderAll();glog("Guardians launched!");
 const [a,b]=await Promise.all([fly(edge(home,pos),{x:pos.x-50,y:pos.y+46},1400),fly(edge(home,pos,20),{x:pos.x+40,y:pos.y+56},1600)]);
 G.inv.el.classList.add("hit");
 for(let k=0;k<10;k++){await wait(T(170));const s=k%2?{x:pos.x-50,y:pos.y+46}:{x:pos.x+40,y:pos.y+56};const z=document.createElement("div");z.className="zap";const tx=pos.x+(Math.random()-.5)*60,ty=pos.y+(Math.random()-.5)*20;z.style.left=s.x+"px";z.style.top=s.y+"px";z.style.width=Math.hypot(tx-s.x,ty-s.y)+"px";z.style.transform="rotate("+Math.atan2(ty-s.y,tx-s.x)+"rad)";$("#fx").append(z);setTimeout(()=>z.remove(),320);pop(tx,ty);}
 G.troph++;addRes("Crystal",120);setBub(bubbles+25);toast("Victory! The mothership wobbled away. +120 Crystal, +25 Bubbles");glog("Won the battle: +120 Crystal, +25 Bubbles, a trophy.");
 $("#alien").textContent="All quiet again. Your guardians saved the snacks!";$("#trophies").textContent="\\u2605 "+G.troph+" trophy"+(G.troph>1?"s":"");
 await leave(pos);endInv();
 await Promise.all([[a,{x:pos.x-50,y:pos.y+46}],[b,{x:pos.x+40,y:pos.y+56}]].map(async([el,from])=>{el.remove();const e2=await fly(from,edge(home,from),1500);e2.remove();}));
 g1.st=g2.st="Docked";renderAll();}
$("#gDefend").addEventListener("click",defend);
$$(".defbtn").forEach(b=>{if(b.id!=="gDefend")b.addEventListener("click",()=>{location.hash="galaxy";setTimeout(defend,400);});});
$("#demoInv").addEventListener("click",startInvasion);
addEventListener("hashchange",()=>{if(location.hash==="#galaxy"&&!G.seen){G.seen=true;setTimeout(startInvasion,T(9000));}});
glog("Welcome to My Little Galaxy. Pick a planet to explore.");renderAll();
`;
R('go("Lobby");route();', js + 'go("Lobby");route();if(location.hash==="#galaxy"&&!G.seen){G.seen=true;setTimeout(startInvasion,T(9000));}');

fs.writeFileSync(F, h);
console.log("post ok", h.length);
};
