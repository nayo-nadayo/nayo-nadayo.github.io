// 스포티파이 플레이어. 다음에 나올 곡을 미리 올려 두어서, 카드를 넘기면 바로 소리가 납니다.
// 스포티파이 약관에 따라 플레이어를 가리거나 바꾸지 않고, 소리에 영상이나 장면 넘김을 맞추지 않으며, YouTube 재생과 섞지 않습니다.
import { el, calm } from './util.js';
const home = document.getElementById('phone'), noteEl = document.getElementById('note');
const SIZE = 6, LOADS = 3; // 지금 곡 + 미리 올려 둔 다섯 곡. 한꺼번에 여는 것은 셋까지입니다. 하나씩 여는 것보다 두 배 넘게 빠릅니다
// 곡마다 플레이어를 새로 만듭니다. 하나에 곡을 바꿔 끼우면 뒤로 가기를 눌렀을 때 앞 곡으로 돌아가 버립니다
const slots = [];
let api, text = {}, now = null, spot = null, wanted = [], again, later, cued = -1e4, quick = false; // cued: 마지막으로 카드가 바뀐 때, quick: 카드를 연달아 넘기는 중
// 앨범 주소(album:)로 틀면 플레이어에 이전/다음 버튼이 나오는데, 한 곡짜리 앨범에서 누르면 같은 노래가 처음으로 돌아갑니다. 한 번 틀어서 곡 주소(track)를 알게 되면 그다음부터는 그 주소로 틉니다
const uri = s => s.track || 'spotify:' + (s.spotify.includes(':') ? s.spotify : 'track:' + s.spotify);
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

function open(song, tries = 1) {
  const u = uri(song), need = wanted.map(uri);
  while (slots.length >= SIZE) close(slots.find(s => s !== cur() && !need.includes(s.uri)) || slots.find(s => s !== cur()));
  const box = el('div', 'spot off', el('div')), s = { uri: u, song, box, tries, born: performance.now() };
  slots.push(s); home.append(box); if (spot) place(box);
  api.createController(box.firstChild, { uri: u, width: '100%', height: 152 }, c => {
    s.sp = c; if (s.gone) return c.destroy();
    c.addListener('ready', () => { if (s.ready) return; s.ready = true; box.classList.add('on'); if (s !== cur()) return fill(); if (now.play) go(s); if (!quick) soon(); });
    c.addListener('playback_started', e => heard(s, e?.data));
    c.addListener('playback_update', ({ data }) => update(s, data));
  });
  box.querySelector('iframe')?.addEventListener('load', () => setTimeout(retry, 2000 * tries, s));
  return s;
}
// 스포티파이 서버가 백 번에 한두 번은 플레이어 대신 오류 문구(upstream request timeout)를 보냅니다. 페이지가 다 왔는데도 준비됐다는 소식이 없으면 새로 엽니다
function retry(s) {
  if (s.ready || s.gone) return;
  const mine = s === cur();
  if (mine && s.tries > 1) noteEl.textContent = text.offlineSpotify;
  if (s.tries > 4) { s.spent = true; return; } // 이 카드로 다시 오면 처음부터 다시 엽니다
  close(s, true); if (!mine && !wanted.includes(s.song)) return;
  const n = open(s.song, s.tries + 1); if (mine) { now.uri = n.uri; n.box.classList.remove('off'); }
}
function close(s, later) { // later: 자리만 비워 두고, 새 플레이어에서 소리가 난 다음에 없앱니다
  s.gone = true; clearTimeout(s.end); slots.splice(slots.indexOf(s), 1);
  if (later) { s.box.classList.add('off'); leftover.push(s); setTimeout(sweep, 8000); return; }
  try { s.sp?.destroy(); } catch { /* 이미 사라진 플레이어 */ }
  s.box.remove();
}
const leftover = [];
function sweep() { for (const s of leftover.splice(0)) { try { s.sp?.destroy(); } catch { /* 이미 사라진 플레이어 */ } s.box.remove(); } }
// 미리 올리기: 카드가 멈추면 바로 이어서 올립니다. 그래야 카드를 막 넘겨도 플레이어가 먼저 준비됩니다.
// 지금 곡이 아직 준비 중이면 그 곡이 나온 다음에 올립니다. 연달아 넘기는 중(quick)이면 곧 지나갈 곡이라 기다리지 않습니다
function soon(ms = 1500) { clearTimeout(later); later = setTimeout(fill, ms); }
function fill() {
  if (!api) return;
  const loading = slots.filter(s => !s.ready && performance.now() - s.born < 8000).length;
  for (const song of wanted.filter(s => !find(uri(s))).slice(0, Math.max(0, LOADS - loading))) open(song);
}
// at: 아직 아무 곡도 틀지 않았을 때, 곧 플레이어가 놓일 자리
export function prepare(songs, at) {
  wanted = songs.filter(s => s?.spotify && s !== now?.song).slice(0, SIZE - 1); if (at) spot = at;
  if (quick || !cur() || cur().ready) soon(at ? 100 : 250);
}

