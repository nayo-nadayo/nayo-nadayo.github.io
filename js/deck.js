// 카드 한 장을 옆으로 밀어 넘기고, 아래 틈으로 밀어 넣는 동작
import { $, animate } from './util.js';
const card = $('card'), stage = $('stage'), grab = $('grab'), view = card.parentElement;
let on = {}, busy = false, from = null, axis = '', dx = 0, dy = 0, moved = false;
const T = (x, y, r = 0) => `translate(${x}px,${y}px) rotate(${r}deg)`;

export function setHandlers(h) { on = h; busy = false; from = null; card.style.transform = 'none'; }
export const idle = () => !busy && !from;

export async function keep() {
  if (busy || on.canKeep?.() === false) { if (!busy) on.empty?.(); return; }
  busy = true; const h = on, y = dy, depth = view.offsetHeight, ms = h.keepMs ?? 700;
  h.beforeKeep?.();
  await animate(card, [{ transform: T(0, y) }, { transform: T(0, depth) }], ms * (1 - y / depth / 1.4));
  await new Promise(r => setTimeout(r, 160));
  dx = dy = 0; busy = false;
  if (on === h) { card.style.transform = 'none'; h.keep(); }
}
export async function turn(d) {
  if (busy || !on.turn) return back();
  busy = true; const w = view.offsetWidth;
  on.lift?.(); on.drag?.(-d);
  await animate(card, [{ transform: T(dx, 0, dx * .02) }, { transform: T(d * w, 0, d * 7) }], 180, 'ease-in');
  if (on.turn(-d) === false) { dx = dy = 0; busy = false; card.style.transform = 'none'; return; } // 카드를 넘기는 대신 다른 화면으로 갔습니다
  await animate(card, [{ transform: T(-d * w, 0, -d * 7) }, { transform: 'none' }], 220, 'ease-out');
  dx = dy = 0; busy = false; on.settle?.();
}
// 카드가 들어옵니다. rise면 옆이 아니라 아래 틈에서 올라옵니다
export async function enter(rise) {
  busy = true;
  await animate(card, [{ transform: rise ? T(0, view.offsetHeight) : T(view.offsetWidth, 0, 6) }, { transform: 'none' }], rise ? 620 : 300, rise ? 'cubic-bezier(.22,.8,.24,1)' : 'ease-out');
  busy = false; on.settle?.();
}
// 펼쳐 둔 카드 중 하나가 그 자리(가운데 x, y, 폭 w, 기울기 turn)에서 커지면서 날아옵니다
export async function land({ x, y, w, turn: r }) {
  busy = true; const box = $('deck'), b = card.getBoundingClientRect(); box.classList.add('landing');
  await animate(card, [{ transform: `translate(${x - b.left - b.width / 2}px,${y - b.top - b.height / 2}px) scale(${w / b.width}) rotate(${r}deg)` }, { transform: 'none' }], 460, 'cubic-bezier(.22,.8,.24,1)');
  box.classList.remove('landing'); busy = false; on.settle?.();
}
async function back() {
  const a = T(dx, dy, dx * .02); dx = dy = 0; on.drag?.(0);
  await animate(card, [{ transform: a }, { transform: 'none' }], 180); on.settle?.();
}

stage.addEventListener('pointerdown', e => {
  if (busy || e.target.closest('#find') || e.button > 0) return;
  from = { x: e.clientX, y: e.clientY, id: e.pointerId, card: !!e.target.closest('#card') }; axis = ''; dx = dy = 0; moved = false;
});
addEventListener('pointermove', e => {
  if (!from || e.pointerId !== from.id) return;
  const X = e.clientX - from.x, Y = e.clientY - from.y;
  if (!axis) {
    if (Math.hypot(X, Y) < 8) return;
    axis = Math.abs(X) > Math.abs(Y) ? 'x' : 'y'; moved = true;
    stage.setPointerCapture?.(e.pointerId); on.lift?.();
  }
  if (axis === 'x') { dx = on.turn ? X : X * .2; on.drag?.(-dx / view.offsetWidth); } else dy = Math.max(0, Math.min(view.offsetHeight * .85, on.canKeep?.() === false ? Y * .2 : Y));
  card.style.transform = T(dx, dy, dx * .02);
});
function up(ok) {
  if (!from) return; const tapCard = from.card && !axis; from = null;
  if (axis === 'y' && ok && dy > 50) keep();
  else if (axis === 'x' && ok && on.turn && Math.abs(dx) > 55) turn(Math.sign(dx));
  else if (axis) back();
  else if (tapCard && ok) on.tapCard?.();
}
addEventListener('pointerup', e => { if (from?.id === e.pointerId) up(true); });
addEventListener('pointercancel', e => { if (from?.id === e.pointerId) up(false); });
grab.addEventListener('click', () => { if (moved) { moved = false; return; } dx = dy = 0; keep(); });
addEventListener('keydown', e => {
  if ($('deck').hidden || $('stage').hidden || !$('spread').hidden || busy || e.target.matches?.('input')) return; // 음량 막대의 방향키는 그대로 둡니다
  dx = dy = 0;
  if (e.key === 'ArrowLeft') turn(1); else if (e.key === 'ArrowRight') turn(-1); else if (e.key === 'ArrowDown') { e.preventDefault(); keep(); } else if (e.key === 'ArrowUp') { e.preventDefault(); on.tapCard?.(); }
});
