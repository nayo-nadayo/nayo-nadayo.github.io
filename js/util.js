export const $ = id => document.getElementById(id);
export const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k != null)); return n; };
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// 카드 그림. "영상ID"면 썸네일, "영상ID/2"면 YouTube가 뽑아 둔 두 번째 장면입니다. 원본 그대로 쓰고, 큰 그림이 없는 영상은 작은 것으로 바꿉니다.
export function thumb(at, small, lazy) {
  const [id, n] = at.split('/'), url = f => `https://i.ytimg.com/vi/${id}/${f}.jpg`, low = url(n ? 'mq' + n : 'mqdefault');
  const img = el('img'); img.alt = ''; img.draggable = false; if (lazy) img.loading = 'lazy';
  const load = src => { img.src = src; return img.decode().then(() => img.naturalWidth > 120, () => false); }; // 없는 그림은 120px짜리 회색 그림이 옵니다
  img.ready = small ? load(low) : load(url(n ? 'maxres' + n : 'hq720')).then(ok => ok || load(low));
  return img;
}
export function animate(node, frames, ms, easing = 'cubic-bezier(.35,0,.3,1)') {
  node.style.transform = frames.at(-1).transform;
  if (calm() || !node.animate) return Promise.resolve();
  return node.animate(frames, { duration: ms, easing }).finished.catch(() => {});
}
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
