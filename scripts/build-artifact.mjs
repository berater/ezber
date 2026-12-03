// dist/ çıktısını claude.ai Artifact sayfası olarak paketler: CSS ve JS sayfanın içine gömülür,
// Kur'an verisi (data/) yanında ayrı dosyalar olarak yayınlanır.
// Kullanım: npm run build && node scripts/build-artifact.mjs <çıktı-klasörü>
import { cp, mkdir, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const out = path.resolve(process.argv[2] || 'artifact');
const dist = path.resolve('dist');
const html = await readFile(path.join(dist, 'index.html'), 'utf8');
const css = (await Promise.all([...html.matchAll(/href="\.\/(assets\/[^"]+\.css)"/g)].map((m) => readFile(path.join(dist, m[1]), 'utf8')))).join('\n');
const jsFiles = [...html.matchAll(/src="\.\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
let js = (await Promise.all(jsFiles.map((f) => readFile(path.join(dist, f), 'utf8')))).join('\n');
if (/<\/script/i.test(js)) js = js.replace(/<\/script/gi, '<\\/script');

const page = `<title>Ezber</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Outfit:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style>
<div id="root"></div>
<script type="module">${js}</script>
`;
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await writeFile(path.join(out, 'index.html'), page);
await cp(path.join(dist, 'data'), path.join(out, 'data'), { recursive: true });
const juz = await readdir(path.join(out, 'data', 'juz'));
console.log(`${out}/index.html (${(page.length / 1024).toFixed(0)} KB) + data/index.json + ${juz.length} cüz dosyası`);