// 이미 나오고 있는 곡이면 그 플레이어를 그대로 옮겨 씁니다. 그래서 노래가 끊기거나 처음으로 돌아가지 않습니다
function show(o) {
  clearTimeout(again); noteEl.textContent = '';
  const old = cur(); let s = old && now.song === o.song ? old : find(uri(o.song));
  const from = s && s === old && !s.spent && o.ms && s.box.getBoundingClientRect();
  if (s?.spent) { close(s, s.left); s = null; }
  now = { from: now?.song === o.song ? now.from : 0, ...o, uri: s?.uri || uri(o.song) }; spot = o.at; // from: 나갔다 와서 아직 다시 나오기 전이면, 이어서 틀 자리를 그대로 물려받습니다
  if (old && old !== s && !old.gone) close(old);
  if (!api) { if (o.play) again = setTimeout(() => { if (!api) noteEl.textContent = text.offlineSpotify; }, 10000); return null; }
  s ||= open(o.song); place(s.box); s.box.classList.remove('off'); if (from) slide(s.box, from, o.ms);
  return s;
}
function slide(box, a, ms) {
  const b = box.getBoundingClientRect(); if (calm() || !box.animate) return;
  box.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.5,0,.15,1)' });
}
// 카드가 바뀌면 그 곡을 올려 둡니다. 소리는 play를 부를 때 납니다
export function cue(song, at) { const t = performance.now(); quick = t - cued < 1500; cued = t; show({ song, at, play: false }); }
// play({ song, at, ms, from, loop, stay, onEnd, onRound })
// ms: 나오던 곡을 옮길 때 움직이는 시간, from: 시작할 자리(1/1000초)
// loop: 넘어가지 않고 되풀이합니다. 되풀이할 때마다 onRound를 부릅니다. 아니면 끝날 때 onEnd를 부르고, 다음으로 넘어가면 onEnd가 true를 돌려줍니다
// stay: 마지막 화면의 노래. 다른 앱에 갔다 오면 멈춘 자리부터 이어서 틀고, 로그인해서 전곡을 듣는 사람에게는 끝까지 들려줍니다
export function play(o) { const s = show({ ...o, play: true }); if (s?.ready) go(s); }
// 소리를 끊지 않고 플레이어를 다른 자리로 옮깁니다. 멈춰 둔 노래는 멈춘 채로 옮깁니다. 옮길 플레이어가 없으면 false
export function move(o) { return !!cur() && !!show({ ...now, ...o }); }
function go(s) {
  if (away) return; // 돌아오면 다시 부릅니다
  if (s.begun) { if (s.paused) s.sp.resume(); return; }
  s.sp.play();
  again = setTimeout(() => { // 아직 준비 중이었다면 한 번 더 누르고, 그래도 안 되면 알려 줍니다
    if (s.begun || s !== cur()) return; s.sp.play();
    again = setTimeout(() => { if (!s.begun && s === cur()) noteEl.textContent = text.press; }, 2500);
  }, 1500);
}
function heard(s, d) {
  if (s !== cur() || s.begun || s.spent) return;
  if (away) return rest(s, true);
  if (s.uri.includes(':album:') && d?.playingURI?.startsWith('spotify:track:')) s.song.track ||= d.playingURI;
  sweep(); s.begun = performance.now(); now.play = true; clearTimeout(again); noteEl.textContent = ''; soon(300); plan(s, 0);
  if (now.from) { s.sp.seek(now.from / 1000); now.from = 0; }
}
// 스포티파이는 미리 듣기(15~29초)가 3분의 2쯤 지나면, 노래가 남아 있어도 가입 안내로 플레이어를 덮습니다. 그 직전에 다음으로 넘깁니다.
// 듣는 사람이 직접 멈추면 그때 안내가 뜨므로, 그 뒤로 다시 튼 곡은 끝까지 들려줍니다
const cut = s => Math.min(s.len || 15000, 30000) * .66 - 400;
function plan(s, at) {
  clearTimeout(s.end); s.at = at; s.when = performance.now();
  const end = s.own || s.whole ? (s.len || 30000) - 300 : cut(s);
  s.end = setTimeout(() => done(s), Math.max(0, end - at));
}
const where = s => s.at + (s.paused ? 0 : performance.now() - s.when); // 지금 나오는 자리
function update(s, d) {
  if (s !== cur() || away) { if (!d.isPaused) s === cur() && !s.spent ? rest(s, true) : s.sp.pause(); return; } // 나가기 직전에 튼 노래가 나간 뒤에 나오기 시작하면 바로 멈추고, 돌아오면 다시 틉니다
  if (d.duration > 0) s.len = d.duration;
  if (!d.isPaused) { s.paused = false; if (d.position > 0) { heard(s, d); plan(s, d.position); } return; }
  if (!s.begun || d.isBuffering || performance.now() - s.begun < 1000) return;
  // 멈춘 까닭: 끝까지 갔거나, 듣는 사람이 직접 멈췄거나. 멈추면서 자리를 0으로 알려 줄 때가 있어, 마지막으로 나오던 자리로 가립니다
  const at = Math.max(d.position || 0, where(s)); s.paused = true;
  if (s.len - at < 2000) done(s); else { s.own = true; s.at = at; clearTimeout(s.end); }
}
function done(s) {
  if (s !== cur() || s.spent) return;
  clearTimeout(s.end);
  if (now.loop && !s.own) {
    now.onRound?.();
    if (now.stay && !s.whole && s.len > 31000) { s.whole = true; plan(s, cut(s)); return; }
    s.sp.restart(); plan(s, 0); return;
  }
  s.spent = true;
  if (now.onEnd?.('end') !== true) setTimeout(() => { if (s === cur()) show({ ...now, play: false }); }, 230); // 넘어갈 곳이 없으면 처음 모습으로 되돌립니다
}
export function hide() { clearTimeout(again); noteEl.textContent = ''; const s = cur(); now = null; quick = false; if (s) close(s); }
export const fade = hide;

