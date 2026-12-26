import { $, el, thumb, calm } from './util.js';
import { wheel, nudge } from './wheel.js';
import * as youtube from './player.js';
import * as spotify from './spotify.js';
import * as sound from './sound.js';
import * as deck from './deck.js';
import { arrange, openFinder, parent } from './finder.js';
import { spread } from './spread.js';
import { scatter, playOrder, places, span } from './board.js';
import { finale } from './finale.js';
import { photo } from './photo.js';

const json = async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.json(); };
// songs.json은 올해 곡, past.json은 지난해까지 나온 곡입니다. 지난 곡은 올해의 한 곡에서만 고를 수 있습니다
const [cfg, thisYear, past, members, texts] = await Promise.all(['data/config.json', 'data/songs.json', 'data/past.json', 'data/members.json', 'data/text.json'].map(json)), songs = [...thisYear, ...past];
// 소리를 어디서 가져올지: config.json의 sound가 "spotify"면 스포티파이, 아니면 YouTube
const SPOTIFY = cfg.sound === 'spotify', player = SPOTIFY ? spotify : youtube;
if (SPOTIFY) { document.body.classList.add('spotify'); spotify.start(); }
const byId = new Map([...songs.filter(s => s.was).map(s => [s.was, s]), ...songs.map(s => [s.id, s])]); // was: 영상을 바꾸기 전의 ID. 그때 공유한 링크도 그대로 열립니다
// 스포티파이에 미리 듣기가 없는 올해 곡(noPreview)은 월별 카드에서 처음에는 뺍니다. 첫 화면에서 "미리듣기 되는 곡만"을 끄면 소리 대신 YouTube 링크와 함께 나옵니다
const released = thisYear.filter(s => s.date <= cfg.cutoff), noPreview = SPOTIFY ? released.filter(s => !s.spotify).length : 0;
let usable;
function include(all) { usable = all || !noPreview ? released : released.filter(s => s.spotify); }
include(false);
// 올해의 한 곡은 지난 곡까지, 소리가 없는 곡도 모두 보여 줍니다. lastTree는 찾기 화면에서 마지막으로 열어 둔 자리입니다
const tree = arrange([...released, ...past], members), lastTree = {};
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const monthSongs = m => usable.filter(s => s.date.startsWith(`${cfg.year}-${String(m).padStart(2, '0')}`)).sort((a, b) => a.date.localeCompare(b.date));
// 미리 듣기 구간. "1:05"처럼 적어도 됩니다. 순서: start, 가장 많이 다시 본 지점(peak)의 몇 초 앞, 기본값
const sec = v => typeof v === 'string' ? v.split(':').reduce((a, n) => a * 60 + +n, 0) : v;
const startOf = s => s.start != null ? sec(s.start) : s.peak != null ? Math.max(0, sec(s.peak) - cfg.leadSeconds) : cfg.previewStart;
const clip = (s, len) => { const start = startOf(s); return { start, end: start + len }; };

// 음량: 웹에서 바꿀 수 있는 것은 YouTube 플레이어뿐이고, iPhone에서는 그것도 안 됩니다. 스포티파이 플레이어에는 음량 기능이 없습니다
const probe = new Audio(); probe.volume = .5;
const IPHONE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const VOLUME = !SPOTIFY && probe.volume === .5; let volume = VOLUME ? cfg.volume : 100;
if (VOLUME) youtube.setVolume(volume);

/* ---------- 언어 ---------- */
const guess = navigator.languages.map(l => l.slice(0, 2)).find(l => texts[l]) || 'en';
let lang = guess, t = texts[lang], entered = false;
const memberName = m => members.members[m][lang] || members.members[m].en;
const nameOf = o => o[lang] || o.en;
const monthName = m => new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(2026, m - 1, 1));
// credit에 일본어로 적힌 멤버와 기수 이름은 영어와 인도네시아어 화면에서 영어 이름으로 바꿔 보여 줍니다
const credit = s => !['en', 'id'].includes(lang) ? s.credit : s.credit && [...(s.by || []).map(m => members.members[m]), ...members.generations.map(g => g.name)].reduce((c, n) => c.replace(n.ja.replaceAll('\u200b', ''), n.en.replaceAll('\u200b', '')), s.credit);
const singer = s => credit(s) || (s.group ? (s.group === 'all' ? 'hololive' : nameOf(members.generations.find(g => g.id === s.group).name)) : s.by.map(memberName).join(', '));
function setLang(l) {
  lang = l; t = texts[l]; document.documentElement.lang = l; player.setText(t);
  $('title').textContent = document.title = `How was your ${cfg.year}?`;
  $('soundText').textContent = t.sound; $('unofficial').textContent = t.unofficial;
  $('only').querySelector('span').textContent = t.only; $('onlyNote').textContent = t.onlyNote.replace('{n}', noPreview);
  $('cutoff').textContent = (SPOTIFY ? t.cutoffSongs : t.cutoff).replace('{date}', new Intl.DateTimeFormat(l, { dateStyle: 'long' }).format(new Date(cfg.cutoff + 'T00:00')));
  $('reelSkip').textContent = t.skip;
  $('volume').querySelector('input').setAttribute('aria-label', t.volume);
  for (const [id, k] of [['bPlay', 'play'], ['bShare', 'share'], ['grab', 'keep'], ['all', 'all']]) $(id).setAttribute('aria-label', t[k]);
  nameNew();
}
// 마지막 화면의 ↻ 버튼(처음부터 다시). 링크를 받은 사람(guest)에게는 자기 것도 만들 수 있다고 글씨로 보여 줍니다
function nameNew() { const b = $('bNew'), guest = b.classList.contains('guest'); b.setAttribute('aria-label', guest ? t.mine : t.make); b.querySelector('span').textContent = guest ? t.mine : ''; }

