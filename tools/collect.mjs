// 임시: 예전 곡을 모으기 전에 공식 사이트의 페이지 구조를 확인합니다. 다 모으면 지웁니다
const UA = { 'user-agent': 'nayo-nadayo fan project (non-profit; github.com/nayo-nadayo)', 'accept-language': 'ja' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const get = async u => { const r = await fetch(u, { headers: UA }); const t = await r.text(); await wait(600); return { s: r.status, u: r.url, t }; };
const B = 'https://hololive.hololivepro.com';
const pages = t => Math.max(0, ...[...t.matchAll(/paged=(\d+)|\/page\/(\d+)/g)].map(m => +(m[1] || m[2])));
const main = t => (t.match(/<main[\s\S]*?<\/main>/) || [t])[0].replace(/\s+/g, ' ');
for (const u of ['/robots.txt', '/music/', '/music/?paged=13', '/videos/?v_cat=mv', '/videos/?v_cat=mv&paged=2']) {
  const r = await get(B + u); console.log('@@', u, r.s, r.t.length, '쪽수', pages(r.t));
  console.log(u === '/robots.txt' ? r.t.slice(0, 600) : main(r.t).slice(0, 3500));
}
const l = await get(B + '/music/?paged=30'); const ids = [...new Set([...l.t.matchAll(/\/music\/([\w-]+)\//g)].map(m => m[1]))]; console.log('@@ 30쪽', l.s, ids.length, ids.slice(0, 20).join(' '));
if (ids[0]) { const d = await get(`${B}/music/${ids[0]}/`); console.log('@@ 상세', d.s, main(d.t).slice(0, 3500)); }
const v = await get(B + '/videos/?v_cat=mv'); const vid = (v.t.match(/\/videos\/(\d+)\//) || [])[1]; if (vid) { const d = await get(`${B}/videos/${vid}/`); console.log('@@ 영상 상세', d.s, main(d.t).slice(0, 3000)); }