/* ---------- 나갔다 오기 ---------- */
// X, YouTube 같은 다른 앱이나 탭으로 나가면 노래를 멈추고, 돌아오면 그 자리부터 이어서 틉니다. 나가 있는 동안(away)에는 아무것도 틀지 않습니다.
// 안드로이드에서는 링크를 누르면 새 탭이 잠깐 열렸다 닫힌 다음에 앱이 뜹니다. 그 사이에 페이지가 잠깐 다시 보이므로, 조금 기다려서 정말 돌아왔는지 봅니다.
// 앱이 페이지를 다 가리지 않으면 가려졌다는 신호도 오지 않아서, 링크를 누르는 순간에 바로 멈춥니다
let away = document.hidden, back;
// 멈추면 스포티파이의 가입 안내가 플레이어를 덮으므로 감춰 두고, 돌아왔을 때 새 플레이어로 바꿉니다.
// 페이지에 스포티파이 플레이어가 하나도 없는 순간이 생기면, 크롬은 화면을 눌렀던 일을 잊고 자동재생을 막습니다. 그래서 새 플레이어에서 소리가 날 때까지 멈춘 플레이어를 남겨 둡니다(left)
function rest(s, resume) { now.resume = resume; s.spent = s.left = true; clearTimeout(s.end); s.sp.pause(); s.box.classList.add('off'); }
function leave() {
  clearTimeout(back); if (away) return; away = true; clearTimeout(again);
  const s = cur(); if (!s?.begun || s.spent) return;
  now.from = now.stay && !s.paused ? where(s) : 0; rest(s, now.stay && !s.paused);
}
function arrive(e) {
  clearTimeout(back); if (!away) return;
  const touched = e.type === 'pointerdown'; // 화면을 만졌으면 분명히 돌아온 것입니다
  back = setTimeout(() => {
    if (document.hidden || !touched && !document.hasFocus()) return;
    away = false; const s = cur(); if (!s) return;
    if (s.spent) now.resume ? play({ ...now }) : show({ ...now, play: false }); else if (now.play && s.ready) go(s);
  }, touched ? 0 : 700);
}
document.addEventListener('visibilitychange', e => document.hidden ? leave() : arrive(e));
document.addEventListener('click', e => { if (e.target.closest?.('a[href]')) leave(); });
for (const e of ['focus', 'pageshow', 'pointerdown']) addEventListener(e, arrive, true);