/* ---------- 고른 카드와 공유 주소 ---------- */
// 고른 카드는 이 화면이 열려 있는 동안만 기억합니다. 다시 들어오면 처음부터 시작합니다.
// view: 달마다 마지막으로 본 카드, image: 곡마다 눌러서 고른 그림(0은 썸네일, 1~3은 장면), draft: 고르는 중인 올해의 한 곡
let state = { picks: {}, view: {}, image: {}, most: null, draft: null, at: 1, seen: false, done: false, seed: 1 };
try { localStorage.removeItem(`recap-${cfg.year}`); } catch { /* 예전에 저장된 기록을 지웁니다 */ }
const newSeed = () => 1 + Math.floor(Math.random() * 2e9);
// 월별 카드 + 올해의 most. 이미 고른 곡이 most면 그 카드가 크게 바뀝니다.
function hand() {
  const ids = MONTHS.map(m => state.picks[m]).filter(Boolean);
  if (state.most && !ids.includes(state.most)) ids.push(state.most);
  return { songs: ids.map(i => byId.get(i)), image: ids.map(i => state.image[i] || 0), big: state.most ? ids.indexOf(state.most) : null, seed: state.seed };
}
// 주소: #c=곡.곡.곡~올해의 한 곡 순서~배치~곡마다 고른 그림(모두 썸네일이면 생략). s/v곡/그림/ 은 링크 미리보기에 그 그림이 나오게 하는 페이지입니다
function shareUrl(h) {
  const i = h.big ?? h.songs.length - 1, n = h.image[i];
  return new URL(`s/v${h.songs[i].id}/${n ? n + '/' : ''}#c=${h.songs.map(s => s.id).join('.')}~${h.big ?? ''}~${h.seed.toString(36)}${h.image.some(Boolean) ? '~' + h.image.join('') : ''}`, new URL('.', location.href.split('#')[0])).href;
}
function readShared() {
  const m = location.hash.match(/^#c=([\w.-]+)~(\d*)~([0-9a-z]+)(?:~(\d+))?$/); if (!m) return null;
  const ids = m[1].split('.').slice(0, 13), bigId = m[2] === '' ? null : ids[+m[2]], seen = [...new Set(ids)].filter(i => byId.has(i));
  if (!seen.length) return null;
  const b = seen.indexOf(bigId);
  return { songs: seen.map(i => byId.get(i)), image: seen.map(i => +(m[4]?.[ids.indexOf(i)] || 0)), big: b < 0 ? null : b, seed: parseInt(m[3], 36) >>> 0 || 1 };
}

/* ---------- 화면 전환 ---------- */
let settle, warm; // settle: 카드가 멈춘 뒤 노래 틀기, warm: 장면 미리 받기
const rest = () => { clearTimeout(settle); clearTimeout(warm); };
let curtain = null; // 마지막 장면이 나오는 동안만 있습니다
function show(id) {
  curtain?.stop(); curtain = null; rest(); player.hide();
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}
// 화면이 바뀔 때마다 방문 기록을 남깁니다. 휴대폰의 뒤로 가기를 누르면 바로 앞 화면으로 갑니다.
// 음량 맞추는 카드부터 올해의 한 곡까지는 한 화면으로 칩니다(step). 달마다 기록을 남기면 뒤로 갈 때마다 앞 노래가 다시 나옵니다.
// close가 있는 것은 화면 위에 겹쳐 뜬 창이라, 뒤로 가면 그 창만 닫습니다
const KEY = Math.random().toString(36).slice(2), trail = []; let pos = 0, leaving = false, then = null;
function visit(fn, { close, replace, url = '' } = {}) {
  if (!replace) trail.length = ++pos;
  trail[pos] = { fn, close };
  history[replace ? 'replaceState' : 'pushState']({ key: KEY, pos }, '', url || undefined);
  fn();
}
const step = fn => visit(fn, { replace: true });
function back(after, n = 1) { if (leaving) return; leaving = true; then = after || null; setTimeout(() => { leaving = false; }, 400); history.go(-n); }
addEventListener('popstate', e => {
  leaving = false; const from = pos, f = then; then = null;
  if (e.state?.key !== KEY) { pos = trail.length; return visit(start, { replace: true }); } // 주소를 직접 바꿨거나 새로 고친 경우
  pos = e.state.pos;
  if (pos === from - 1 && trail[from].close) trail[from].close(); else trail[pos].fn();
  f?.();
});

// 국기는 캔버스에 그립니다. 다크모드에서 그림의 색까지 바꾸는 브라우저가 있는데, 캔버스는 건드리지 않습니다
const flags = [...document.querySelectorAll('[data-flag]')].map(c => new Promise(done => {
  const img = new Image(), r = Math.max(2, devicePixelRatio || 1);
  img.onload = () => { c.width = 26 * r; c.height = 19 * r; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); done(); };
  img.src = `icons/${c.dataset.flag}.png`;
}));
// 크롬이 다크모드에 맞춰 페이지를 어둡게 바꿔 놓았으면, 바뀌지 않고 남는 선과 아이콘만 밝게 맞춥니다
{
  const x = el('i'); x.style.cssText = 'display:none;background-color:canvas;color-scheme:light'; document.body.append(x);
  document.documentElement.classList.toggle('darkened', getComputedStyle(x).backgroundColor !== 'rgb(255, 255, 255)'); x.remove();
}
let afterFlag = null;
function intro(next) { afterFlag = next || null; $('filter').hidden = !noPreview || !!next; show('intro'); } // 공유받은 카드를 듣기 전에는 고를 것이 없어 감춥니다
{
  const only = $('only').querySelector('input'); only.checked = true;
  only.onchange = () => { include(!only.checked); $('onlyNote').classList.toggle('on', !only.checked); };
}
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
  setLang(b.dataset.lang); sound.unlock(); entered = true;
  const go = afterFlag; afterFlag = null; go ? go() : visit(route());
});
// 지금 보여 줄 화면
function route() {
  if (state.done) { const h = hand(); return () => board(h, true); }
  const m = state.at; return !state.seen ? howto : m > 12 ? most : () => month(m);
}

