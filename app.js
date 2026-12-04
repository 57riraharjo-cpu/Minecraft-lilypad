const isT = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || /iPad|iPhone|Android/i.test(navigator.userAgent);
if (!isT) document.body.classList.add('desktop');
document.getElementById('padbtn').onclick = () => document.body.classList.toggle('desktop');

let ac = null, bgm = null, dc = null;
const cache = new Map(), bc = new BroadcastChannel('lilypad-mp'), myId = Math.random().toString(36).slice(2, 6).toUpperCase();
const tracks = ['moon_2.ogg','norway.ogg','ballroom_pianist.ogg','nordic_sanctuary.ogg','sadway.ogg','calm1.ogg','calm2.ogg','calm3.ogg','hal1.ogg','hal2.ogg','hal3.ogg','hal4.ogg','nuance1.ogg','nuance2.ogg','piano1.ogg','piano2.ogg','piano3.ogg'];

const playMus = n => {
  if (bgm && !bgm.paused) return;
  const f = (!n || n === 'null' || n === 'next') ? tracks[Math.floor(Math.random() * tracks.length)] : n + '.ogg';
  const fld = (n === 'lemuria' || n === 'hidden_den') ? 'streaming' : 'music';
  bgm = new Audio('./sounddata/' + fld + '/' + f);
  bgm.volume = 0.22;
  bgm.onended = () => { bgm = null; playMus('next'); };
  bgm.onerror = () => { bgm = null; playMus('next'); };
  bgm.play().catch(() => {});
};

const ul = () => {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
  if (!bgm) playMus('next');
};
['pointerdown','mousedown','touchstart','keydown'].forEach(ev => addEventListener(ev, ul, true));

const loadB = async u => {
  if (cache.has(u)) return cache.get(u);
  try {
    const r = await fetch(u);
    if (!r.ok) { cache.set(u, null); return null; }
    const b = await ac.decodeAudioData(await r.arrayBuffer());
    cache.set(u, b);
    return b;
  } catch { cache.set(u, null); return null; }
};

const vars = {'step.grass':4,'step.stone':4,'step.wood':4,'step.sand':4,'step.gravel':4,'step.cloth':4,'step.snow':4,'dig.grass':4,'dig.stone':4,'dig.wood':4,'dig.sand':4,'dig.gravel':4,'random.glass':3,'mob.cow':4,'mob.cowhurt':3,'mob.chicken':3,'mob.chickenhurt':2,'mob.pig':3,'mob.sheep':3,'mob.zombie':3,'mob.zombiehurt':2,'mob.skeleton':3,'mob.skeletonhurt':4,'mob.spider':4,'mob.creeper':4,'mob.slime':5,'mob.slimeattack':2,'ext.gianthit':2};

const play3D = async (n, v = 1, p = 1, pan = 0) => {
  if (!ac) ul();
  if (ac.state === 'suspended') await ac.resume();
  if (v <= 0.01) return;
  const m = n.replace(/^dig\./, 'step.');
  const c = vars[m] || vars[n];
  const rel = (c ? m + (1 + Math.floor(Math.random() * c)) : m).replace(/\./g, '/');
  const ext = n === 'ext.dash' ? '.wav' : '.ogg';
  const buf = (await loadB('./sounddata/newsound/' + rel + ext)) || (await loadB('./sounddata/sound/' + rel + ext));
  if (!buf) return;
  const s = ac.createBufferSource(), g = ac.createGain(), pn = ac.createStereoPanner();
  s.buffer = buf;
  s.playbackRate.value = Math.max(0.5, Math.min(2, p));
  g.gain.value = Math.min(1, Math.max(0.45, v * 2.8));
  pn.pan.value = Math.max(-1, Math.min(1, pan));
  s.connect(g); g.connect(pn); pn.connect(ac.destination);
  s.start();
};
const pushMp = line => {
  if (typeof cjFileWrite === 'function') cjFileWrite('/files/mp_' + myId + '.txt', new TextEncoder().encode(line + '\n')).catch(() => {});
};
bc.onmessage = e => pushMp(e.data);
const setupDC = ch => { dc = ch; dc.onmessage = e => pushMp(e.data); };

document.getElementById('hostbtn').onclick = async () => {
  const hb = document.getElementById('hostbtn');
  hb.textContent = myId; hb.style.width = '64px';
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:://google.com' }] });
  setupDC(pc.createDataChannel('mp'));
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise(r => { pc.onicecandidate = e => { if (!e.candidate) r(); }; setTimeout(r, 1200); });
  const offer = btoa(JSON.stringify(pc.localDescription));
  prompt('Room ' + myId + ' ready! Same-PC tabs sync automatically. For iPad, copy Offer Code:', offer);
  const ans = prompt('Paste iPad Answer Code here (or Cancel for same-PC tabs):');
  if (ans) await pc.setRemoteDescription(JSON.parse(atob(ans.trim())));
};

document.getElementById('joinbtn').onclick = async () => {
  const offer = prompt('Paste Host Offer Code (or leave blank for same-PC tab):');
  if (!offer) { alert('Synced with local tabs!'); return; }
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:://google.com' }] });
  pc.ondatachannel = e => setupDC(e.channel);
  await pc.setRemoteDescription(JSON.parse(atob(offer.trim())));
  await pc.setLocalDescription(await pc.createAnswer());
  await new Promise(r => { pc.onicecandidate = e => { if (!e.candidate) r(); }; setTimeout(r, 1200); });
  prompt('Copy this Answer Code back to Host:', btoa(JSON.stringify(pc.localDescription)));
};

