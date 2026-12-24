// 노래 찾기: 기수 → 멤버 → 곡. 기수 이름이 떠 있다가, 누르면 그 이름이 위로 올라가면서 멤버 사진이 흩어지고, 멤버를 누르면 곡 카드가 펼쳐집니다.
import { el, thumb, calm } from './util.js';
import { layout } from './board.js';

// 곡을 어디에 둘지: 기수 전원은 "다 함께", 여러 기수가 섞인 6명 이상은 "모두 함께", 나머지는 부른 멤버 각자
export function arrange(songs, members) {
  const place = new Map(), add = (k, s) => { if (!place.has(k)) place.set(k, []); place.get(k).push(s); };
  for (const s of songs) {
    if (s.group) add('g:' + s.group, s);
    else if (s.by?.length > 5) add('g:all', s);
    else s.by?.forEach(m => add('m:' + m, s));
  }
  place.forEach(a => a.sort((x, y) => y.date.localeCompare(x.date)));
  const gens = members.generations.map(g => ({ ...g, members: g.members.filter(m => place.has('m:' + m)), whole: place.has('g:' + g.id) })).filter(g => g.members.length || g.whole);
  return { place, gens, all: place.has('g:all') };
}

const EASE = 'cubic-bezier(.22,.8,.24,1)';
const move = (node, frames, o) => calm() || !node.animate ? null : node.animate(frames, { easing: EASE, fill: 'backwards', ...o });
const button = (cls, ...kids) => { const b = el('button', cls, ...kids); b.type = 'button'; return b; };
// a에서 b로 옮겨 갈 때의 처음 모습
const between = (a, b, k = 1) => `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${k})`;

// 지금 자리(path): [] 기수, [기수] 멤버, [기수, 묶음] 곡. 묶음은 m:멤버 또는 g:기수
export const parent = path => path[0] === 'all' ? [] : path.slice(0, -1);

