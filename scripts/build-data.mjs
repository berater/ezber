// Kur'an veri paketini Quran.com API v4'ten bir kez indirip public/data altına yazar.
// Kullanım: node scripts/build-data.mjs
// - Arapça metin: Uthmani (Hafs)
// - Meal: Elmalılı Hamdi Yazır (Quran.com translation id 52)
// - Kelime kelime Türkçe karşılık: Quran.com word-by-word (tr)
// - Sayfa düzeni: 604 sayfa; Hayrat Mushafı ile sayfa sınırları ve numaraları aynı
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const API = 'https://api.quran.com/api/v4';
const MEAL_ID = 52;
const OUT = path.resolve('public/data');
const CACHE = path.resolve(process.env.CACHE_DIR || '.data-cache');

async function getJson(url, cacheName) {
  const file = path.join(CACHE, cacheName);
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      await writeFile(file, JSON.stringify(json));
      return json;
    } catch (e) {
      if (attempt >= 5) throw new Error(`${url}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

const clean = (s) =>
  (s || '')
    .replace(/<sup[^>]*>.*?<\/sup>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

async function main() {
  await mkdir(CACHE, { recursive: true });
  await mkdir(path.join(OUT, 'juz'), { recursive: true });

  const { chapters } = await getJson(`${API}/chapters?language=tr`, 'chapters.json');

  const pages = [];
  const queue = Array.from({ length: 604 }, (_, i) => i + 1);
  async function worker() {
    while (queue.length) {
      const p = queue.shift();
      const url =
        `${API}/verses/by_page/${p}?per_page=50&words=true&translations=${MEAL_ID}` +
        `&fields=text_uthmani,chapter_id&word_fields=text_uthmani&language=tr`;
      const json = await getJson(url, `page-${p}.json`);
      if (json.pagination && json.pagination.total_pages > 1) throw new Error(`page ${p} paginated`);
      pages[p] = json.verses;
      if (p % 50 === 0) console.log(`sayfa ${p}`);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));

  // Hayrat / Türkiye mushafı düzeni: her cüz tam 20 sayfa (1. cüz 1–21, 30. cüz 582–604).
  // Medine baskısında bazı cüzler sayfa ortasında başlar; burada sayfa bazlı cüz kullanılır.
  const juzOfPage = (p) => (p <= 21 ? 1 : Math.min(30, Math.floor((p - 2) / 20) + 1));

  // index: [sure, ayet, sayfa, cüz, kelime sayısı] her ayet için
  const verses = [];
  const juzFiles = {};
  for (let p = 1; p <= 604; p++) {
    for (const v of pages[p]) {
      const words = v.words.filter((w) => w.char_type_name === 'word');
      const [s, a] = v.verse_key.split(':').map(Number);
      verses.push([s, a, p, juzOfPage(p), words.length]);
      const juz = juzOfPage(p);
      (juzFiles[juz] ??= {});
      (juzFiles[juz][p] ??= []).push({
        k: v.verse_key,
        ar: v.text_uthmani.trim(),
        m: clean(v.translations?.[0]?.text),
        w: words.map((w) => [w.text_uthmani, clean(w.translation?.text), clean(w.transliteration?.text)]),
        ...(v.sajdah_number ? { sj: 1 } : {}),
      });
    }
  }
  if (verses.length !== 6236) throw new Error(`ayet sayısı ${verses.length}`);

  const surahs = chapters.map((c) => ({
    n: c.id,
    tr: c.translated_name.name,
    ar: c.name_arabic,
    ayat: c.verses_count,
    page: c.pages[0],
    place: c.revelation_place === 'makkah' ? 'Mekke' : 'Medine',
    bis: c.bismillah_pre,
  }));

  const juzStart = [];
  for (const [, , p, j] of verses) if (!juzStart[j - 1]) juzStart[j - 1] = p;

  await writeFile(path.join(OUT, 'index.json'), JSON.stringify({ surahs, juzStart, verses }));
  for (const [juz, pagesObj] of Object.entries(juzFiles)) {
    await writeFile(path.join(OUT, 'juz', `${String(juz).padStart(2, '0')}.json`), JSON.stringify(pagesObj));
  }
  const totalWords = verses.reduce((n, v) => n + v[4], 0);
  console.log(`tamam: ${verses.length} ayet, ${totalWords} kelime, ${Object.keys(juzFiles).length} cüz dosyası`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
