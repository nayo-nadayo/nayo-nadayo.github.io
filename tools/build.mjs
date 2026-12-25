// 배포할 폴더(_site)를 만듭니다. 곡과 그림마다 링크 미리보기용 페이지(s/v영상ID/)가 생깁니다.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const out = process.argv[2] ?? '_site';
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
for (const f of ['index.html', 'about.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'data', 'icons']) await cp(f, `${out}/${f}`, { recursive: true });
await writeFile(`${out}/.nojekyll`, '');
// 고친 내용이 바로 보이도록 파일 주소에 내용 기반 버전을 붙입니다 (GitHub Pages는 파일을 10분간 캐시합니다)
const js = await readdir('js'), code = await Promise.all([...js.map(f => `js/${f}`), 'css/style.css', 'index.html'].map(f => readFile(f, 'utf8')));
const v = createHash('sha256').update(code.join()).digest('hex').slice(0, 8);
for (const f of js) await writeFile(`${out}/js/${f}`, (await readFile(`js/${f}`, 'utf8')).replace(/(from '\.\/[\w-]+\.js)'/g, `$1?v=${v}'`));
// 링크 미리보기 그림은 전체 주소로 적어야 보여서, 저장소 이름으로 사이트 주소를 만들어 붙입니다
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'nayo-nadayo/nayo-nadayo.github.io').split('/'), site = `https://${owner}.github.io/${repo === `${owner}.github.io` ? '' : `${repo}/`}`;
await writeFile(`${out}/index.html`, (await readFile('index.html', 'utf8')).replace('css/style.css"', `css/style.css?v=${v}"`).replace('js/app.js"', `js/app.js?v=${v}"`).replace('content="icons/preview.png"', `content="${site}icons/preview.png"`));
const read = async f => JSON.parse(await readFile(`data/${f}.json`)), { year, first } = await read('config'), now = await read('songs'), past = await read('past'), songs = [...now, ...past];
const members = await read('members');
// 데이터 검사: 잘못된 항목이 있으면 배포하지 않습니다
const bad = [];
const ids = new Set(); for (const s of songs) {
  if (!/^[\w-]{11}$/.test(s.id)) bad.push(`${s.title}: 영상 ID가 올바르지 않습니다`);
  if (ids.has(s.id)) bad.push(`${s.title}: 같은 영상이 두 번 있습니다`); ids.add(s.id);
  if (s.was && (!/^[\w-]{11}$/.test(s.was) || songs.some(o => o.id === s.was))) bad.push(`${s.title}: was가 올바르지 않습니다`);
  if (!s.title || !/^\d{4}-\d{2}(-\d{2})?$/.test(s.date)) bad.push(`${s.id}: title 또는 date가 올바르지 않습니다`);
  if (s.group ? s.group !== 'all' && !members.generations.some(g => g.id === s.group) : !s.by?.length || s.by.some(m => !members.members[m])) bad.push(`${s.title}: by 또는 group이 멤버 목록에 없습니다`);
  if (s.spotify && !/^(album:)?[A-Za-z0-9]{22}$/.test(s.spotify)) bad.push(`${s.title}: spotify 주소가 올바르지 않습니다`);
}
for (const s of first) if (!/^[\w-]{11}$/.test(s.id) || s.spotify && !/^[A-Za-z0-9]{22}$/.test(s.spotify)) bad.push(`튜토리얼 카드 ${s.title}: id 또는 spotify가 올바르지 않습니다`);
for (const s of past) if (s.date >= String(year)) bad.push(`${s.title}: past.json에는 ${year}년보다 먼저 나온 곡만 적습니다`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
// 링크 미리보기용 페이지. s/v영상ID/ 는 썸네일, s/v영상ID/2/ 는 눌러서 고른 두 번째 장면이 미리보기에 나옵니다
const page = (img, up) => `<!doctype html><html><head><meta charset="utf-8"><title>How was your ${year}?</title>
<meta property="og:type" content="website"><meta property="og:title" content="How was your ${year}?"><meta property="og:description" content="Unofficial, non-profit fan site">
<meta property="og:image" content="https://i.ytimg.com/vi/${img}.jpg"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="How was your ${year}?"><meta name="twitter:image" content="https://i.ytimg.com/vi/${img}.jpg">
<meta name="robots" content="noindex"><script>location.replace('${up}'+location.hash)</script></head><body><a href="${up}">How was your ${year}?</a></body></html>\n`;
for (const s of songs) {
  const scenes = Array.isArray(s.scenes) ? s.scenes : s.audio && !s.scenes ? [] : [1, 2, 3].map(n => `${s.scenes || s.id}/${n}`), dir = `${out}/s/v${s.id}`;
  await mkdir(dir, { recursive: true }); await writeFile(`${dir}/index.html`, page(`${s.id}/hqdefault`, '../../'));
  if (s.was) { await mkdir(`${out}/s/v${s.was}`); await writeFile(`${out}/s/v${s.was}/index.html`, page(`${s.id}/hqdefault`, '../../')); } // 예전 ID로 공유한 링크
  for (const [i, at] of scenes.entries()) { await mkdir(`${dir}/${i + 1}`); await writeFile(`${dir}/${i + 1}/index.html`, page(at.replace('/', '/maxres'), '../../../')); }
}
console.log(`올해 ${now.length}곡, 지난 곡 ${past.length}곡, ${out} 준비 완료`);