// words: 화면에 쓸 이름과 그림, act: { down(path, 누른 것), up(), choose(곡) }, last: 다시 열었을 때 이어서 볼 자리
export function openFinder(root, { place, gens, all }, words, act, last) {
  let path = last.path || [], page = null;
  const genOf = id => gens.find(g => g.id === id), soft = s => s.replace(/・/g, '・\u200b');
  const nameOf = p => p[0] === 'all' ? words.all : !p[1] ? words.gen(genOf(p[0])) : p[1].startsWith('m:') ? words.member(p[1].slice(2)) : `${words.gen(genOf(p[0]))} ${words.together}`;
  const pic = (at, lazy) => el('div', 'pic', thumb(at, true, lazy));
  // 멤버 사진: 혼자 부른 가장 새 MV의 그림. 없으면 함께 부른 곡
  const cover = k => { const a = place.get(k); return words.picture(a.find(s => !s.audio && !(s.by?.length > 1)) || a.find(s => !s.audio) || a[0]); };

  const build = {
    0() {
      const row = (k, text, p) => { const b = button('word', text); b.dataset.k = k; b.onclick = () => act.down(p, b); return b; };
      const items = [...gens.map(g => row(g.id, words.gen(g), [g.id])), ...(all ? [row('all', words.all, ['all', 'g:all'])] : [])];
      return { items, body: el('div', 'words', ...items) };
    },
    1([id]) {
      const g = genOf(id), keys = [...g.members.map(m => 'm:' + m), ...(g.whole ? ['g:' + id] : [])];
      const items = keys.map(k => { const b = button('card mini face', pic(cover(k)), el('b', '', soft(k[0] === 'm' ? words.member(k.slice(2)) : words.together))); b.dataset.k = k; b.onclick = () => act.down([id, k], b); return b; });
      const body = el('div', 'people', ...items);
      return { items, body, settle() {
        const w = body.clientWidth, h = body.clientHeight - 14, s = w / 100, n = items.length, seed = [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
        let size = [0, 52, 46, 45, 42, 37, 34, 32, 30][n] || 28, tall = 0, at;
        for (let t = 0; t < 6; t++) { // 이름이 몇 줄인지는 카드 폭에 따라 달라지므로, 재고 놓기를 맞을 때까지 되풀이합니다
          items.forEach(b => { b.style.width = size * s + 'px'; });
          const now = Math.max(...items.map(b => b.offsetHeight)) / (size * s); if (at && now <= tall + .01) break;
          tall = now; at = layout(n, null, seed, h / s, { tall, max: size, fill: 1 }); size = at[0].w;
        }
        at.forEach((p, i) => {
          const b = items[i], cw = p.w * s; b.style.width = cw + 'px'; b.at = `translate(${p.x * s - cw / 2}px,${p.y * s - cw * tall / 2}px) rotate(${p.r.toFixed(1)}deg)`; b.style.transform = b.at;
        });
      } };
    },
    2([, k]) {
      const list = place.get(k) || [], me = k[0] === 'm' ? k.slice(2) : '', years = new Set(list.map(s => s.date.slice(0, 4))), rows = [], items = []; let year = '';
      for (const s of list) {
        if (years.size > 1 && list.length > 7 && s.date.slice(0, 4) !== year) rows.push(el('p', '', year = s.date.slice(0, 4)));
        const sub = words.others(s, me), b = button('song', el('div', 'card mini', pic(words.picture(s), items.length > 5)), el('b', '', s.title), sub && el('small', '', sub));
        b.style.setProperty('--r', [-1.6, 1.3, 1, -1.2, -.6, 1.7][items.length % 6] + 'deg');
        b.onclick = () => { items.forEach(x => x !== b && x.classList.add('dim')); move(b.firstChild, [{ transform: 'none' }, { transform: 'scale(1.06)' }], { duration: 170, fill: 'both' }); act.choose(s); };
        items.push(b); rows.push(b);
      }
      const body = el('div', 'songs', ...rows);
      return { items, body, settle() { if (last.top && last.key === k) body.scrollTop = last.top; last.key = k; body.onscroll = () => { last.top = body.scrollTop; }; } };
    },
  };

  function go(p, from) {
    const old = page, up = p.length < path.length, was = path[p.length], start = from?.isConnected && (from.querySelector('b') || from).getBoundingClientRect(), top = old?.head?.getBoundingClientRect();
    if (p[1] !== path[1]) last.top = 0;
    path = last.path = p; page = build[p.length](p); page.head = null;
    const box = el('div', 'page', page.body); page.el = box;
    if (p.length) { page.head = button('head', el('span', '', soft(nameOf(p)))); page.head.setAttribute('aria-label', `${nameOf(p)}, ${words.back}`); page.head.onclick = () => act.up(); box.prepend(page.head); }
    root.append(box); page.settle?.();
    if (old) { // 앞 화면은 흐려지며 사라집니다. 누른 이름은 위로 올라가는 이름이 이어받습니다
      old.el.classList.add('gone'); if (start && !up) from.style.visibility = 'hidden';
      const out = move(old.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'both' }); out ? out.onfinish = () => old.el.remove() : old.el.remove();
    }
    const { head, items } = page, target = up && items.find(b => b.dataset.k === was);
    if (head) { const r = head.firstChild.getBoundingClientRect(); move(head.firstChild, start && !up ? [{ transform: between(start, r, start.height < 26 ? .9 : 1) }, { transform: 'none' }] : [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 460 }); }
    // 멤버 사진과 곡 카드는 누른 자리에서 퍼져 나오고, 기수 이름은 차례로 떠오릅니다
    items.slice(0, 24).forEach((b, i) => {
      const at = b.at || 'none', wait = (old ? 90 : 0) + i * (p.length ? 42 : 24);
      if (b === target && top) { const r = b.getBoundingClientRect(); return move(b, [{ transform: between(top, r, .9), opacity: .6 }, { transform: at, opacity: 1 }], { duration: 420 }); }
      if (!start || up || !p.length) return move(b, [{ opacity: 0, transform: b.at ? `${at} translateY(14px)` : 'translateY(12px)' }, { opacity: 1, transform: at }], { duration: 480, delay: wait });
      const r = b.getBoundingClientRect(), a = p.length > 1 && from.classList.contains('face') ? from.getBoundingClientRect() : start;
      move(b, [{ opacity: 0, transform: `${between(a, r, .4)} rotate(${i % 2 ? 9 : -9}deg)` }, { opacity: 1, offset: .35 }, { opacity: 1, transform: at }], { duration: 620, delay: wait });
    });
  }
  root.replaceChildren(); go(path);
  return { go, get path() { return path; } };
}
