import type { QuranMeta } from './quran';
import type { State, Status, Zikir } from './store';
import { todayKey } from './store';

export interface Progress {
  /** ezberlenen kelime oranı (0..1); "tekrar gerekiyor" da ezberlenmiş sayılır */
  ratio: number;
  memorizedWords: number;
  memorizedVerses: number;
  learningVerses: number;
  reviewVerses: number;
  fullPages: number;
  fullJuz: number;
  /** sayfa -> ezber oranı */
  pageRatio: number[];
  /** sayfa -> en az bir ayet "çalışıyorum" */
  pageLearning: boolean[];
  /** sayfa -> en az bir ayet "tekrar gerekiyor" */
  pageReview: boolean[];
  reviewPages: number[];
  juzRatio: number[];
  surahRatio: number[];
}

export function computeProgress(meta: QuranMeta, hifz: Record<string, Status>): Progress {
  const n = meta.pageVerses.length;
  const pageRatio = new Array<number>(n).fill(0);
  const pageLearning = new Array<boolean>(n).fill(false);
  const pageReview = new Array<boolean>(n).fill(false);
  const surahWords = new Array<number>(115).fill(0);
  const surahDone = new Array<number>(115).fill(0);
  let memorizedWords = 0;
  let memorizedVerses = 0;
  let learningVerses = 0;
  let reviewVerses = 0;

  for (let p = 1; p < n; p++) {
    let done = 0;
    for (const v of meta.pageVerses[p]) {
      const st = hifz[`${v[0]}:${v[1]}`];
      surahWords[v[0]] += v[4];
      if (st === 2 || st === 3) {
        done += v[4];
        memorizedVerses++;
        surahDone[v[0]] += v[4];
        if (st === 3) {
          reviewVerses++;
          pageReview[p] = true;
        }
      } else if (st === 1) {
        learningVerses++;
        pageLearning[p] = true;
      }
    }
    memorizedWords += done;
    pageRatio[p] = meta.pageWords[p] ? done / meta.pageWords[p] : 0;
  }

  const juzRatio = new Array<number>(31).fill(0);
  let fullJuz = 0;
  for (let j = 1; j <= 30; j++) {
    let w = 0;
    let d = 0;
    for (const p of meta.juzPages[j]) {
      w += meta.pageWords[p];
      d += pageRatio[p] * meta.pageWords[p];
    }
    juzRatio[j] = w ? d / w : 0;
    if (juzRatio[j] > 0.9999) fullJuz++;
  }

  const reviewPages: number[] = [];
  let fullPages = 0;
  for (let p = 1; p < n; p++) {
    if (pageRatio[p] > 0.9999) fullPages++;
    if (pageReview[p]) reviewPages.push(p);
  }

  return {
    ratio: memorizedWords / meta.totalWords,
    memorizedWords,
    memorizedVerses,
    learningVerses,
    reviewVerses,
    fullPages,
    fullJuz,
    pageRatio,
    pageLearning,
    pageReview,
    reviewPages,
    juzRatio,
    surahRatio: surahWords.map((w, i) => (w ? surahDone[i] / w : 0)),
  };
}

export const pct = (r: number, digits = 1) =>
  '%' + (r * 100).toLocaleString('tr-TR', { minimumFractionDigits: r > 0 && r < 0.1 ? digits : 0, maximumFractionDigits: digits });

// ---------- zikir ----------
export const VAKIT_LABEL: Record<Zikir['vakit'], string> = {
  sabah: 'Sabah',
  aksam: 'Akşam',
  namaz: 'Namaz sonrası',
  gun: 'Gün içinde',
};

export function dayCompletion(s: State, day: string): number | null {
  const active = s.zikirs.filter((z) => !z.archived && z.created <= day);
  if (!active.length) return null;
  const log = s.zlog[day] ?? {};
  let sum = 0;
  for (const z of active) {
    const [c, t] = log[z.id] ?? [0, z.target];
    sum += Math.min(1, c / Math.max(1, t || z.target));
  }
  return sum / active.length;
}

export function streak(s: State): number {
  const d = new Date();
  let n = 0;
  // bugün henüz tamamlanmadıysa seriyi dünden say
  if ((dayCompletion(s, todayKey(d)) ?? 0) < 1) d.setDate(d.getDate() - 1);
  for (;;) {
    const c = dayCompletion(s, todayKey(d));
    if (c === null || c < 1) break;
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