/* ---------- 카드 화면 공통 ---------- */
function face({ song, title, sub, solo, find, ask, under, top }) {
  show('deck'); closeTree(); $('spread').hidden = $('all').hidden = $('volume').hidden = true; $('deck').classList.remove('laid'); $('deck').classList.remove('first');
  $('deck').classList.toggle('solo', !!solo); $('deck').classList.toggle('listen', SPOTIFY && !!song);
  $('card').classList.toggle('blank', !song); $('card').classList.remove('demo');
  $('pic').replaceChildren(); if (song) picture(song);
  $('name').replaceChildren(title ?? ''); $('who').textContent = sub ?? ''; $('count').replaceChildren();
  $('find').hidden = !find; $('find').textContent = find ?? ''; $('lyrics').hidden = true;
  $('ask').hidden = !ask; $('ask').textContent = ask ?? ''; $('deck').classList.toggle('ask', !!ask);
  $('under').textContent = under ?? ''; $('top').textContent = top ?? ''; $('top').title = ''; $('top').classList.remove('prev');
  $('grab').style.minHeight = find && !ask && !SPOTIFY ? '96px' : '';
}
const put = ms => ({ keepMs: ms * 1000, beforeKeep() { rest(); player.fade(); if (!player.isMuted()) sound.sleeve(ms, cfg.sleeveVolume * volume / 100); } });
// 스포티파이는 다음 카드가 올 때까지 소리를 끊지 않습니다. YouTube는 카드 위에 겹쳐 있어 바로 치웁니다
const lift = () => { rest(); if (!SPOTIFY) player.hide(); };
// 다음에 볼 만한 곡들의 그림과 플레이어를 미리 받아 둡니다. 앞에 적은 곡부터 받습니다
const prepare = songs => { for (const s of songs) if (s) new Image().src = `https://i.ytimg.com/vi/${s.id}/hq720.jpg`; if (SPOTIFY) player.prepare(songs); };
const after = (list, i, d, k) => Array.from({ length: Math.min(k, list.length - 1) }, (_, j) => list.at((i + d * (j + 1)) % list.length)); // i번째 카드에서 d쪽으로 넘기면 나올 k장
const cue = song => { if (!SPOTIFY) return; caption($('sound'), song, true); song.spotify ? player.cue(song, $('sound')) : player.hide(); };
// 스포티파이 주소가 없는 곡은 플레이어 자리에 제목을 적고 YouTube로 안내합니다
function caption(at, song, withLink) {
  if (song.spotify) return at.replaceChildren();
  const a = el('a', '', t.listen); a.href = `https://www.youtube.com/watch?v=${song.id}`; a.target = '_blank'; a.rel = 'noopener';
  at.replaceChildren(el('b', '', song.title), el('span', '', singer(song)), ...(withLink ? [a] : []));
}
// 가사는 권리자 허락이 있어야 실을 수 있어서, 허락을 받고 싣는 가사 사이트(歌ネット)에서 제목을 찾은 화면으로 보냅니다. 올해 곡은 새로 나온 순서, 지난 곡은 인기 순서로 나옵니다.
// 제목 속 ♡, ☆, ！ 같은 기호는 사이트마다 다르게 적으므로, 기호로 나눈 것 중 가장 긴 조각으로 찾습니다
function lyrics(a, song) {
  const size = w => [...w].reduce((n, c) => n + (c > '~' ? 3 : 1), 0);
  const words = song.title.normalize('NFC').split(/ \(| \/ |[!?]|feat\.|[^\p{L}\p{N}\p{M}・\x20-\x7e]/u).map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})]+$/gu, ''));
  a.href = `https://www.uta-net.com/search/?Aselect=2&Bselect=&Keyword=${encodeURIComponent(words.sort((x, y) => size(y) - size(x))[0])}&sort=${song.date < String(cfg.year) ? 4 : 6}`;
  a.textContent = t.lyrics; a.hidden = false;
}
// 스포티파이는 곡을 미리 올려 두므로 바로 틉니다. YouTube는 틀 때마다 광고가 붙을 수 있어 카드가 멈춘 뒤 잠깐 기다립니다
const previewLater = (song, onEnd) => { clearTimeout(settle); if (cfg.autoPreview) settle = setTimeout(() => preview(song, onEnd), SPOTIFY ? 120 : cfg.previewDelay * 1000); };
const preview = (song, onEnd) => {
  if (SPOTIFY) return song.spotify && player.play({ song, at: $('sound'), onEnd });
  const c = clip(song, cfg.previewSeconds); if (song.end != null) c.end = sec(song.end); player.play({ id: song.id, ...c, at: $('pic') });
};

