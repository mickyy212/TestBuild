// From ChrisChat, loaded by pcextras.js with the media player: the background music plays a shuffled playlist of aero-vibes tracks instead of one song,
// shows the song's title, has a ⏭ button, and skips any track YouTube won't play here.
// Works by adjusting the page's own YouTube player as it is made, so ♪ On/Off, volume and mute still work.
(() => {
  if (window.__ccPlaylistMod) return;
  window.__ccPlaylistMod = true;
  const ORIGINAL = 'v8uJWwhxHqI'; // the page's own song: New Look (Wii U Mii Maker Lofi Mix) slowed+reverb
  const TRACKS = [
    ORIGINAL,
    'NoWJIeNtFds', // New Look (Wii U Mii Maker Lofi Mix)
    'ftUNSSTWMGY', // New Look (Wii U Mii Maker Nostalgiacore Lofi Slowed)
    'LR5vl64YkBQ', // Mii Maker [Slowed + Reverb]
    'WKBQBcX0vPk', // Wii Shop Channel Chill Lo-Fi Remix (Emythyst)
    'hGe7b0oOFEY', // Wii Shop Channel ~LoFi Remix~
    'A77QIRmwn8M', // Eluzai - wii shop lofi
    '_bzP8upg-cw', // Wii Shop Channel (Frutiger Aero Bitcrushed Old Speaker Lofi Mix)
    'TffAwoLgTuw', // Wii Shop Theme Remix - Super Lofi World
    '10BYAhDUGX0', // Frutiger Aero / Dorfic Video Game Music Mix
    'zlM4cKcqTSI', // the internet used to be like this... - Frutiger Aero Mix
    '5SMiXLjW0g8', // refresh - Frutiger Aero Mix
    'tNMTxtXb-SI', // Welcome to the 2000's: 30 Minutes Frutiger Aero Mix
    'hHvhz6b6edo', // Revisit the 2000's: 1 Hour Frutiger Aero Mix
    'jWcWb-7Hvyk', // relaxing frutiger aero music mix
    'OumBsBJEzcU', // The Future We Were Promised... (Frutiger Aero 2026 Mix)
  ];
  const order = TRACKS.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }

  let player = null;
  window.__ccMusic = { player: null, tracks: TRACKS.length }; // for the Media Player mod
  const label = () => document.querySelector('.ph-music .mlbl');
  const showTitle = () => {
    const l = label(), t = player && player.getVideoData && (player.getVideoData() || {}).title;
    if (l && t && player.getPlayerState() === 1) { l.textContent = 'Now playing · ' + t; l.title = t; }
  };

  const patch = () => {
    const YT = window.YT;
    if (!YT || !YT.Player || YT.Player.__cc) return;
    const Orig = YT.Player;
    const Player = function (el, opts) {
      if (!opts || opts.videoId !== ORIGINAL) return new Orig(el, opts);
      opts.videoId = order[0];
      opts.playerVars = Object.assign({}, opts.playerVars, { loop: 1, playlist: order.slice(1).join(',') });
      const ev = opts.events = Object.assign({}, opts.events);
      const onErr = ev.onError, onState = ev.onStateChange;
      // 2/5 bad video, 100 removed, 101/150 owner blocks playing it in apps: go to the next one instead of stopping
      ev.onError = e => { if ([2, 5, 100, 101, 150].includes(e.data) && player) player.nextVideo(); else if (onErr) onErr(e); };
      ev.onStateChange = e => { if (onState) onState(e); showTitle(); };
      player = new Orig(el, opts);
      window.__ccMusic.player = player;
      return player;
    };
    Player.prototype = Orig.prototype;
    Player.__cc = true;
    YT.Player = Player;
  };

  // The page loads YouTube's player only when music starts, then calls onYouTubeIframeAPIReady: adjust it just before.
  patch();
  let ready = window.onYouTubeIframeAPIReady;
  Object.defineProperty(window, 'onYouTubeIframeAPIReady', {
    configurable: true,
    get: () => ready && (() => { patch(); ready(); }),
    set: f => { ready = f; },
  });

  // ⏭ next song, just after the play/pause button in the music player
  const addNext = () => {
    const box = document.querySelector('.ph-music');
    if (!box || box.querySelector('.cc-next')) return;
    const pp = box.querySelector('.mbtn');
    const b = document.createElement('button');
    b.className = 'mbtn cc-next';
    b.textContent = '⏭';
    b.title = 'Next song';
    b.onclick = () => { if (player && player.nextVideo) player.nextVideo(); };
    if (pp) pp.after(b); else box.prepend(b);
  };
  addNext();
  // If the music started before this mod loaded (it does after a reload), the player already exists: take it over.
  let adopted = 0;
  function adopt() {
    if (!window.YT || typeof window.YT.get !== 'function') return;
    if (!player) {
      const f = document.querySelector('.ph-music iframe'), p = f && f.id && window.YT.get(f.id);
      // only once YouTube's player is ready: anything sent before that is ignored
      if (!p || typeof p.getPlayerState !== 'function' || typeof p.getPlaylist !== 'function' || !(p.getVideoData() || {}).video_id) return;
      player = p; window.__ccMusic.player = p; adopted = 1;
      p.addEventListener('onError', e => { if ([2, 5, 100, 101, 150].includes(e.data)) p.nextVideo(); });
      p.addEventListener('onStateChange', showTitle);
    }
    // put the playlist in (again, if it didn't take), at most a few times
    if (adopted && adopted <= 5 && (player.getPlaylist() || []).length < 2) {
      adopted++;
      const on = player.getPlayerState() === 1 || player.getPlayerState() === 3;
      if (on) player.loadPlaylist(order); else player.cuePlaylist(order);
      player.setLoop(true);
    }
  }
  setInterval(() => { adopt(); addNext(); showTitle(); }, 1000);
})();
