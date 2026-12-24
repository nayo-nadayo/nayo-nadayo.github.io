// 한 달 곡을 다 본 뒤: 그 달의 카드를 책상에 펼치듯 한 화면에 모두 놓습니다. 나온 순서대로 왼쪽 위부터 놓고 조금씩 어긋나게 해서, 어디쯤 있던 곡인지 찾기 쉽습니다
import { el, thumb, rng, calm } from './util.js';
const GAP = 10, SIDE = 8, FOOT = 10; // 카드 사이의 틈, 카드 안쪽 좌우와 위아래 여백(테두리까지)

// 몇 칸(c)으로 놓을지 정합니다. 카드가 가장 커지는 칸 수를 찾되, 크기가 비슷하면 칸을 늘려서 고르게 퍼뜨립니다. w: 카드 폭, h: 높이, r: 줄 수
export function grid(n, W, H) {
  const ways = [1, 2, 3, 4, 5, 6, 7].map(c => { const r = Math.ceil(n / c); return { c, r, w: Math.min(W / c - GAP, (H / r - GAP - FOOT) * 16 / 9 + SIDE, W * .44) }; });
  const most = Math.max(...ways.map(k => k.w)), best = ways.reverse().find(k => k.w > most * .92);
  return { ...best, h: (best.w - SIDE) * 9 / 16 + FOOT };
}
// cards: [{ pic: 그림의 주소, name }], from: 카드들이 펼쳐지기 시작하는 자리(화면에서의 사각형), choose(순서, 카드): 눌렀을 때
export function spread(box, cards, { from, note, choose }) {
  const line = el('p', '', note); box.replaceChildren(line);
  const W = box.clientWidth, H = box.clientHeight - line.offsetHeight, n = cards.length, { c, r, w, h } = grid(n, W, H), rand = rng(n * 977 + 5);
  const cw = W / c, ch = Math.min(H / r, h + 30), top = (H - ch * r) / 2, home = box.getBoundingClientRect(), all = cards.map((d, i) => {
    const row = Math.floor(i / c), left = (c - (row < r - 1 ? c : n - c * row)) / 2, slack = (free, most) => (rand() * 2 - 1) * Math.min(most, Math.max(0, free / 2 - 3)); // 마지막 줄은 가운데로
    const x = (left + i % c + .5) * cw + slack(cw - w, 5), y = top + (row + .5) * ch + slack(ch - h, 7), turn = (rand() * 2 - 1) * 3.4, to = `translate(${(x - w / 2).toFixed(1)}px,${(y - h / 2).toFixed(1)}px) rotate(${turn.toFixed(1)}deg)`;
    const card = el('button', 'card mini', el('div', 'pic', thumb(d.pic, true))); card.type = 'button'; card.setAttribute('aria-label', d.name);
    card.style.width = w + 'px'; card.style.transform = to; card.onclick = () => { if (box.querySelector('.dim')) return; all.forEach(k => k !== card && k.classList.add('dim')); choose(i, { x: home.left + x, y: home.top + y, w, turn }); };
    if (from && !calm() && card.animate) {
      const dx = from.left + from.width / 2 - home.left - w / 2, dy = from.top + from.height / 2 - home.top - h / 2;
      card.animate([{ opacity: 0, transform: `translate(${dx}px,${dy}px) rotate(${(turn * 5).toFixed(1)}deg) scale(1.5)` }, { opacity: 1, offset: .3 }, { opacity: 1, transform: to }], { duration: 520, delay: i * Math.min(26, 420 / n), easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
    }
    return card;
  });
  box.append(...all);
}
