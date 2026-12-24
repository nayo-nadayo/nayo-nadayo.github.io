// 고른 카드를 겹치지 않게 흩뿌립니다. 카드가 적을수록 크게 놓고, 같은 seed면 항상 같은 배치입니다.
import { el, rng, calm } from './util.js';
const BIG = 1.5, FILL = .46, TALL = .64; // 올해의 한 곡은 1.5배, 카드가 덮는 넓이, 카드의 세로/가로
const GAPS = [11, 8, 5.5, 3.5, 2.4]; // 처음에는 넓게 벌려 고르게 퍼뜨린 다음, 남는 틈까지 좁힙니다

// 화면 폭을 100으로 보고 자리를 정합니다. H: 높이, tall: 카드의 세로/가로, max: 가장 큰 폭, fill: 덮는 넓이
export function layout(count, big, seed, H, { tall = TALL, max = 46, fill = FILL } = {}) {
  const rand = rng(seed), scale = i => i === big ? BIG : 1, turn = i => (rand() * 2 - 1) * (scale(i) > 1 ? 3 : 5);
  const weight = Array.from({ length: count }, (_, i) => scale(i) ** 2).reduce((a, b) => a + b, 0);
  let size = Math.min(max, Math.sqrt(fill * 100 * H / (weight * tall)));
  for (;; size *= .975) {
    // 기울인 카드의 귀퉁이까지 넉넉히 봅니다
    const at = Array.from({ length: count }, (_, i) => ({ x: 0, y: 0, w: size * scale(i), h: size * scale(i) * tall, r: turn(i) }));
    at.forEach(c => { const t = Math.abs(c.r) * Math.PI / 180; c.a = (c.w + c.h * t) / 2; c.b = (c.h + c.w * t) / 2; });
    const free = (c, x, y) => { c.x = c.a + 2.5 + x * (95 - 2 * c.a); c.y = c.b + y * (H - 2 * c.b); }, order = [...at.keys()].sort((i, j) => scale(j) - scale(i));
    order.forEach((i, k) => { // 이미 놓은 카드에서 가장 먼 자리부터 고릅니다
      if (!k) return count < 3 ? free(at[i], .4 + rand() * .2, .4 + rand() * .2) : free(at[i], .2 + rand() * .6, .25 + rand() * .5);
      let best = -1, spot; for (let t = 0; t < 10; t++) {
        const x = rand(), y = rand(); free(at[i], x, y);
        const d = Math.min(...order.slice(0, k).map(j => Math.hypot(at[i].x - at[j].x, (at[i].y - at[j].y) * 1.4))); if (d > best) { best = d; spot = [x, y]; }
      }
      free(at[i], ...spot);
    });
    if (!GAPS.every((gap, g) => spread(at, gap, H, g === GAPS.length - 1 ? 260 : 24) || g < GAPS.length - 1)) continue;
    // 가장자리에 줄지어 선 카드가 없도록 빈 쪽으로 조금씩 흐트러뜨립니다
    for (const c of at) for (let t = 0; t < 10; t++) {
      const x = c.x + (rand() * 2 - 1) * 6, y = c.y + (rand() * 2 - 1) * 6;
      if (x < c.a + 2.5 || x > 97.5 - c.a || y < c.b || y > H - c.b || at.some(q => q !== c && Math.abs(q.x - x) < q.a + c.a + 1.6 && Math.abs(q.y - y) < q.b + c.b + 1.6)) continue;
      c.x = x; c.y = y; break;
    }
    return at;
  }
}
// 겹친 카드끼리 조금씩 밀어냅니다. 다 떨어지면 true
function spread(at, gap, H, rounds) {
  for (let t = 0; t < rounds; t++) {
    let hit = false;
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const p = at[i], q = at[j], dx = q.x - p.x, dy = q.y - p.y, ox = p.a + q.a + gap - Math.abs(dx), oy = p.b + q.b + gap - Math.abs(dy);
      if (ox <= .01 || oy <= .01) continue; hit = true;
      const heavy = q.w / (p.w + q.w); // 큰 카드는 덜 밀립니다
      if (ox < oy) { const m = ox * .6 * (dx < 0 ? -1 : 1); p.x -= m * heavy; q.x += m * (1 - heavy); } else { const m = oy * .6 * (dy < 0 ? -1 : 1); p.y -= m * heavy; q.y += m * (1 - heavy); }
    }
    for (const c of at) { c.x = Math.min(97.5 - c.a, Math.max(2.5 + c.a, c.x)); c.y = Math.min(H - c.b, Math.max(c.b, c.y)); }
    if (!hit) return true;
  }
  return false;
}

// pic(i, 작은 그림이면 true): 카드에 넣을 그림
export function scatter(table, count, big, seed, pic, open, label, still) {
  const w = table.clientWidth, top = parseFloat(getComputedStyle(table.parentElement).paddingTop), h = table.clientHeight - 76 - top, s = w / 100;
  const H = Math.round(h / w * 10) * 10, at = layout(count, count < 2 ? 0 : big, seed, H), oy = top + (h - H * s) / 2; // 주소창이 접히는 정도로는 자리가 바뀌지 않게 높이를 끊어서 봅니다
  table.replaceChildren(...at.map((p, i) => {
    const cw = p.w * s, c = el('button', 'card mini', el('div', 'pic', pic(i, cw * (devicePixelRatio || 1) < 340))), to = `translate(${p.x * s - cw / 2}px,${oy + p.y * s - cw * TALL / 2}px) rotate(${p.r.toFixed(1)}deg)`;
    c.type = 'button'; c.setAttribute('aria-label', label(i)); c.style.width = cw + 'px'; c.style.zIndex = i === big ? 2 : 1; c.style.transform = to;
    c.onclick = e => { e.stopPropagation(); open(i); };
    if (!still && !calm() && c.animate) c.animate([{ transform: `translate(${w / 2 - cw / 2}px,${table.clientHeight + 80}px)` }, { transform: to }], { duration: 540, delay: i * 45, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'backwards' });
    return c;
  }));
}
// 지금 놓여 있는 카드들: 가운데 자리(x, y), 크기, 기울기(r), 기울인 채로 위아래로 차지하는 높이의 반(reach)
export const places = table => [...table.querySelectorAll('.mini')].map(card => {
  const m = new DOMMatrix(card.style.transform), w = card.offsetWidth, h = card.offsetHeight, r = Math.atan2(m.b, m.a);
  return { card, w, h, r, x: m.e + w / 2, y: m.f + h / 2, reach: (Math.abs(Math.sin(r)) * w + Math.cos(r) * h) / 2 };
});
// 가장 위 카드의 위 끝과 가장 아래 카드의 아래 끝
export const span = all => [Math.min(...all.map(p => p.y - p.reach)), Math.max(...all.map(p => p.y + p.reach))];
export function playOrder(n, big, seed) {
  const rand = rng(seed ^ 0x5bd1e995), a = [...Array(n).keys()].filter(i => i !== big);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return big == null ? a : [...a, big];
}