// 그림 고르기: 카드를 누르면 YouTube가 영상마다 뽑아 둔 장면 세 장이 한 장씩 나오고, 한 번 더 누르면 썸네일로 돌아옵니다. 마지막에 본 그림이 마지막 화면의 카드가 됩니다.
// 스포티파이 약관이 노래에 슬라이드쇼를 맞추는 것을 막으므로, 시간에 맞춰 저절로 바꾸지 않고 누를 때만 바꿉니다
// scenes에 다른 영상 ID를 적으면 그 영상의 세 장면을, ["영상ID/2", "영상ID/3"]처럼 적으면 그 장면만 씁니다. 음원 영상(audio)은 그림이 하나뿐이라 장면이 없습니다
const scenes = s => Array.isArray(s.scenes) ? s.scenes : s.audio && !s.scenes ? [] : [1, 2, 3].map(n => `${s.scenes || s.id}/${n}`);
const shot = (s, n) => scenes(s)[n - 1] || s.id; // n번째 그림의 주소. 0이면 썸네일
function scene(song, n, on) { // n번째 장면을 카드에 올려 둡니다. on이 아니면 아직 보이지 않습니다
  const have = $('pic').querySelector(`[data-n="${n}"]`); if (have || !scenes(song)[n - 1]) return have;
  const img = thumb(shot(song, n)); img.className = on ? 'scene on' : 'scene'; img.dataset.n = n; $('pic').append(img); return img;
}
function picture(song) { const n = state.image[song.id]; $('pic').replaceChildren(thumb(song.id)); if (n) scene(song, n, true); } // 전에 고른 그림이 있으면 그 그림으로
async function flip(song) {
  if (!scenes(song).length) return;
  const at = +($('pic').querySelector('.on')?.dataset.n || 0), next = scene(song, at + 1), ok = next && await next.ready;
  if (next && !next.isConnected) return; // 받는 동안 다른 카드로 넘어갔습니다
  state.image[song.id] = ok ? at + 1 : 0;
  for (const i of $('pic').querySelectorAll('.scene')) {
    const on = i.classList.contains('on'); i.className = 'scene' + (ok && i === next ? ' on' : on ? (ok ? ' was' : ' out') : '');
  }
  if (ok) scene(song, at + 2);
}
const warmUp = song => { if (SPOTIFY) { clearTimeout(warm); warm = setTimeout(() => scene(song, (state.image[song.id] || 0) + 1), 900); } };

