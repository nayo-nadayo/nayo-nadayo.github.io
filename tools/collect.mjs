// 임시: 홀로라이브 공식 사이트에서 2025년까지 나온 음원과 공식 MV 목록을 모읍니다. 사이트마다 한 번에 한 쪽씩, 사이를 두고 읽습니다. 다 모으면 지웁니다
const YEAR = 2026, B = 'https://hololive.hololivepro.com', UA = { 'user-agent': 'nayo-nadayo fan project (non-profit; github.com/nayo-nadayo)', 'accept-language': 'ja' };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(u) {
  for (let i = 0; i < 4; i++) {
    await wait(i ? 4000 * i : 550);
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.text(); if (r.status === 404) return ''; console.log(`@@WARN ${r.status} ${u}`); } catch (e) { console.log(`@@WARN ${e.name} ${u}`); }
  }
  return '';
}
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const HUB = /lnk\.to|lnkfi\.re|linkfire|orcd\.co|ffm\.to|linkco\.re|big-up/, seen = new Set(), queue = []; let listed = false, count = 0;

// 1. 공식 MV 목록
for (let p = 1; p <= 20; p++) {
  const h = await get(`${B}/videos/?v_cat=mv&paged=${p}`), a = [...h.matchAll(/youtube\.com\/watch\?v=([\w-]{11})"[\s\S]*?<h3>([\s\S]*?)<\/h3>/g)];
  for (const [, id, t] of a) console.log(`@@MV ${id}\t${dec(t)}`); if (!a.length) break;
}
// 2. 음원 목록과 상세, 3. 공식 듣기 링크는 따로 줄을 세워 함께 읽습니다
const list = (async () => {
  for (let p = 11; p <= 75; p++) {
    const html = await get(`${B}/music/?paged=${p}`), items = [...html.slice(html.indexOf('class="music_list')).matchAll(/<a href="(https:\/\/hololive\.hololivepro\.com\/music\/[^"]+)">[\s\S]*?<h3>([\s\S]*?)<\/h3>\s*(?:<p>([\s\S]*?)<\/p>)?/g)];
    if (!items.length) break; console.log(`@@PAGE ${p} ${items.length}`);
    for (const [, url, h3, who] of items) {
      if (seen.has(url)) continue; seen.add(url);
      const d = await get(url), a = d.slice(d.indexOf('<article'), d.indexOf('</article>')), m = a.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/), date = m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
      if (m && +m[1] >= YEAR) continue;
      const box = a.slice(a.indexOf('txt_box')), links = [...new Set([...box.matchAll(/href="(https?:\/\/[^"]+)"/g)].map(x => dec(x[1])))];
      const o = { id: url.split('/music/')[1].replace(/\/$/, ''), title: dec(h3), who: dec(who || ''), date, kind: [...(a.match(/<ul class="m_cat">([\s\S]*?)<\/ul>/)?.[1] || '').matchAll(/<li>([^<]*)/g)].map(x => x[1]), code: a.match(/品番：([\w-]+)/)?.[1] || '', links, text: dec(box).slice(0, 1500) };
      count++; queue.push(o);
    }
  }
  listed = true;
})();
const hubs = (async () => {
  while (!listed || queue.length) {
    const o = queue.shift(); if (!o) { await wait(300); continue; }
    const hub = o.links.find(l => HUB.test(l));
    if (hub) {
      const h = (await get(hub)).replace(/\\\//g, '/');
      o.spotify = [...new Set([...h.matchAll(/open\.spotify\.com\/(?:intl-\w+\/)?(album|track|playlist)\/([A-Za-z0-9]{22})/g)].map(x => `${x[1]}:${x[2]}`))];
      o.yt = [...new Set([...h.matchAll(/(?:list=(OLAK5uy_[\w-]+))|(?:youtube\.com\/watch\?v=([\w-]{11}))|(?:youtu\.be\/([\w-]{11}))/g)].map(x => x[1] || x[2] || x[3]))];
    }
    console.log(`@@ITEM ${JSON.stringify(o)}`);
  }
})();
await Promise.all([list, hubs]);
// 4. 음원마다 공식 사이트가 붙인 멤버 이름표
for (let p = 1; p <= 95; p++) {
  const x = await get(`${B}/music/feed/?paged=${p}`), items = x.split('<item>').slice(1); if (!items.length) break;
  for (const i of items) console.log(`@@TAG ${(i.match(/\/music\/([^/<]+)\//) || [])[1]}\t${[...i.matchAll(/<category>([\s\S]*?)<\/category>/g)].map(m => dec(m[1])).join(' | ')}`);
}
console.log(`@@DONE ${count}`);
