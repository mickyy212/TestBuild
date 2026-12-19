const fs=require("fs"),P=process.argv[2],O=process.argv[3];
const map={"9923eb37e116db02ab362e251d7532ce":"grass","30eea762c824c8a85b685c27aa741b7a":"bubble2","84aece67b66ee6122ead5171bf0e2a33":"splash","d9a6bb137ee5e6d29da8c4a3782106b8":"aurora","955e2f5b8a631fd9e35d9fd91acab149":"dolphins","1779bdc5a0d28fae158bd46c93d58877":"lagoon","30ccc46042a7c55d015c39550ae30bc2":"goldfish","814af7782cd8de27ab78a5048b361312":"butterfly","986f557b566d4b852ad1e3e0d9610219":"insta","c1d6bb3e85665c112097447732afd811":"clouds","0eb18021d4024aab5ef37045b1a96144":"towers","914575a8b683747dbbd33b31131b8193":"clover","c8ce81a929134d3b979b3521b016da0b":"clown","173c63143268e0281c3091d707b04ff6":"grassdrops","1a646f5141555b61889b2396b3b4ec36":"lookup"};
const rd=f=>fs.readFileSync(P+"/"+f,"utf8");
const part=(s)=>({h:s.match(/<helmet>([\s\S]*?)<\/helmet>/)[1],x:s.match(/<\/helmet>([\s\S]*?)<\/x-dc>/)[1]});
const scene=part(rd("Scene.dc.html")).x;
const scope=(css,id)=>{let out="",i=0;css=css.replace(/\n/g," ");while(i<css.length){const o=css.indexOf("{",i);if(o<0)break;const sel=css.slice(i,o).trim();if(sel.startsWith("@")){let d=0,j=o;for(;j<css.length;j++){if(css[j]=="{")d++;else if(css[j]=="}"){d--;if(!d)break;}}out+=css.slice(i,j+1)+"\n";i=j+1;continue;}const c=css.indexOf("}",o);const body=css.slice(o,c+1);if(!/^(body|a|a:hover)$/.test(sel.split(",")[0].trim()))out+=sel.split(",").map(x=>"#"+id+" "+x.trim()).join(",")+body+"\n";i=c+1;}return out;};
const BG={signin:"a61",chat:"a15",colonies:"a6",mood:"a15"};
const rb=[[60,70,14,0],[180,34,11,-4],[330,54,17,-9],[520,26,12,-2],[700,80,19,-12],[860,40,13,-6],[1010,60,16,-3],[1150,30,10,-8],[1230,52,15,-14]].map(([l,w,d,dl])=>`<span class="rb" style="left:${l}px;width:${w}px;height:${w}px;animation-duration:${d}s,${d/3}s;animation-delay:${dl}s,${dl}s"></span>`).join("");
const sceneFor=id=>`<div class="ascene"><img class="kb" src="img/${BG[id]}.jpg" alt=""><div class="sheen"></div>${rb}</div>`;
const fix=(x,id)=>x.replace(/<dc-import name="Scene"[^>]*><\/dc-import>/g,()=>sceneFor(id)).replace(/\/_blob\/([0-9a-f]{32})/g,(m,id)=>"img/"+map[id]+".jpg");
let css="",html="";
const screens=[["signin","SignOn.dc.html"],["chat","Main.dc.html"],["colonies","Colonies.dc.html"],["mood","Moodboard.dc.html"]];
for(const[id,f] of screens){const{h,x}=part(rd(f));const st=(h.match(/<style>([\s\S]*?)<\/style>/)||["",""])[1];css+=scope(st,"s-"+id)+"\n";
 let m=fix(x,id);
 if(id==="chat"){const R=(a,b)=>{if(!m.includes(a))throw "missing: "+a.slice(0,60);m=m.replace(a,b);};
  R(`<div style="padding: 8px; display: flex; flex-direction: column; gap: 4px">`,`<div id="rooms" style="padding: 8px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto; max-height: 260px">`);
  R(`<div style="flex-grow: 1; min-height: 0; padding: 12px 14px;`,`<div id="msgs" style="overflow-y: auto; flex-grow: 1; min-height: 0; padding: 12px 14px;`);
  R(`<div class="hd"><span class="orb"></span>Lobby<span`,`<div class="hd"><span class="orb"></span><span id="rname">Lobby</span><span`);
  R(`<div style="position: absolute; left: 14px; top: 18px; color: #fff; font-size: 13px; font-weight: 600;`,`<div id="topic" spellcheck="false" style="outline: 0; position: absolute; left: 14px; top: 18px; color: #fff; font-size: 13px; font-weight: 600;`);
  R(`alt="" style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 62%`,`id="banner" alt="" style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 62%`);
  R(`<textarea aria-label="Message"`,`<textarea id="inp" aria-label="Message"`);
  R(`<div style="padding: 8px; display: flex; flex-direction: column; gap: 2px">`,`<div id="people" style="padding: 8px; display: flex; flex-direction: column; gap: 2px">`);
  R(`padding: 2px 10px">150</span>`,`padding: 2px 10px" class="bubN">150</span>`);
  R(`<div style="position: absolute; left: 72px; top: 56px;`,`<div id="pet" title="Pet me" style="cursor: pointer; transition: transform .25s; position: absolute; left: 72px; top: 56px;`);
  R(`<div style="font-weight: 800; font-size: 14px; color: #08304f">Marina</div>`,`<div class="me" style="font-weight: 800; font-size: 14px; color: #08304f">Marina</div>`);
  m=m.replace(/<div class="grp">/g,`<div class="grp" role="button" tabindex="0" style="cursor: pointer">`);
 }
 if(id==="colonies"){for(const n of ["Energy","Water","Crystal","Food"])m=m.replace(new RegExp(n+" ([\\d,]+)</span>"),(s,v)=>`${n} <b id="r-${n}">${v.replace(",","")}</b></span>`);
  m=m.replace("1,240 Bubbles",`<span class="bubN">150</span> Bubbles`);
  m=m.replace(/<div style="display: flex; flex-direction: column; border-radius: 8px; overflow: hidden; background: #fff; border: 1px solid #a9cfe8/g,`<div class="ccard" style="display: flex; flex-direction: column; border-radius: 8px; overflow: hidden; background: #fff; border: 1px solid #a9cfe8`);}
 if(id==="signin"){m=m.replace(`<input value="Auroa"`,`<input id="sn" value="Auroa"`);}
 html+=`<section class="screen" id="s-${id}"><div class="stage">${m}</div></section>\n`;}
const page=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AeroChat: Frutiger Aero redesign</title>
<meta name="claude:search" content="A clickable Frutiger Aero prototype of a group chat app built from layered real photos: cumulus sky, glass towers, turquoise water, dewy grass, fish in glossy bubbles. Sign in, switch chat rooms, send messages, roll dice, pet a bubble pet, shop with Bubbles, and run a space colony; includes the design mood board.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700;800&display=swap">
<style>
html{background:#0d4f8f}body{padding-top:54px;margin:0;background:linear-gradient(180deg,#0b5fa8,#0d4f8f);overflow-x:hidden;font-family:"Segoe UI","Nunito Sans",sans-serif}
.screen{display:none}.screen.on{display:block}
.stage{width:1280px;transform-origin:0 0;position:relative}
#nav{position:fixed;top:7px;left:50%;transform:translateX(-50%);z-index:50;display:flex;gap:4px;padding:5px;border-radius:999px;background:rgba(255,255,255,.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid #fff;box-shadow:0 6px 20px rgba(0,40,90,.35);flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 20px)}
#nav a{padding:6px 14px;border-radius:999px;font:700 13px "Segoe UI",sans-serif;color:#08406b;text-decoration:none}
#nav a.on{color:#fff;background:linear-gradient(180deg,#86d9ff,#1e98e0 50%,#0b7cc4 51%,#43b8f2);text-shadow:0 1px 1px rgba(0,40,90,.6)}
#nav a:focus-visible,button:focus-visible,[tabindex]:focus-visible{outline:3px solid #ffd23a;outline-offset:2px}
#toasts{position:fixed;right:16px;bottom:16px;z-index:60;display:flex;flex-direction:column;gap:8px;align-items:flex-end}
.toast{display:flex;align-items:center;gap:10px;max-width:320px;padding:10px 14px;border-radius:12px;background:linear-gradient(180deg,rgba(255,255,255,.92),rgba(215,240,255,.9));border:1px solid #fff;box-shadow:0 0 0 1px rgba(0,70,130,.35),0 10px 24px rgba(0,40,90,.35);font:600 14px "Segoe UI",sans-serif;color:#08304f;animation:tin .3s ease-out}
.toast i{width:22px;height:22px;border-radius:50%;flex-shrink:0;background:radial-gradient(circle at 32% 26%,#fff 0,#bff0ff 18%,#2aa9e8 70%);border:1px solid #fff}
@keyframes tin{from{transform:translateY(12px);opacity:0}}
#modal{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(0,30,70,.35)}
#modal.on{display:flex}
.mbox{width:min(560px,calc(100vw - 32px));border-radius:16px;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.85),rgba(220,242,255,.82));backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid #fff;box-shadow:0 0 0 1px rgba(0,70,130,.4),0 24px 60px rgba(0,30,80,.5);font-family:"Segoe UI",sans-serif}
.mhd{display:flex;align-items:center;height:40px;padding:0 12px;color:#fff;font-weight:700;background:linear-gradient(180deg,#9fe0ff,#3fb0ee 48%,#1590d8 52%,#4cc0f4);text-shadow:0 1px 2px rgba(0,40,90,.6)}
.mhd button{margin-left:auto;height:24px;width:44px;border-radius:5px;border:1px solid #7a1606;color:#fff;font-weight:800;background:linear-gradient(#f9b2a0,#d8401c 50%,#c22d0c 51%,#e8642c);cursor:pointer}
.items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:14px}
.item{border-radius:10px;overflow:hidden;background:#fff;border:1px solid #a9cfe8}
.item img{width:100%;height:96px;object-fit:cover;display:block}
.item div{padding:8px 10px;display:flex;align-items:center;gap:8px;color:#08304f;font-weight:700;font-size:14px}
.item button{margin-left:auto;height:30px;padding:0 14px;border-radius:999px;border:1px solid #3c8f10;color:#fff;font-weight:800;background:linear-gradient(180deg,#c9f78c,#68c625 50%,#4aa912 51%,#8adf47);cursor:pointer}
.item button:disabled{filter:grayscale(1);opacity:.6;cursor:default}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
${css}
</style></head><body>
<nav id="nav" aria-label="Screens"><a href="#signin">Sign in</a><a href="#chat">Chat</a><a href="#colonies">Star Colonies</a><a href="#mood">Mood board</a></nav>
${html}
<div id="toasts" aria-live="polite"></div>
<div id="modal" role="dialog" aria-modal="true" aria-label="Pet Shop"><div class="mbox"><div class="mhd">Pet Shop<button id="mclose" aria-label="Close">✕</button></div><div class="items" id="shop"></div></div></div>
<script>
{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const byText=(root,t)=>$$("button,a",root).find(b=>b.textContent.trim()===t);
let me="Marina",bubbles=150,muted=false,fmt={b:0,i:0,u:0};
const IMG={lagoon:"img/lagoon.jpg",splash:"img/splash.jpg",butterfly:"img/butterfly.jpg",clouds:"img/clouds.jpg",clover:"img/clover.jpg",towers:"img/towers.jpg"};
const AV={Coralie:"img/clown.jpg",Marina:"img/bubble2.jpg",Flutterby:"img/butterfly.jpg",Dewdrop:"img/clover.jpg"};
const now=()=>new Date().toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
const rooms={
 "Lobby":{img:IMG.lagoon,topic:"Topic: welcome to the lobby, be nice and have fun",people:["Coralie"],msgs:[{s:"in",t:"3:18 AM",x:"Marina has entered the room."},{s:"in",t:"3:18 AM",x:"Coralie has entered the room."},{w:"Coralie",t:"3:18 AM",x:"hiii welcome to the lobby"},{w:"Marina",t:"3:18 AM",x:"hey Coralie! love the new look"},{s:"dice",t:"3:18 AM",x:"Coralie rolled 2 6-sided dice: 2 3"},{w:"Marina",t:"3:18 AM",x:"want to see my pet?"},{w:"Coralie",t:"3:18 AM",x:"yes!!"}]},
 "Gaming":{img:IMG.splash,topic:"Topic: who's up for a colony raid?",people:[],msgs:[]},
 "Music":{img:IMG.butterfly,topic:"Topic: share what you're listening to",people:["Flutterby"],msgs:[{w:"Flutterby",t:"3:02 AM",x:"this room needs more synth pop"}]},
 "Sky Lounge":{img:IMG.clouds,topic:"Topic: chill vibes above the clouds",people:[],msgs:[]}};
let cur="Lobby";
const replies=["omg yes","hehe :)","that's so cool","brb getting snacks","bubbles everywhere!!","wait really?","love that","lol same"];
function toast(t){const d=document.createElement("div");d.className="toast";d.innerHTML="<i></i><span></span>";d.lastChild.textContent=t;$("#toasts").append(d);setTimeout(()=>d.remove(),3200);while($("#toasts").children.length>4)$("#toasts").firstChild.remove();}
function setBub(n){bubbles=n;$$(".bubN").forEach(e=>e.textContent=n.toLocaleString());}
const pill=(m)=>{const g=m.s==="dice";return '<div style="align-self:center;padding:3px 12px;border-radius:999px;font-size:12px;'+(g?'background:linear-gradient(180deg,#f7efff,#e2d1ff);border:1px solid #b89af0;color:#5a2fb0':'background:linear-gradient(180deg,#f2ffe6,#d3f5ad);border:1px solid #9fd86a;color:#2c6a00')+'"><span style="opacity:.8">'+esc(m.t)+'</span> <b>AeroHost:</b> <i>'+esc(m.x)+'</i></div>';};
const line=(m)=>{const mine=m.w===me;let x=esc(m.x);if(m.f){if(m.f.b)x="<b>"+x+"</b>";if(m.f.i)x="<i>"+x+"</i>";if(m.f.u)x="<u>"+x+"</u>";}
 return '<div style="display:flex;align-items:flex-start;gap:8px;'+(mine?'padding:4px 0;border-radius:6px;background:rgba(200,232,252,.55)':'')+'"><span class="t">'+esc(m.t)+'</span><img class="av" src="'+(AV[m.w]||AV.Marina)+'" alt="" style="width:22px;height:22px"><div style="font-size:14px;color:#12364d"><b style="color:#0a6fb0">'+esc(m.w)+':</b> '+x+'</div></div>';};
function renderMsgs(){const r=rooms[cur],box=$("#msgs");box.innerHTML=r.msgs.length?r.msgs.map(m=>m.s?pill(m):line(m)).join(""):'<div style="align-self:center;color:#3f6f8e;font-size:13px;padding-top:30px">No messages yet. Say hi!</div>';box.scrollTop=box.scrollHeight;}
function renderRooms(){$("#rooms").innerHTML=Object.keys(rooms).map(n=>{const on=n===cur,c=rooms[n].people.length+(on?1:0);return '<div role="button" tabindex="0" data-room="'+esc(n)+'" style="cursor:pointer;display:flex;align-items:center;gap:8px;height:34px;padding:0 8px;border-radius:9px;'+(on?'background:linear-gradient(180deg,#e9f8ff,#b9e3fb);border:1px solid #fff;box-shadow:0 0 0 1px #6cbcec':'')+'"><img class="av" src="'+rooms[n].img+'" alt="" style="width:24px;height:24px"><span style="font-size:14px;color:#08304f;flex-grow:1;'+(on?'font-weight:700':'')+'">'+esc(n)+'</span><span style="font-size:11px;font-weight:700;color:'+(on?'#0b5c94':'#4f7a96')+';background:#fff;border-radius:999px;padding:1px 8px">'+c+'</span></div>';}).join("");}
function renderPeople(){const ppl=[...rooms[cur].people,me];$("#people").innerHTML=ppl.map(p=>'<div style="display:flex;align-items:center;gap:8px;height:36px;padding:0 6px"><span class="dot"></span><img class="av" src="'+(AV[p]||AV.Marina)+'" alt=""><span style="font-size:14px;color:#08304f">'+esc(p)+(p===me?" (you)":"")+'</span></div>').join("");
 const hd=$$("#s-chat .hd").find(h=>h.textContent.includes("People Here"));if(hd)hd.lastElementChild.textContent=ppl.length;}
function go(n){cur=n;const r=rooms[n];$("#rname").textContent=n;$("#banner").src=r.img;$("#topic").textContent=r.topic;renderRooms();renderMsgs();renderPeople();}
function send(){const v=$("#inp").value.trim();if(!v)return;if(v==="/help"){toast("Commands: /roll, /help");$("#inp").value="";return}
 if(v==="/roll"){roll();$("#inp").value="";return}
 rooms[cur].msgs.push({w:me,t:now(),x:v,f:{...fmt}});$("#inp").value="";renderMsgs();setBub(bubbles+1);
 const who=rooms[cur].people[0];if(who)setTimeout(()=>{rooms[cur].msgs.push({w:who,t:now(),x:replies[Math.floor(Math.random()*replies.length)]});renderMsgs();},1200);}
function roll(){const a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6);rooms[cur].msgs.push({s:"dice",t:now(),x:me+" rolled 2 6-sided dice: "+a+" "+b});renderMsgs();}
const chat=$("#s-chat");
$("#rooms").addEventListener("click",e=>{const d=e.target.closest("[data-room]");if(d)go(d.dataset.room);});
$("#rooms").addEventListener("keydown",e=>{const d=e.target.closest("[data-room]");if(d&&(e.key==="Enter"||e.key===" ")){e.preventDefault();go(d.dataset.room);}});
$("#inp").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}});
byText(chat,"Send").addEventListener("click",send);
for(const[k,l] of [["b","Bold"],["i","Italic"],["u","Underline"]]){const b=$('[aria-label="'+l+'"]',chat);b.setAttribute("aria-pressed","false");b.addEventListener("click",()=>{fmt[k]^=1;b.setAttribute("aria-pressed",!!fmt[k]);b.style.background=fmt[k]?"linear-gradient(#bfe6ff,#7fc8f2)":"";});}
$('[aria-label="Roll dice"]',chat).addEventListener("click",roll);
$('[aria-label="Emoticons"]',chat).addEventListener("click",()=>{const i=$("#inp");i.value+=(i.value?" ":"")+":)";i.focus();});
$('[aria-label="Text color"]',chat).addEventListener("click",()=>toast("Text color picker opens here"));
$('[aria-label="Highlight"]',chat).addEventListener("click",()=>toast("Highlight picker opens here"));
$('[aria-label="Mute sounds"]',chat).addEventListener("click",e=>{muted=!muted;e.currentTarget.style.opacity=muted?.45:1;toast(muted?"Sounds off":"Sounds on");});
byText(chat,"Topic").addEventListener("click",()=>{const t=$("#topic");t.contentEditable="true";t.focus();toast("Type a new topic, then press Enter");});
$("#topic").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.target.contentEditable="false";rooms[cur].topic=e.target.textContent;rooms[cur].msgs.push({s:"in",t:now(),x:me+" changed the topic."});renderMsgs();}});
byText(chat,"Invite").addEventListener("click",()=>toast("Invite sent to your buddies"));
const find=$('[aria-label="Find or make a room"]',chat);
const mk=()=>{const n=find.value.trim();if(!n)return;if(!rooms[n]){rooms[n]={img:IMG.towers,topic:"Topic: a brand new room",people:[],msgs:[{s:"in",t:now(),x:me+" made this room."}]};toast("Room "+n+" created");}find.value="";go(n);};
byText(chat,"Go").addEventListener("click",mk);find.addEventListener("keydown",e=>{if(e.key==="Enter")mk();});
$('[aria-label="Private room"]',chat).addEventListener("click",e=>{const on=e.currentTarget.dataset.on!=="1";e.currentTarget.dataset.on=on?"1":"0";e.currentTarget.style.background=on?"linear-gradient(#bfe6ff,#7fc8f2)":"";toast(on?"New rooms will be private":"New rooms will be public");});
$("#pet").addEventListener("click",()=>{const p=$("#pet");p.style.transform="translateY(-18px) scale(1.08)";setTimeout(()=>p.style.transform="",260);setBub(bubbles+1);toast("Your pet is happy! +1 Bubble");});
$$(".grp",chat).forEach(g=>{const tog=()=>{const open=g.firstChild.textContent.startsWith("▼");g.firstChild.textContent=g.firstChild.textContent.replace(open?"▼":"▶",open?"▶":"▼");let n=g.nextElementSibling;while(n&&!n.classList.contains("grp")){n.style.display=open?"none":"";n=n.nextElementSibling;}if(!open&&g.textContent.includes("Offline"))toast("Nobody is offline right now");};g.addEventListener("click",tog);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();tog();}});});
$('[aria-label="Add buddy"]',chat).addEventListener("click",()=>toast("Add a buddy by screen name"));
$('[aria-label="Galaxy"]',chat).addEventListener("click",()=>toast("My Little Galaxy opens here"));
$('[aria-label="Settings"]',chat).addEventListener("click",()=>toast("Settings open here"));
byText(chat,"Sign Off").addEventListener("click",()=>{location.hash="signin";toast("Signed off. See you soon!");});
byText(chat,"Galaxy").addEventListener("click",()=>toast("My Little Galaxy opens here"));
byText(chat,"Star Colonies").addEventListener("click",()=>location.hash="colonies");
const shopItems=[["Bubble Hat","img/bubble2.jpg",40],["Koi Friend","img/goldfish.jpg",80],["Clover Bed","img/clover.jpg",60],["Reef Wallpaper","img/clown.jpg",120]];
function renderShop(){$("#shop").innerHTML=shopItems.map(([n,img,c],i)=>'<div class="item"><img src="'+img+'" alt=""><div>'+esc(n)+'<span style="color:#0b5c94;font-weight:800">'+c+'</span><button data-i="'+i+'" '+(bubbles<c||shopItems[i][3]?"disabled":"")+'>'+(shopItems[i][3]?"Owned":"Buy")+'</button></div></div>').join("");}
byText(chat,"Pet Shop").addEventListener("click",()=>{renderShop();$("#modal").classList.add("on");$("#mclose").focus();});
$("#shop").addEventListener("click",e=>{const b=e.target.closest("button[data-i]");if(!b)return;const it=shopItems[b.dataset.i];if(bubbles<it[2])return;setBub(bubbles-it[2]);it[3]=1;renderShop();toast("You bought "+it[0]+"!");});
$("#mclose").addEventListener("click",()=>$("#modal").classList.remove("on"));
$("#modal").addEventListener("click",e=>{if(e.target.id==="modal")$("#modal").classList.remove("on");});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("#modal").classList.remove("on");});
const si=$("#s-signin");
const signin=()=>{const v=($("#sn").value||"").trim()||"Marina";const old=me;me=v;for(const r of Object.values(rooms))r.msgs.forEach(m=>{if(m.w===old)m.w=v;if(m.x)m.x=m.x.split(old+" ").join(v+" ");});AV[v]=AV[old]||AV.Marina;$$(".me").forEach(e=>e.textContent=v);go(cur);location.hash="chat";toast("Welcome to AeroChat, "+v+"!");};
byText(si,"Sign in").addEventListener("click",signin);$$("input",si).forEach(i=>i.addEventListener("keydown",e=>{if(e.key==="Enter")signin();}));
byText(si,"Get a new account").addEventListener("click",e=>{e.preventDefault();toast("Pick a screen name and password, then Sign in");});
const co=$("#s-colonies");
const res={Energy:$("#r-Energy"),Water:$("#r-Water"),Crystal:$("#r-Crystal"),Food:$("#r-Food")};
const addRes=(k,n)=>{const e=res[k];e.textContent=(+e.textContent+n);};
$$(".ccard",co).forEach(c=>{const pad=c.children[1],b=pad.querySelector("button"),lvl=pad.children[1],bar=pad.children[2].firstElementChild,name=pad.children[0].textContent;
 b.addEventListener("click",()=>{const a=b.textContent.trim();
  if(a==="Harvest"){addRes("Food",40);bar.style.width="5%";toast(name+": harvested +40 Food");setTimeout(()=>bar.style.width="100%",4000);}
  else if(a==="Collect"){addRes("Crystal",15);bar.style.width="10%";toast(name+": collected +15 Crystal");}
  else if(a==="Upgrade"){const L=+(lvl.textContent.match(/Level (\\d+)/)||[0,1])[1];if(+res.Energy.textContent<200){toast("Not enough Energy");return}addRes("Energy",-200);lvl.textContent=lvl.textContent.replace(/Level \\d+/,"Level "+(L+1));bar.style.width=Math.min(100,parseFloat(bar.style.width)+20)+"%";toast(name+" upgraded to Level "+(L+1)+" (-200 Energy)");}
  else toast(name+" opens here");});});
byText(co,"Visit colony").addEventListener("click",()=>toast("Landing on Lumen Haven..."));
$('[aria-label="Close"]',co).addEventListener("click",()=>location.hash="chat");
function fit(){const sc=$(".screen.on");if(!sc)return;const st=sc.querySelector(".stage"),h=st.firstElementChild.offsetHeight||800;const s=sc.id==="s-mood"?Math.min(1,innerWidth/1280):Math.min(innerWidth/1280,(innerHeight-58)/h);st.style.transform="scale("+s+")";sc.style.height=(h*s)+"px";sc.style.width=(1280*s)+"px";sc.style.margin="0 auto";}
function route(){const h=(location.hash||"#signin").slice(1);const id=["signin","chat","colonies","mood"].includes(h)?h:"signin";$$(".screen").forEach(s=>s.classList.toggle("on",s.id==="s-"+id));$$("#nav a").forEach(a=>a.classList.toggle("on",a.getAttribute("href")==="#"+id));fit();scrollTo(0,0);}
addEventListener("hashchange",route);addEventListener("resize",fit);
go("Lobby");route();
}
</script>
</body></html>`;
fs.writeFileSync(O+"/index.html",page);require("./post-proto.js")(O+"/index.html");console.log(page.length);
