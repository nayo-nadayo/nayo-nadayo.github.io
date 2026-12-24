// 마지막 화면에 놓인 카드를 그대로 이미지 한 장에 그립니다. 보는 사람의 휴대폰 안에서 만들고 어디에도 올리지 않습니다.
// 카드의 자리, 기울기, 테두리는 화면에서 읽어 오므로, 모양을 바꿀 때는 css/style.css만 고치면 됩니다
import { el, files } from './util.js';
import { places, span } from './board.js';
const WIDTH = 1440, EDGE = 16; // 이미지의 폭(px), 맨 위와 맨 아래 카드 바깥의 여백(화면에서의 px)

// 이미지에 그려 넣을 그림은 다른 사이트에서 써도 된다는 표시(CORS)와 함께 받아야 하는데, YouTube는 이 표시를 붙여 줍니다
async function load(at) {
  for (const url of files(at)) {
    const get = cache => fetch(url, { cache }), r = await get('default').catch(() => get('reload')); // 표시 없이 저장해 둔 것이 나오면 새로 받습니다
    if (r.ok) return createImageBitmap(await r.blob());
  }
  return null; // 지워진 영상은 빈 카드로 둡니다
}
// table: 카드가 놓인 자리, shots: 카드마다 그림의 주소. 돌려주는 top, bottom은 이미지에 담긴 범위(table 안에서의 px)
export async function photo(table, shots, name) {
  const S = WIDTH / table.clientWidth, root = document.documentElement, dark = root.classList.contains('darkened'), px = parseFloat;
  root.classList.remove('darkened'); // 브라우저가 화면을 어둡게 바꿔 놓았어도 원래 색으로 그립니다
  const back = getComputedStyle(root).backgroundColor, empty = getComputedStyle(root).getPropertyValue('--empty'), all = places(table), cards = all.map((p, i) => {
    const a = getComputedStyle(p.card), b = getComputedStyle(p.card.querySelector('.pic')), line = px(a.borderTopWidth);
    return { ...p, at: shots[i], z: +a.zIndex || 0, line, ink: a.borderTopColor, paper: a.backgroundColor, round: px(a.borderTopLeftRadius), left: line + px(a.paddingLeft), top: line + px(a.paddingTop), pw: px(b.width), ph: px(b.height) };
  });
  root.classList.toggle('darkened', dark);
  const [y0, y1] = span(all), top = y0 - EDGE, bottom = y1 + EDGE;
  await Promise.all(cards.map(async c => { c.pic = await load(c.at); }));
  const canvas = el('canvas'), g = canvas.getContext('2d'); canvas.width = WIDTH; canvas.height = Math.round((bottom - top) * S);
  g.fillStyle = back; g.fillRect(0, 0, canvas.width, canvas.height);
  g.scale(S, S); g.translate(0, -top); g.imageSmoothingQuality = 'high';
  for (const c of cards.sort((a, b) => a.z - b.z)) {
    g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.translate(-c.w / 2, -c.h / 2);
    const frame = [c.line / 2, c.line / 2, c.w - c.line, c.h - c.line];
    g.beginPath(); g.roundRect ? g.roundRect(...frame, c.round - c.line / 2) : g.rect(...frame);
    g.fillStyle = c.paper; g.fill(); g.strokeStyle = c.ink; g.lineWidth = c.line; g.stroke();
    if (c.pic) { // 자르지 않고 자리 안에 다 들어가게
      const k = Math.min(c.pw / c.pic.width, c.ph / c.pic.height), w = c.pic.width * k, h = c.pic.height * k;
      g.drawImage(c.pic, c.left + (c.pw - w) / 2, c.top + (c.ph - h) / 2, w, h); c.pic.close();
    } else { g.fillStyle = empty; g.fillRect(c.left, c.top, c.pw, c.ph); }
    g.restore();
  }
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', .92));
  return { file: new File([blob], name, { type: 'image/jpeg' }), top, bottom };
}
