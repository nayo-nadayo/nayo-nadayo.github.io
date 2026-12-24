// 스포티파이 플레이어. 다음에 나올 곡을 미리 올려 두어서, 카드를 넘기면 바로 소리가 납니다.
// 스포티파이 약관에 따라 플레이어를 가리거나 바꾸지 않고, 소리에 영상이나 장면 넘김을 맞추지 않으며, YouTube 재생과 섞지 않습니다.
import { el, calm } from './util.js';
const home = document.getElementById('phone'), noteEl = document.getElementById('note');
const SIZE = 3; // 지금 곡 + 미리 올려 둔 두 곡
// 곡마다 플레이어를 새로 만듭니다. 하나에 곡을 바꿔 끼우면 뒤로 가기를 눌렀을 때 앞 곡으로 돌아가 버립니다
const slots = [];
let api, text = {}, now = null, spot = null, wanted = [], again, later;
const uri = s => 'spotify:' + (s.spotify.includes(':') ? s.spotify : 'track:' + s.spotify);
const find = u => slots.find(s => s.uri === u), cur = () => now && find(now.uri);

export const isMuted = () => false;
export const setText = t => { text = t; };
export function start() {
  window.onSpotifyIframeApiReady = a => { api = a; if (now) show(now); soon(); };
  const s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.async = true; document.head.append(s);
}
function place(box) {
  const p = home.getBoundingClientRect(), r = spot.getBoundingClientRect();
  Object.assign(box.style, { left: r.left - p.left + 'px', top: r.top - p.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  box.style.setProperty('--h', (r.height || 152) + 'px'); // 스포티파이 플레이어는 높이가 80px이면 한 줄짜리 작은 모양으로 바뀝니다
}
addEventListener('resize', () => { const s = cur(); if (s) place(s.box); });

function open(u) {
  while (slots.length >= SIZE) close(slots.find(s => s !== cur() && !wanted.includes(s.uri)) || slots.find(s => s !== cur()));
  const box = el('div', 'spot off', el('div')), s = { uri: u, box, born: performance.now() };
  slots.push(s); home.append(box); if (spot) place(box);
  api.createController(box.firstChild, { uri: u, width: '100%', height: 152 }, c => {
    s.sp = c; if (s.gone) return c.destroy();
    c.addListener('ready', () => { if (s.ready) return; s.ready = true; if (s === cur()) { if (now.play) go(s); soon(); } else fill(); });
    c.addListener('playback_started', () => heard(s));
    c.addListener('playback_update', ({ data }) => update(s, data));
  });
  return s;
}
function close(s) {
  s.gone = true; clearTimeout(s.end); slots.splice(slots.indexOf(s), 1);
  try { s.sp?.destroy(); } catch { /* 이미 사라진 플레이어 */ }
  s.box.remove();
}
// 미리 올리기: 지금 곡이 나온 다음에 하나씩 올립니다
function soon(ms = 1500) { clearTimeout(later); later = setTimeout(fill, ms); }
function fill() {
  if (!api || slots.some(s => !s.ready && performance.now() - s.born < 8000)) return;
  const u = wanted.find(u => !find(u)); if (u) open(u);
}
// at: 아직 아무 곡도 틀지 않았을 때, 곧 플레이어가 놓일 자리
export function prepare(songs, at) {
  wanted = songs.filter(s => s?.spotify).map(uri).filter(u => u !== now?.uri).slice(0, SIZE - 1); if (at) spot = at;
  if (!cur() || cur().ready) soon(at ? 100 : undefined);
}

function show(o) {
  clearTimeout(again); noteEl.textContent = '';
  const u = uri(o.song); let old = cur(), s = find(u);
  if (s?.spent) { if (old === s) old = null; close(s); s = null; }
  now = { ...o, uri: u }; spot = o.at;
  if (old && old !== s) close(old);
  if (!api) { if (o.play) again = setTimeout(() => { if (!api) noteEl.textContent = text.offlineSpotify; }, 10000); return null; }
  s ||= open(u); place(s.box); s.box.classList.remove('off');
  return s;
}
// 카드가 바뀌면 그 곡을 올려 둡니다. 소리는 play를 부를 때 납니다
export function cue(song, at) { show({ song, at, play: false }); }
// play({ song, at, loop, onStart, onEnd, onRound }). 다음으로 넘어갈 때는 onEnd가 true를 돌려줍니다. loop면 넘어가지 않고 되풀이합니다.
// onRound를 주면 되풀이할 때마다 부르고, 로그인해서 전곡을 듣는 사람에게는 끝까지 들려준 다음 되풀이합니다
export function play(o) { const s = show({ ...o, play: true }); if (s?.ready) go(s); }
// 소리를 끊지 않고 플레이어를 다른 자리로 옮깁니다. 옮길 플레이어가 없으면 false
export function move(at, ms) {
  const s = cur(); if (!s) return false;
  const a = s.box.getBoundingClientRect(); now.at = spot = at; place(s.box); const b = s.box.getBoundingClientRect();
  if (!calm()) s.box.animate?.([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.5,0,.15,1)' });
  return true;
}
function go(s) {
  if (s.begun) { if (s.paused) s.sp.resume(); return; }
  s.sp.play();
  again = setTimeout(() => { // 아직 준비 중이었다면 한 번 더 누르고, 그래도 안 되면 알려 줍니다
    if (s.begun || s !== cur()) return; s.sp.play();
    again = setTimeout(() => { if (!s.begun && s === cur()) noteEl.textContent = text.press; }, 2500);
  }, 1500);
}
function heard(s) {
  if (s !== cur() || s.begun) return;
  s.begun = performance.now(); now.play = true; clearTimeout(again); noteEl.textContent = ''; now.onStart?.(); soon(300); plan(s, 0);
}
// 스포티파이는 미리 듣기(15~29초)가 3분의 2쯤 지나면, 노래가 남아 있어도 가입 안내로 플레이어를 덮습니다. 그 직전에 다음으로 넘깁니다.
// 듣는 사람이 직접 멈추면 그때 안내가 뜨므로, 그 뒤로 다시 튼 곡은 끝까지 들려줍니다
const cut = s => Math.min(s.len || 15000, 30000) * .66 - 400;
function plan(s, at) {
  clearTimeout(s.end);
  const end = s.own || s.whole ? (s.len || 30000) - 300 : cut(s);
  s.end = setTimeout(() => done(s), Math.max(0, end - at));
}
function update(s, d) {
  if (s !== cur()) { if (!d.isPaused) s.sp.pause(); return; }
  if (d.duration > 0) s.len = d.duration;
  s.paused = d.isPaused;
  if (!d.isPaused) { if (d.position > 0) { heard(s); plan(s, d.position); } return; }
  const been = s.begun ? performance.now() - s.begun : 0;
  if (been > 5000 && (!(d.position > 0) || s.len - d.position < 1000)) done(s); // 끝까지 가서 멈춘 것
  else if (been > 1000 && !d.isBuffering) { s.own = true; clearTimeout(s.end); } // 직접 멈춘 것
}
function done(s) {
  if (s !== cur() || s.spent) return;
  clearTimeout(s.end);
  if (now.loop && !s.own) {
    now.onRound?.();
    if (now.onRound && !s.whole && s.len > 31000) { s.whole = true; plan(s, cut(s)); return; }
    s.sp.restart(); plan(s, 0); return;
  }
  s.spent = true;
  if (now.onEnd?.('end') !== true) setTimeout(() => { if (s === cur()) show({ ...now, play: false }); }, 230); // 넘어갈 곳이 없으면 처음 모습으로 되돌립니다
}
export function hide() { clearTimeout(again); noteEl.textContent = ''; const s = cur(); now = null; if (s) close(s); }
export const fade = hide;
document.addEventListener('visibilitychange', () => {
  const s = cur(); if (!s) return;
  if (document.hidden) { if (s.begun) { s.spent = true; clearTimeout(s.end); s.sp.pause(); } }
  else if (s.spent) show({ ...now, play: false });
});