/* ---------- 첫 카드들: 음량 맞추기와 조작법 ---------- */
// config.json의 first에 적은 곡들을 달마다 고를 때와 똑같이 넘겨 봅니다. 아래로 밀면 고르는 대신 시작합니다
function howto() {
  const list = cfg.first, n = list.length; let i = 0, dir = 1, videos;
  const guide = el('span', '', el('span', '', '↔  ' + t.sideways), el('span', '', '↓  ' + t.down), SPOTIFY ? el('span', '', '◎  ' + t.tap) : null); guide.id = 'howto';
  const draw = () => {
    const s = list[i]; videos = [...(s.videos || [s.id])];
    picture(s); wheel($('count'), n, i);
    const jan = monthSongs(1), first = firstOf(1);
    cue(s); prepare([...after(list, i, dir, 1), first, ...after(jan, jan.indexOf(first), 1, 3)]);
  };
  face({ song: list[i], solo: n < 2, title: guide, under: t.begin, top: VOLUME ? t.volume : t.phoneVolume });
  $('deck').classList.add('first'); $('volume').hidden = !VOLUME; draw();
  // 음량을 맞출 수 있도록 넘길 때까지 되풀이합니다. 나라에 따라 막힌 영상이 있어, YouTube에서는 재생되는 것이 나올 때까지 차례로 틉니다
  const sing = () => SPOTIFY ? player.play({ song: list[i], at: $('sound'), loop: true }) : player.play({ id: videos[0], start: startOf(list[i]), at: $('pic'), quiet: videos.length > 1, onEnd: why => { if (why === 'error' && videos.length > 1) { videos.shift(); sing(); } } });
  const later = ms => { clearTimeout(settle); settle = setTimeout(sing, ms); warmUp(list[i]); }, still = () => $('card').classList.remove('demo');
  if (SPOTIFY) $('card').classList.add('demo'); // YouTube는 영상이 카드 위에 있어 카드를 움직여 보일 수 없습니다
  const hold = put(cfg.sleeveSeconds), wait = cfg.previewDelay * 1000;
  deck.setHandlers({
    ...hold, beforeKeep() { still(); hold.beforeKeep(); }, lift() { still(); lift(); },
    settle: () => later(SPOTIFY ? 120 : wait), tapCard: SPOTIFY ? () => { still(); flip(list[i]); } : sing,
    turn: n > 1 ? d => { dir = d; i = (i + d + n) % n; draw(); } : null, drag: nudge,
    keep() { state.seen = true; onward(0); },
  });
  $('top').onclick = null; $('under').onclick = () => deck.keep();
  later(wait);
}
{
  const [bar, out] = ['input', 'output'].map(k => $('volume').querySelector(k)), print = () => { out.textContent = volume; };
  bar.value = volume; print();
  bar.oninput = () => { volume = +bar.value; print(); youtube.setVolume(volume); };
}

/* ---------- 월별 고르기 ---------- */
const firstOf = m => { const list = monthSongs(m), at = id => list.find(s => s.id === id); return at(state.picks[m]) || at(state.view[m]) || list[0]; }; // 고른 카드, 마지막으로 본 카드, 첫 카드 순서
function onward(m) { const next = MONTHS.find(k => k > m && monthSongs(k).length); step(next ? () => month(next) : most); }
// 왼쪽 위 글씨를 누르면 앞 달로 갑니다. 앞 달이 없으면 첫 화면으로 나갑니다
function backTo(m) {
  const prev = MONTHS.filter(k => k < m && monthSongs(k).length).pop();
  $('top').classList.toggle('prev', !!prev); $('top').title = prev ? t.back : ''; $('top').onclick = () => prev ? step(() => month(prev)) : back();
}
// 그 달의 카드를 다 본 다음에 카드를 또 넘기면, 그 달의 카드가 한 화면에 모두 펼쳐집니다. 누르면 그 카드로 바로 갑니다. 저절로 펼쳐지는 것은 달마다 한 번이고, 그다음부터는 오른쪽 아래 버튼으로 엽니다
const met = new Set(), laid = new Set(); let respread = null; // met: 본 곡, laid: 펼쳐 본 달
function month(m, pick) { // pick: 펼친 화면에서 돌아올 때. { i: 몇 번째 곡, from: 그 카드가 놓여 있던 자리 }
  state.at = m;
  const list = monthSongs(m), n = list.length; let i = pick?.i ?? Math.max(0, list.indexOf(firstOf(m))), dir = 1, auto = false;
  const draw = () => {
    const s = list[i]; state.view[m] = s.id; met.add(s.id); $('all').hidden = n < 4 || !list.every(x => met.has(x.id));
    picture(s); $('name').textContent = s.title; $('who').textContent = singer(s); wheel($('count'), n, i);
    const [near, ...far] = after(list, i, dir, 4);
    lyrics($('lyrics'), s); cue(s); prepare([near, firstOf(m + 1), ...far]); // 플레이어 자리는 나머지가 다 놓인 뒤에 정해집니다
  };
  const lay = () => {
    laid.add(m); let next = { i }; const from = $('card').parentElement.getBoundingClientRect(); // 카드 뭉치가 놓여 있던 자리
    visit(() => {
      lift(); player.hide(); $('all').hidden = true; $('deck').classList.add('laid'); $('spread').hidden = false;
      $('top').classList.remove('prev'); $('top').onclick = () => back(); $('under').onclick = () => back(() => onward(m));
      const cards = list.map(s => ({ pic: shot(s, state.image[s.id]), name: `${s.title}, ${singer(s)}` })), choose = (k, at) => { next = { i: k, from: at }; setTimeout(back, 130); };
      const unfold = from => spread($('spread'), cards, { from, note: t.again, choose }); unfold(from); respread = () => unfold();
    }, { close: () => month(m, next) });
  };
  // 노래가 끝나면 다음 카드로 넘어갑니다. 넘어온 카드가 소리 없는 곡이면 잠깐 보여 주고 또 넘어갑니다
  const next = SPOTIFY && n > 1 ? () => deck.idle() && (deck.turn(-1), auto = true) : undefined;
  face({ song: list[i], solo: n < 2, under: t.nextMonth, top: monthName(m) }); draw();
  deck.setHandlers({
    ...put(cfg.sleeveSeconds), lift() { auto = false; lift(); }, tapCard: () => SPOTIFY ? flip(list[i]) : preview(list[i], next),
    settle() { warmUp(list[i]); if (SPOTIFY && !list[i].spotify) { clearTimeout(settle); if (auto) settle = setTimeout(next, 4000); } else previewLater(list[i], next); },
    turn: n > 1 ? d => { if (d === dir && !$('all').hidden && !laid.has(m)) { lay(); return false; } dir = d; i = (i + d + n) % n; draw(); } : null, drag: nudge,
    keep() { state.picks[m] = list[i].id; onward(m); },
  });
  pick?.from ? deck.land(pick.from) : deck.enter();
  backTo(m);
  $('under').onclick = () => onward(m); $('all').onclick = lay;
}

