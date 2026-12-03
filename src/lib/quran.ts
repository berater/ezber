// Kur'an verisi: index (her ayetin sayfa/cüz/kelime sayısı) ve cüz bazlı sayfa dosyaları.
export interface Surah {
  n: number;
  tr: string;
  ar: string;
  ayat: number;
  page: number;
  place: string;
  bis: boolean;
}

/** [sure, ayet, sayfa, cüz, kelime sayısı] */
export type VerseRow = [number, number, number, number, number];

export interface Index {
  surahs: Surah[];
  juzStart: number[];
  verses: VerseRow[];
}

/** [arapça, türkçe, okunuş] */
export type Word = [string, string, string];

export interface Verse {
  k: string;
  ar: string;
  m: string;
  w: Word[];
  sj?: 1;
}

export const TOTAL_PAGES = 604;

export interface QuranMeta extends Index {
  totalWords: number;
  /** sayfa -> o sayfadaki ayet satırları */
  pageVerses: VerseRow[][];
  /** sayfa -> kelime sayısı */
  pageWords: number[];
  /** "s:a" -> kelime sayısı */
  verseWords: Map<string, number>;
  /** cüz (1..30) -> sayfa listesi */
  juzPages: number[][];
}

let metaPromise: Promise<QuranMeta> | null = null;

export function loadIndex(): Promise<QuranMeta> {
  metaPromise ??= fetch('data/index.json')
    .then((r) => {
      if (!r.ok) throw new Error('index ' + r.status);
      return r.json() as Promise<Index>;
    })
    .then((idx) => {
      const pageVerses: VerseRow[][] = Array.from({ length: TOTAL_PAGES + 1 }, () => []);
      const pageWords = new Array<number>(TOTAL_PAGES + 1).fill(0);
      const verseWords = new Map<string, number>();
      let totalWords = 0;
      for (const v of idx.verses) {
        pageVerses[v[2]].push(v);
        pageWords[v[2]] += v[4];
        verseWords.set(`${v[0]}:${v[1]}`, v[4]);
        totalWords += v[4];
      }
      const juzPages: number[][] = Array.from({ length: 31 }, () => []);
      for (let p = 1; p <= TOTAL_PAGES; p++) juzPages[juzOfPage(p)].push(p);
      return { ...idx, totalWords, pageVerses, pageWords, verseWords, juzPages };
    });
  metaPromise.catch(() => (metaPromise = null));
  return metaPromise;
}

const juzCache = new Map<number, Promise<Record<string, Verse[]>>>();

export function loadPage(page: number): Promise<Verse[]> {
  const juz = juzOfPage(page);
  let p = juzCache.get(juz);
  if (!p) {
    p = fetch(`data/juz/${String(juz).padStart(2, '0')}.json`).then((r) => {
      if (!r.ok) throw new Error('juz ' + r.status);
      return r.json();
    });
    p.catch(() => juzCache.delete(juz));
    juzCache.set(juz, p);
  }
  return p.then((d) => d[String(page)] ?? []);
}

/** Hayrat / Türkiye mushafı: her cüz 20 sayfa (1. cüz 1–21, 30. cüz 582–604). */
export function juzOfPage(p: number): number {
  return p <= 21 ? 1 : Math.min(30, Math.floor((p - 2) / 20) + 1);
}

export function surahsOnPage(meta: QuranMeta, page: number): Surah[] {
  const ids = [...new Set(meta.pageVerses[page].map((v) => v[0]))];
  return ids.map((id) => meta.surahs[id - 1]);
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const arabicNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[+d]);

/** Allah lafzı (الله، لله، بالله، والله، تالله، اللهم ...) — harekeler çıkarılarak kontrol edilir. */
const LAFZ = /^[ءأ]?[وف]?[بت]?ا?لله(?:م)?$/;
export function isLafz(word: string): boolean {
  const bare = word
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\s]/g, '')
    .replace(/\u0671/g, 'ا');
  return LAFZ.test(bare);
}