const logEl = document.getElementById('log'), say = m => { logEl.textContent += '\n' + m; }, oLog = console.log;
console.log = (...a) => {
  const m = a.join(' ');
  if (m.startsWith('[SND] ')) { const [n, v, p, pn] = m.slice(6).split('|'); play3D(n, +v, +p, +pn); return; }
  if (m.startsWith('[MUS] ')) { playMus(m.slice(6).trim()); return; }
  if (m.startsWith('[MP_POS] ')) { const d = 'POS|' + myId + '|' + m.slice(9); bc.postMessage(d); if (dc?.readyState === 'open') dc.send(d); return; }
  if (m.startsWith('[MP_BLK] ')) { const d = 'BLK|' + m.slice(9); bc.postMessage(d); if (dc?.readyState === 'open') dc.send(d); return; }
  oLog(...a); say(m);
};
console.error = (...a) => { oLog(...a); say('ERR: ' + a.join(' ')); };

const fpsEl = document.getElementById('fps'); let fr = 0, lt = performance.now();
const tick = n => { fr++; if (n - lt >= 500) { const f = Math.round(fr * 1000 / (n - lt)); fpsEl.textContent = 'FPS: ' + f; fpsEl.style.color = f >= 30 ? '#0f0' : f >= 15 ? '#ff0' : '#f55'; fr = 0; lt = n; } requestAnimationFrame(tick); };
requestAnimationFrame(tick);

document.getElementById('logbtn').onclick = () => { logEl.style.display = logEl.style.display === 'block' ? 'none' : 'block'; };
const hb = document.getElementById('hotbar');
for (let i = 1; i <= 9; i++) { const s = document.createElement('button'); s.className = 'slot'; s.innerText = i; s.dataset.key = 'Digit' + i; s.dataset.code = 48 + i; hb.appendChild(s); }

const getC = () => document.querySelector('#cheerpjDisplay canvas') || document.querySelector('canvas');
const sendKey = (t, c, k, ch = '') => (getC() || window).dispatchEvent(new KeyboardEvent(t, { key: ch || c, code: c, keyCode: k, which: k, bubbles: true }));
const sendMouse = (t, b, x = innerWidth / 2, y = innerHeight / 2) => {
  const c = getC();
  if (c) { const r = c.getBoundingClientRect(), cx = r.left + ((x / innerWidth) * r.width), cy = r.top + ((y / innerHeight) * r.height); c.focus(); c.dispatchEvent(new MouseEvent(t, { button: b, buttons: t === 'mousedown' ? (b === 0 ? 1 : 2) : 0, clientX: cx, clientY: cy, bubbles: true })); }
};
const typeKey = async e => {
  e.preventDefault();
  for (const ch of '264555-84644555-1586263-1345928-1275-832091') {
    const d = ch === '-', c = d ? 'Minus' : 'Digit' + ch, k = d ? 189 : ch.charCodeAt(0);
    sendKey('keydown', c, k, ch); sendKey('keypress', c, k, ch); sendKey('keyup', c, k, ch);
    await new Promise(r => setTimeout(r, 25));
  }
};
document.getElementById('qakey').ontouchstart = typeKey; document.getElementById('qakey').onclick = typeKey;

let snk = false;
document.querySelectorAll('.btn,.slot').forEach(el => {
  if (['qakey','logbtn','padbtn','hostbtn','joinbtn'].includes(el.id)) return;
  el.ontouchstart = e => { e.preventDefault(); if (el.dataset.mouse !== undefined) sendMouse('mousedown', +el.dataset.mouse); else if (el.dataset.toggle) { snk = !snk; el.style.background = snk ? 'rgba(100,255,100,.45)' : ''; sendKey(snk ? 'keydown' : 'keyup', el.dataset.key, +el.dataset.code); } else sendKey('keydown', el.dataset.key, +el.dataset.code); };
  el.ontouchend = e => { e.preventDefault(); if (el.dataset.mouse !== undefined) sendMouse('mouseup', +el.dataset.mouse); else if (!el.dataset.toggle) sendKey('keyup', el.dataset.key, +el.dataset.code); };
});

let lx = 0, ly = 0, mv = false; const pad = document.getElementById('look-pad');
pad.ontouchstart = e => { lx = e.touches[0].clientX; ly = e.touches[0].clientY; mv = false; sendMouse('mousemove', 0, lx, ly); };
pad.ontouchmove = e => { e.preventDefault(); mv = true; const x = e.touches[0].clientX, y = e.touches[0].clientY, dx = x - lx, dy = y - ly; lx = x; ly = y; getC()?.dispatchEvent(new MouseEvent('mousemove', { movementX: dx * 2.2, movementY: dy * 2.2, clientX: x, clientY: y, bubbles: true })); };
pad.ontouchend = () => { if (!mv) { sendMouse('mousedown', 0, lx, ly); setTimeout(() => sendMouse('mouseup', 0, lx, ly), 50); } };

const isL = location.hostname === 'localhost' || location.hostname === '127.0.0.1', rf = location.pathname.split('/')[1], bp = (!isL && rf) ? '/app/' + rf : '/app';
try {
  say('1. Initializing...');
  await cheerpjInit({ version: 8, memoryLimit: 1073741824, env: [], javaProperties: ['java.library.path=' + bp + '/libraries/', 'jinput.useDefaultPlugin=false'], libraries: { 'libGL.so.1': bp + '/libraries/libgl4es.so', 'liblwjgl.so': bp + '/libraries/liblwjgl.so' }, enableX11: true });
  say('2. Display...');
  cheerpjCreateDisplay(innerWidth, innerHeight);
  say('3. Launching...');
  await cheerpjRunMain('Launch', bp + '/Launch.jar:' + bp + '/minecraft.jar:' + bp + '/lwjgl.jar:' + bp + '/lwjgl_util.jar:' + bp + '/jinput.jar', myId, String(innerWidth), String(innerHeight));
} catch (e) { say('ERR: ' + e); }