/* ---------- 올해의 한 곡 ---------- */
let rise = false; // 방금 찾기 화면에서 곡을 골랐으면 카드가 아래 틈에서 올라옵니다
function most() {
  state.at = 13;
  let song = state.draft || byId.get(state.most) || null;
  const draw = () => {
    face({ song, solo: true, title: song?.title, sub: song && singer(song), find: song ? t.findOther : t.find, ask: song ? null : t.ask, under: t.skip, top: t.question });
    if (song) { lyrics($('lyrics'), song); cue(song); }
    deck.setHandlers({
      ...put(cfg.sleeveSecondsMost), lift, canKeep: () => !!song, empty: open, settle: () => { if (song) { warmUp(song); previewLater(song); } }, tapCard: () => !song ? open() : SPOTIFY ? flip(song) : preview(song),
      keep() { state.most = song.id; finish(); },
    });
    $('find').onclick = open; backTo(13);
    $('under').onclick = () => { state.most = state.draft = null; finish(); };
    if (song) deck.enter(rise); rise = false;
  };
  // 찾기 화면: 멤버, 곡으로 들어갈 때마다 기록을 남겨서, 휴대폰의 뒤로 가기도 한 단계씩 올라갑니다
  const open = () => {
    const base = pos, shut = () => back(null, pos - base); let finder;
    visit(() => {
      lift(); if (SPOTIFY) { player.hide(); $('deck').classList.remove('listen'); }
      $('stage').hidden = $('lyrics').hidden = true; $('tree').hidden = false; $('under').textContent = t.close; $('under').onclick = shut;
      $('deck').onclick = e => { if (!$('tree').hidden && e.target === $('deck')) shut(); };
      finder = openFinder($('tree'), tree, {
        gen: g => nameOf(g.name), member: memberName, together: t.together, all: members.all[lang], back: t.up, picture: s => shot(s, state.image[s.id]),
        others: (s, me) => credit(s) || (me && s.by?.length > 1 ? s.by.filter(x => x !== me).map(memberName).join(', ') : ''),
      }, {
        down: (path, from) => { if (!leaving) visit(() => finder.go(path, from), { close: () => finder.go(parent(path)) }); },
        up: () => pos - base > 1 ? back() : finder.go(parent(finder.path)),
        choose(s) { if (leaving) return; state.draft = s; rise = true; setTimeout(shut, 150); },
      }, lastTree);
    }, { close() { song = state.draft || song; draw(); } });
  };
  draw();
}
function closeTree() { $('tree').hidden = true; $('stage').hidden = false; }
function finish() {
  const h = hand();
  if (!h.songs.length) { step(() => month(1)); toast(t.none); return; }
  state.done = true; h.seed = state.seed = newSeed();
  let first = true; visit(SPOTIFY ? () => { board(h, true, first); first = false; } : () => reel(h)); // 뒤로 가기로 돌아왔을 때는 마지막 장면을 되풀이하지 않습니다
}
function toast(msg) { $('note').textContent = msg; setTimeout(() => { if ($('note').textContent === msg) $('note').textContent = ''; }, 2500); }

/* ---------- 하이라이트 (YouTube로 들려줄 때) ---------- */
function reel(h) {
  show('reel');
  const song = h.songs[h.big ?? h.songs.length - 1], strip = $('strip'); let over = false, run, wait;
  $('reelPic').replaceChildren(thumb(song.id));
  strip.replaceChildren(...h.songs.map((s, i) => el('div', 'card mini', el('div', 'pic', thumb(shot(s, h.image[i]), true)))));
  const end = () => { if (over) return; over = true; clearTimeout(wait); run?.cancel(); $('reel').onclick = null; visit(() => board(h, true), { replace: true }); };
  const roll = () => {
    if (over || run) return; clearTimeout(wait);
    const ms = Math.min(cfg.highlightSeconds, 6 + h.songs.length * 2) * 1000;
    if (!strip.animate) { setTimeout(end, 4000); return; }
    run = strip.animate(calm() ? [{ opacity: 1 }, { opacity: 1 }] : [{ transform: 'none' }, { transform: `translateX(-${strip.scrollWidth}px)` }], { duration: calm() ? 6000 : ms, easing: 'linear' });
    if (calm()) strip.style.paddingLeft = '12px';
    run.onfinish = end;
  };
  player.play({ id: song.id, ...clip(song, cfg.highlightSeconds), at: $('reelPic'), onStart: roll, onEnd: roll });
  wait = setTimeout(roll, 20000); // 광고가 먼저 나올 수 있어 노래가 시작될 때까지 기다립니다
  $('reel').onclick = end;
}

