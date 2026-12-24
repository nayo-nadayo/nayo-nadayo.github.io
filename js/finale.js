// 마지막 장면: 달마다 고른 카드가 한 장씩 크게 나왔다가 제자리로 흩어지고, 올해의 한 곡이 앞으로 나오면 노래가 시작됩니다.
// 스포티파이 약관이 노래에 장면 넘김을 맞추는 것을 막으므로, 카드는 노래가 나오기 전에만 움직입니다. 화면을 누르면 다음으로 넘어갑니다
import { el, calm } from './util.js';
const FOOT = 76, SOUND = 152, HEAD = 64, BACK = 850; // 아래 버튼 자리, 플레이어 높이, 위 글씨 자리, 마지막에 제자리로 돌아가는 시간

// table: 카드가 이미 제자리에 놓인 자리, big: 올해의 한 곡(없으면 null), slot: 플레이어 자리
// name(i): i번째 카드를 고른 달, say(글): 달 이름 적기, swish(초): 카드 소리, sing(): 노래 틀기, done(ms): 다 끝남. 올해의 한 곡이 제자리로 돌아가는 데 ms가 걸립니다
// settle()을 부르면 카드를 모두 제자리에 놓고, stop()을 부르면 하던 것을 그만둡니다
export function finale({ table, big, slot, name, say, swish, sing, done }) {
  const root = table.parentElement, W = table.clientWidth, H = table.clientHeight, cards = [...table.children], star = cards[big] || null;
  const home = new Map(cards.map(c => [c, `${c.style.transform} scale(1)`])), veil = el('i', 'veil'), runs = new Set(), timers = new Set(), still = calm() || !table.animate;
  let act = 0, since = 0; // act: 1 달마다 한 장씩, 2 올해의 한 곡, 3 끝
  const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); fn(); }, still ? 0 : ms); timers.add(id); };
  const clear = () => { timers.forEach(clearTimeout); timers.clear(); };
  const move = (c, frames, o) => { if (still) return; const a = c.animate(frames, { fill: 'backwards', ...o }), end = () => runs.delete(a); runs.add(a); a.finished.then(end, end); };
  // 화면 가운데에 크게 띄운 모습. y: 카드 가운데의 높이
  const pose = (c, width, y, turn, zoom = 1) => `translate(${(W - c.offsetWidth) / 2}px,${y - c.offsetHeight / 2}px) rotate(${turn}deg) scale(${(width / c.offsetWidth * zoom).toFixed(4)})`;
  const wide = W - 24, tall = star ? star.offsetHeight * wide / star.offsetWidth : 0, top = HEAD + Math.max(0, (H - HEAD - 24 - tall - 20 - SOUND) / 2);
  slot.style.top = top + tall + 20 + 'px'; if (star) star.style.opacity = 0;

  function months() {
    act = 1; since = performance.now();
    const list = still ? [] : cards.filter((c, i) => c !== star || name(i)), n = list.length, mid = (H - FOOT) / 2; let at = 0;
    list.forEach((c, i) => {
      const hold = n < 2 ? 900 : 270 + 380 * (1 - i / (n - 1)) ** 1.3, ms = hold + 560, turn = i % 2 ? 2 : -2, near = (y, r, zoom) => pose(c, W * .86, y, r, zoom); // 갈수록 빨라집니다
      const to = c === star ? near(H + W * .5, turn * 5) : home.get(c); // 올해의 한 곡을 달마다 고를 때도 골랐으면, 아래로 빠졌다가 마지막에 다시 나옵니다
      c.style.zIndex = 10 + i;
      move(c, [{ opacity: 0, transform: near(mid, turn * 2, 1.12), easing: 'cubic-bezier(.2,.7,.3,1)' }, { opacity: 1, transform: near(mid, turn), offset: 170 / ms }, { opacity: 1, transform: near(mid, turn), offset: hold / ms, easing: 'cubic-bezier(.6,0,.15,1)' }, { opacity: 1, transform: to }], { duration: ms, delay: at });
      later(at, () => say(name(cards.indexOf(c)))); later(at + hold, () => swish(.34));
      at += hold;
    });
    later(n ? at + 700 : 0, front);
  }
  function front() {
    act = 2; since = performance.now(); say('');
    if (!star) return settle();
    const to = pose(star, wide, top + tall / 2, -1.5);
    table.append(veil); veil.getBoundingClientRect(); root.classList.add('front');
    star.style.opacity = ''; star.style.zIndex = 40; star.style.transform = to; swish(.8);
    move(star, [{ transform: pose(star, wide, H + tall, 10) }, { transform: to }], { duration: 1100, easing: 'cubic-bezier(.16,1,.3,1)' });
    later(950, sing);
  }
  function settle() {
    if (act > 2) return; act = 3; clear(); root.removeEventListener('click', tap, true);
    root.classList.remove('front');
    if (star) {
      const from = star.style.transform, to = home.get(star); star.style.transform = to;
      move(star, [{ transform: from }, { transform: to }], { duration: BACK, easing: 'cubic-bezier(.5,0,.15,1)' });
      later(BACK + 50, () => { veil.remove(); star.style.zIndex = 2; });
    }
    done(BACK);
  }
  const tap = e => {
    if (slot.contains(e.target)) return; e.stopPropagation(); e.preventDefault();
    if (performance.now() - since < 400) return; // 잇달아 눌러 노래까지 건너뛰지 않게 합니다
    if (act === 1) { clear(); runs.forEach(a => a.finish()); front(); } else if (act === 2) settle();
  };
  root.addEventListener('click', tap, true);
  // 앞에서 이미 본 그림이라 대개 바로 나오지만, 늦으면 조금만 기다립니다
  Promise.race([Promise.all(cards.map(c => c.querySelector('img').ready)), new Promise(r => setTimeout(r, 1500))]).then(() => { if (!act) months(); });
  return { settle, stop() { act = 9; clear(); runs.forEach(a => a.cancel()); veil.remove(); root.classList.remove('front'); root.removeEventListener('click', tap, true); } };
}