/* ---------- 흩뿌린 카드 ---------- */
let view = null, relay = null;
function board(h, mine, first) {
  show('board'); view = h; live = null; $('viewer').hidden = $('end').hidden = true; $('month').textContent = ''; $('board').classList.remove('opening', 'singing');
  const see = order => need(() => visit(() => watch(order), { close: shutViewer })), open = i => see([i]);
  const lay = (still, sharp) => {
    scatter($('table'), h.songs.length, h.big, h.seed, (i, small) => thumb(shot(h.songs[i], h.image[i]), small && !sharp), open, i => `${h.songs[i].title}, ${singer(h.songs[i])}`, still); fit(); share(h);
    if (mine) history.replaceState(history.state, '', shareUrl(h).replace(/^.*#/, '#')); // X에 다녀오는 사이에 휴대폰이 이 페이지를 닫았어도, 다시 열리면 고른 카드가 그대로 나옵니다
  };
  lay(first, first); relay = () => lay(true); if (first) premiere(h);
  $('table').onclick = () => { if (mine) { h.seed = state.seed = newSeed(); lay(); } };
  $('bPlay').onclick = () => { const all = playOrder(h.songs.length, h.big, h.seed), k = Math.max(0, all.indexOf(live)); see([...all.slice(k), ...all.slice(0, k)]); }; // 나오고 있는 노래부터 이어서
  $('bNew').classList.toggle('guest', !mine); nameNew();
  $('bNew').onclick = () => {
    if (mine && !confirm(t.restart)) return;
    if (mine) state = { ...state, picks: {}, view: {}, image: {}, most: null, draft: null, at: 1, done: false };
    visit(mine ? route() : () => intro(), { url: location.pathname + location.search }); // 공유 주소로 들어왔으면 첫 화면부터 시작하고, 주소에서 카드 부분을 지웁니다
  };
  // 링크로 바로 들어온 사람은 소리와 비공식 안내를 먼저 봅니다
  function need(fn) { if (entered) return fn(); visit(() => intro(() => back(fn))); }
}
// 노래는 맨 아래 작은 플레이어와 감상 화면 사이를 오가며 이어집니다. 어느 버튼을 눌러도 나오던 노래가 처음으로 돌아가지 않습니다. live: 지금 나오는 카드의 순서
let live = null;
const sing = (i, o) => { const again = live === i; live = i; player.play({ song: view.songs[i], stay: true, ms: again ? 380 : 0, ...o }); };
// 나오던 노래를 맨 아래 작은 플레이어로 내려놓습니다. 나오는 노래가 없으면 자리를 비웁니다
function dock(ms = 380) {
  const on = SPOTIFY && live != null && player.move({ at: $('bar'), ms, loop: true, onRound: null, onEnd: null });
  if (!on) { live = null; player.hide(); }
  $('board').classList.toggle('singing', on); fit();
}
// 작은 플레이어가 있는 동안(singing)에는 버튼이 그 위로 올라가므로, 카드도 버튼에 걸리지 않게 한꺼번에 조금 물러납니다
function fit() {
  const b = $('board'), table = $('table'); if (!b.classList.contains('singing')) { table.style.transform = ''; return; }
  const [y0, y1] = span(places(table)), top = parseFloat(getComputedStyle(b).paddingTop), room = $('icons').offsetTop - 16 - top, k = Math.min(1, room / (y1 - y0));
  table.style.transform = `translateY(${(top + room / 2 - (y0 + y1) / 2 * k).toFixed(1)}px) scale(${k.toFixed(4)})`;
}
// 다 고른 다음 한 번만 나오는 마지막 장면. 올해의 한 곡이 앞으로 나오면 노래가 나오고, 한 번 다 나오거나 화면을 누르면 카드가 모두 놓인 화면이 됩니다. 노래는 그 뒤로도 이어집니다
function premiere(h) {
  const song = h.songs[h.big], slot = $('endSound'), again = relay, size = () => `${$('table').clientWidth} ${$('table').clientHeight}`, was = size();
  $('endTitle').textContent = `This was my ${cfg.year}`; $('end').hidden = false; $('board').classList.add('opening'); relay = null; let sung = false;
  if (song) caption(slot, song, true); else slot.replaceChildren();
  const start = at => { sung = true; sing(h.big, { at, loop: true, onRound: () => curtain?.settle() }); };
  curtain = finale({
    table: $('table'), big: h.big, slot,
    name(i) { const m = MONTHS.find(k => state.picks[k] === h.songs[i].id); return m ? monthName(m) : ''; },
    say(text) { $('month').textContent = text; if (text) $('month').animate?.([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], 200); },
    swish: s => sound.sleeve(s, cfg.sleeveVolume),
    sing() { if (song.spotify) start(slot); else settle = setTimeout(() => curtain?.settle(), 6000); }, // 소리가 없는 곡은 제목과 YouTube 링크를 잠깐 보여 줍니다
    done(ms) {
      rest(); $('board').classList.remove('opening'); relay = again;
      if (song?.spotify && !sung) start($('bar')); // 노래가 나오기 전에 눌러서 넘긴 경우
      dock(ms); size() !== was ? relay() : share(h);
    },
  });
  if (song) player.prepare([song], slot);
}
const shutViewer = () => { $('viewer').hidden = true; dock(); };
function watch(order) {
  const v = $('viewer'), pic = $('viewPic'), link = $('viewLink'), alone = order.length < 2; let n = 0;
  // 여기서 소리가 안 나는 곡은 이어 듣기에서 건너뛰고, 그 카드만 눌렀을 때 YouTube로 안내합니다
  const all = order, loud = order.filter(i => !SPOTIFY || view.songs[i].spotify); if (loud.length) order = loud;
  v.hidden = false; link.hidden = !SPOTIFY;
  const step = () => {
    if (v.hidden) return; if (n >= order.length) return back();
    const i = order[n++], s = view.songs[i], left = all.slice(all.indexOf(i)).map(k => view.songs[k].id), last = n === order.length;
    link.textContent = s.audio && left.length < 2 ? t.listen : t.youtube; link.href = left.length > 1 ? `https://www.youtube.com/watch_videos?video_ids=${left.join()}` : `https://www.youtube.com/watch?v=${s.id}`;
    pic.replaceChildren(thumb(shot(s, view.image[i]))); lyrics($('viewLyrics'), s); if (SPOTIFY) caption($('viewSound'), s);
    if (!SPOTIFY) player.play({ id: s.id, at: pic, start: sec(s.start) || 0, onEnd: step });
    else if (!s.spotify) { live = null; player.hide(); }
    // 마지막 곡은 한 번 다 나오면 되풀이하면서 맨 아래로 내려가고, 한 장만 볼 때는 닫을 때까지 되풀이합니다
    else sing(i, { at: $('viewSound'), loop: last, onEnd: last ? null : step, onRound: last && !alone ? () => back() : null });
    if (!last) prepare([view.songs[order[n]]]);
  };
  v.onclick = e => { if (e.target === v) back(); };
  step();
}
// 공유: 누르면 X의 글쓰기 화면이 바로 열리고, 링크가 들어가 있습니다. X는 링크로 이미지를 받지 않아서,
// 놓인 카드를 찍은 이미지를 미리 만들어 두었다가 누를 때 휴대폰에 저장합니다. 이미지를 만들지 못하는 브라우저에서는 X만 엽니다
const SAMSUNG = /SamsungBrowser/.test(navigator.userAgent) && /Android/.test(navigator.userAgent);
let posting = '', taken = null, taking; // posting: 지금 카드로 X에 쓸 글의 주소, taken: 그 주소에 맞춰 만들어 둔 이미지
function share(h) {
  const a = $('bShare'), key = posting = `https://x.com/intent/tweet?url=${encodeURIComponent(shareUrl(h))}`;
  // 삼성 인터넷은 https 링크로 다른 앱이 열리는 것을 기본으로 막아 둡니다. intent 링크로 적으면 X 앱이 바로 열리고, 앱이 없으면 웹의 글쓰기 화면으로 갑니다
  a.href = SAMSUNG ? `intent://${key.slice(8)}#Intent;scheme=https;package=com.twitter.android;S.browser_fallback_url=${encodeURIComponent(key)};end` : key; a.target = SAMSUNG ? '' : '_blank';
  clearTimeout(taking); if (IPHONE) return; // iPhone은 저장할지 묻는 창이 X를 가리고, 저장해도 사진첩에 들어가지 않습니다
  const take = async () => {
    if ($('board').hidden || $('board').classList.contains('opening') || posting !== key) return; // 마지막 장면이 끝나면 다시 부릅니다
    const pic = await photo($('table'), h.songs.map((s, i) => shot(s, h.image[i])), `my-${cfg.year}-${h.seed.toString(36)}.jpg`).catch(() => null);
    if (!pic || posting !== key) return; if (taken) URL.revokeObjectURL(taken.src); taken = { key, src: URL.createObjectURL(pic), name: pic.name };
  };
  taking = setTimeout(take, 900);
  a.onclick = () => {
    if (taken?.key !== key || taken.saved) return;
    const save = el('a'); save.href = taken.src; save.download = taken.name; save.click(); taken.saved = true; toast(t.saved);
    $('board').animate?.([{ opacity: .25 }, { opacity: 1 }], 380);
  };
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!$('board').hidden) relay?.(); else if (!$('deck').hidden && !$('spread').hidden) respread?.(); }, 250); });

/* ---------- 시작 ---------- */
setLang(guess);
function start() { const s = readShared(); s ? board(s, false) : intro(); }
await Promise.race([Promise.all(flags), new Promise(r => setTimeout(r, 800))]); // 국기가 빈칸으로 보이는 순간이 없게 합니다
visit(start, { replace: true });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
