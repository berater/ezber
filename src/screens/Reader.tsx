import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Eye, EyeOff, Search } from 'lucide-react';
import { arabicNum, isLafz, juzOfPage, loadPage, surahsOnPage, type QuranMeta, type Verse, type Word } from '../lib/quran';
import { setVerseStatus, toggleWord, updateSettings, useStore, type Settings, type Status } from '../lib/store';
import { Segmented, Sheet, StatusButtons, STATUS_META } from '../components/ui';
import { go } from '../App';

const FONT = { s: 24, m: 29, l: 35 } as const;
/** Hayrat sayfa görüntüleri yalnızca dış görsellere izin veren adreslerde (claude.ai dışında) gösterilir. */
const HAYRAT_AVAILABLE = typeof window !== 'undefined' && !window.claude;
const hayratImg = (page: number) => `https://kuran.hayrat.com.tr/Sayfalar/${page - 1}.jpg`;

const normalizeTr = (s: string) =>
  s
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ıi]/g, 'i')
    .replace(/[^a-z0-9ğüşöç ]/g, '');

export default function Reader({ meta, page }: { meta: QuranMeta; page: number }) {
  const settings = useStore((s) => s.settings);
  const hifz = useStore((s) => s.hifz);
  const savedWords = useStore((s) => s.words);
  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [hide, setHide] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<Verse | null>(null);
  const [word, setWord] = useState<{ v: Verse; i: number } | null>(null);
  const [jump, setJump] = useState(false);
  const [hayratBroken, setHayratBroken] = useState(false);

  const mode: Settings['mode'] = settings.mode === 'hayrat' && (!HAYRAT_AVAILABLE || hayratBroken) ? 'mushaf' : settings.mode;

  useEffect(() => {
    let live = true;
    setVerses(null);
    setFailed(false);
    setRevealed(new Set());
    loadPage(page).then(
      (v) => live && setVerses(v),
      () => live && setFailed(true),
    );
    if (settings.lastPage !== page) updateSettings({ lastPage: page });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const next = useCallback(() => page < 604 && go(`sayfa-${page + 1}`), [page]);
  const prev = useCallback(() => page > 1 && go(`sayfa-${page - 1}`), [page]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || document.querySelector('[role="dialog"]')) return;
      if (e.key === 'ArrowLeft') next();
      if (e.key === 'ArrowRight') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  // Mushaf gibi: sağa kaydırınca sonraki sayfa, sola kaydırınca önceki
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) (dx > 0 ? next : prev)();
  };

  const surahs = surahsOnPage(meta, page);
  const juz = juzOfPage(page);
  const keys = meta.pageVerses[page].map((v) => `${v[0]}:${v[1]}`);
  const pageStatuses = keys.map((k) => hifz[k] ?? 0);
  const allSame = pageStatuses.every((s) => s === pageStatuses[0]) ? pageStatuses[0] : -1;

  const onVerseTap = (v: Verse) => {
    if (hide && !revealed.has(v.k)) {
      setRevealed((r) => new Set(r).add(v.k));
      return;
    }
    setSel(v);
  };

  const fontSize = FONT[settings.fontSize];

  return (
    <main onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="pb-4">
      <div className="gutter sticky top-0 z-20 border-b border-line bg-bg/92 pb-3 pt-[calc(12px+env(safe-area-inset-top,0px))] backdrop-blur md:top-16 md:pt-4">
        <div className="flex items-start justify-between gap-3">
          <button onClick={() => setJump(true)} className="min-w-0 text-left" aria-label="Sayfa, sure veya cüze git">
            <p className="flex items-center gap-2 font-display text-[26px] font-semibold leading-tight tracking-tight">
              Sayfa {page}
              <Search size={18} className="text-muted" />
            </p>
            <p className="truncate text-sm text-muted">
              {surahs.map((s) => s.tr).join(' · ')} · {juz}. cüz
            </p>
          </button>
          <button
            onClick={() => setHide((h) => !h)}
            aria-pressed={hide}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition ${hide ? 'bg-ink text-bg' : 'bg-surface-2 text-muted'}`}
          >
            {hide ? <EyeOff size={17} /> : <Eye size={17} />}
            {hide ? 'Gizli' : 'Gizle'}
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="no-scrollbar overflow-x-auto">
            <Segmented
              value={mode}
              onChange={(v) => updateSettings({ mode: v })}
              options={[
                { v: 'mushaf', label: 'Mushaf' },
                { v: 'meal', label: 'Meal' },
                { v: 'kelime', label: 'Kelime' },
                ...(HAYRAT_AVAILABLE && !hayratBroken ? [{ v: 'hayrat' as const, label: 'Hayrat' }] : []),
              ]}
            />
          </div>
        </div>
        <div className="mt-3 flex h-1.5 gap-[2px]" aria-hidden>
          {pageStatuses.map((s, i) => (
            <span key={i} className="flex-1 rounded-full" style={{ background: s ? STATUS_META[s].color : 'var(--cell)' }} />
          ))}
        </div>
      </div>

      <div className="gutter mx-auto max-w-3xl pt-4">
        {failed ? (
          <p className="py-16 text-center text-muted">Sayfa yüklenemedi. Bağlantını kontrol et.</p>
        ) : !verses ? (
          <div className="h-[60svh] animate-pulse rounded-3xl bg-surface-2" />
        ) : mode === 'mushaf' ? (
          <MushafView verses={verses} meta={meta} hifz={hifz} fontSize={fontSize} lafzRed={settings.lafzRed} hide={hide} revealed={revealed} onTap={onVerseTap} />
        ) : mode === 'meal' ? (
          <MealView verses={verses} meta={meta} hifz={hifz} fontSize={fontSize} lafzRed={settings.lafzRed} hide={hide} revealed={revealed} onTap={onVerseTap} />
        ) : mode === 'kelime' ? (
          <WordView verses={verses} hifz={hifz} lafzRed={settings.lafzRed} onVerse={setSel} onWord={(v, i) => setWord({ v, i })} />
        ) : (
          <HayratView page={page} verses={verses} hifz={hifz} onBroken={() => setHayratBroken(true)} onTap={setSel} />
        )}

        {verses && (
          <section className="card mt-5 p-4">
            <p className="mb-3 text-sm font-medium text-muted">Bu sayfanın tamamı ({keys.length} ayet)</p>
            <StatusButtons value={allSame === -1 ? 0 : (allSame as 0 | 1 | 2 | 3)} onChange={(s) => setVerseStatus(keys, s)} />
          </section>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            onClick={next}
            disabled={page >= 604}
            className="flex items-center justify-start gap-2 rounded-2xl bg-brand px-4 py-3.5 font-semibold text-brand-ink transition active:scale-[0.98] disabled:opacity-40"
          >
            <ArrowLeft size={18} /> Sonraki
          </button>
          <button
            onClick={prev}
            disabled={page <= 1}
            className="flex items-center justify-end gap-2 rounded-2xl border border-line bg-surface px-4 py-3.5 font-semibold transition active:scale-[0.98] disabled:opacity-40"
          >
            Önceki <ArrowRight size={18} />
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-muted">Mushaf gibi: sağa kaydır, sonraki sayfa</p>
      </div>

      <VerseSheet verse={sel} meta={meta} page={page} hifz={hifz} lafzRed={settings.lafzRed} onClose={() => setSel(null)} />
      <WordSheet sel={word} meta={meta} saved={savedWords.map((w) => w.id)} onClose={() => setWord(null)} />
      <JumpSheet open={jump} meta={meta} onClose={() => setJump(false)} />
    </main>
  );
}

// ---------------- Görünümler ----------------

type ViewProps = {
  verses: Verse[];
  meta: QuranMeta;
  hifz: Record<string, Status>;
  fontSize: number;
  lafzRed: boolean;
  hide: boolean;
  revealed: Set<string>;
  onTap: (v: Verse) => void;
};

function ArabicWords({ words, lafzRed }: { words: Word[]; lafzRed: boolean }) {
  return (
    <>
      {words.map((w, i) => (
        <span key={i} className={lafzRed && isLafz(w[0]) ? 'lafz' : undefined}>
          {w[0]}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  );
}

function SurahBanner({ meta, n }: { meta: QuranMeta; n: number }) {
  const s = meta.surahs[n - 1];
  return (
    <div className="my-3 first:mt-0">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-paper-line bg-surface px-4 py-2.5" dir="ltr">
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold leading-tight">{s.tr} Sûresi</p>
          <p className="text-xs text-muted">
            {s.n}. sure · {s.ayat} ayet · {s.place}
          </p>
        </div>
        <p className="font-quran text-2xl leading-none" dir="rtl">
          {s.ar}
        </p>
      </div>
      {s.bis && <p className="quran mt-2 text-center text-[1.05em]">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>}
    </div>
  );
}

const verseNo = (k: string) => +k.split(':')[1];
const surahNo = (k: string) => +k.split(':')[0];

function MushafView({ verses, meta, hifz, fontSize, lafzRed, hide, revealed, onTap }: ViewProps) {
  // Ayetleri, sure başlarında bölünen bloklar halinde akıt
  const blocks: { surah: number | null; verses: Verse[] }[] = [];
  for (const v of verses) {
    if (verseNo(v.k) === 1) blocks.push({ surah: surahNo(v.k), verses: [v] });
    else if (blocks.length) blocks[blocks.length - 1].verses.push(v);
    else blocks.push({ surah: null, verses: [v] });
  }
  return (
    <article className="rounded-[22px] border border-paper-line bg-paper px-4 py-5 shadow-[var(--shadow)] sm:px-7 sm:py-7" style={{ fontSize }}>
      {blocks.map((b, bi) => (
        <div key={bi}>
          {b.surah && <SurahBanner meta={meta} n={b.surah} />}
          <p className="quran text-justify [text-align-last:center]">
            {b.verses.map((v) => (
              <span key={v.k}>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={() => onTap(v)}
                  onKeyDown={(e) => e.key === 'Enter' && onTap(v)}
                  className={`verse cursor-pointer ${hide && !revealed.has(v.k) ? 'hidden-text' : ''}`}
                >
                  <ArabicWords words={v.w} lafzRed={lafzRed} />
                </span>
                <span className="ayah-num" data-s={hifz[v.k] ?? 0}>
                  {arabicNum(verseNo(v.k))}
                </span>{' '}
              </span>
            ))}
          </p>
        </div>
      ))}
    </article>
  );
}

function StatusChip({ s }: { s?: Status }) {
  if (!s) return null;
  const m = STATUS_META[s];
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: m.soft, color: m.color }}>
      {m.short}
    </span>
  );
}

function MealView({ verses, meta, hifz, fontSize, lafzRed, hide, revealed, onTap }: ViewProps) {
  return (
    <div className="flex flex-col gap-3">
      {verses.map((v) => (
        <div key={v.k}>
          {verseNo(v.k) === 1 && <SurahBanner meta={meta} n={surahNo(v.k)} />}
          <button onClick={() => onTap(v)} className="card block w-full p-4 text-left transition hover:border-brand/50">
            <div className="mb-2 flex items-center gap-2">
              <span className="tnum grid h-7 min-w-7 place-items-center rounded-full border-2 border-rosette px-1 text-xs font-semibold">{verseNo(v.k)}</span>
              <StatusChip s={hifz[v.k]} />
              {v.sj && <span className="text-xs font-semibold text-lafz">Secde ayeti</span>}
            </div>
            <p className={`quran verse text-right ${hide && !revealed.has(v.k) ? 'hidden-text' : ''}`} style={{ fontSize: fontSize * 0.88 }}>
              <ArabicWords words={v.w} lafzRed={lafzRed} />
            </p>
            <p className="mt-2 text-[16px] leading-relaxed">{v.m}</p>
          </button>
        </div>
      ))}
      <p className="text-xs text-muted">Meal: Elmalılı Hamdi Yazır</p>
    </div>
  );
}

function WordView({ verses, hifz, lafzRed, onVerse, onWord }: { verses: Verse[]; hifz: Record<string, Status>; lafzRed: boolean; onVerse: (v: Verse) => void; onWord: (v: Verse, i: number) => void }) {
  return (
    <div className="flex flex-col gap-3">
      {verses.map((v) => (
        <div key={v.k} className="card p-4">
          <button onClick={() => onVerse(v)} className="mb-2 flex items-center gap-2">
            <span className="tnum rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold">{v.k}</span>
            <StatusChip s={hifz[v.k]} />
          </button>
          <div className="flex flex-wrap gap-1.5" dir="rtl">
            {v.w.map((w, i) => (
              <button key={i} onClick={() => onWord(v, i)} className="rounded-xl border border-line bg-surface px-2.5 pb-1.5 pt-0.5 text-center transition hover:border-brand active:scale-95">
                <span className={`block font-quran text-[25px] leading-[1.8] ${lafzRed && isLafz(w[0]) ? 'lafz' : ''}`}>{w[0]}</span>
                <span className="mt-1 block max-w-[9rem] text-[12.5px] leading-tight text-muted" dir="ltr">
                  {w[1]}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-muted">{v.m}</p>
        </div>
      ))}
    </div>
  );
}

function HayratView({ page, verses, hifz, onBroken, onTap }: { page: number; verses: Verse[]; hifz: Record<string, Status>; onBroken: () => void; onTap: (v: Verse) => void }) {
  return (
    <div>
      <div className="overflow-hidden rounded-[22px] border border-paper-line bg-paper shadow-[var(--shadow)]">
        <img src={hayratImg(page)} alt={`Hayrat Mushafı sayfa ${page}`} className="block w-full" onError={onBroken} referrerPolicy="no-referrer" />
      </div>
      <p className="mt-2 text-xs text-muted">Sayfa görüntüsü: Hayrât Neşriyat (kuran.hayrat.com.tr)</p>
      <p className="mb-2 mt-4 text-sm font-medium text-muted">Ayetler</p>
      <div className="flex flex-wrap gap-2">
        {verses.map((v) => {
          const s = hifz[v.k];
          return (
            <button
              key={v.k}
              onClick={() => onTap(v)}
              className="tnum min-w-11 rounded-full border px-3 py-2 text-sm font-semibold"
              style={{ borderColor: s ? STATUS_META[s].color : 'var(--line)', background: s ? STATUS_META[s].soft : 'var(--surface)', color: s ? STATUS_META[s].color : 'var(--ink)' }}
            >
              {v.k}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- Alt sayfalar ----------------

function VerseSheet({ verse, meta, page, hifz, lafzRed, onClose }: { verse: Verse | null; meta: QuranMeta; page: number; hifz: Record<string, Status>; lafzRed: boolean; onClose: () => void }) {
  if (!verse) return null;
  const s = meta.surahs[surahNo(verse.k) - 1];
  const keys = meta.pageVerses[page].map((v) => `${v[0]}:${v[1]}`);
  const idx = keys.indexOf(verse.k);
  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <span>
          {s.tr} {verseNo(verse.k)}
          <span className="ml-2 text-sm font-normal text-muted">Sayfa {page}</span>
        </span>
      }
    >
      <p className="quran rounded-2xl bg-paper px-4 py-3 text-[26px]">
        <ArabicWords words={verse.w} lafzRed={lafzRed} />
      </p>
      <p className="mt-3 text-[16px] leading-relaxed">{verse.m}</p>
      <p className="mt-1 text-xs text-muted">Elmalılı Hamdi Yazır meali</p>
      <div className="mt-5">
        <StatusButtons value={hifz[verse.k] ?? 0} onChange={(st) => setVerseStatus([verse.k], st)} />
      </div>
      {idx > 0 && (
        <button onClick={() => (setVerseStatus(keys.slice(0, idx + 1), 2), onClose())} className="mt-3 w-full rounded-2xl bg-surface-2 py-3 text-sm font-semibold">
          Sayfa başından bu ayete kadar ezberledim
        </button>
      )}
    </Sheet>
  );
}

function WordSheet({ sel, meta, saved, onClose }: { sel: { v: Verse; i: number } | null; meta: QuranMeta; saved: string[]; onClose: () => void }) {
  if (!sel) return null;
  const w = sel.v.w[sel.i];
  const id = `${sel.v.k}:${sel.i + 1}`;
  const isSaved = saved.includes(id);
  const s = meta.surahs[surahNo(sel.v.k) - 1];
  return (
    <Sheet open onClose={onClose} title={`${s.tr} ${verseNo(sel.v.k)} · ${sel.i + 1}. kelime`}>
      <div className="rounded-2xl bg-paper py-5 text-center">
        <p className="font-quran text-[54px] leading-[1.6]" dir="rtl">
          {w[0]}
        </p>
        <p className="mt-1 text-sm italic text-muted">{w[2]}</p>
      </div>
      <p className="mt-4 text-sm text-muted">Türkçe anlamı</p>
      <p className="font-display text-2xl font-semibold">{w[1] || '—'}</p>
      <button
        onClick={() => toggleWord({ id, ar: w[0], tr: w[1], tl: w[2] })}
        className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 font-semibold transition ${isSaved ? 'bg-brand-soft text-brand' : 'bg-brand text-brand-ink'}`}
      >
        {isSaved ? <BookmarkCheck size={19} /> : <Bookmark size={19} />}
        {isSaved ? 'Kelime defterinde' : 'Kelime defterine ekle'}
      </button>
    </Sheet>
  );
}

function JumpSheet({ open, meta, onClose }: { open: boolean; meta: QuranMeta; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [pageInput, setPageInput] = useState('');
  const filtered = useMemo(() => {
    const n = normalizeTr(q.trim());
    if (!n) return meta.surahs;
    return meta.surahs.filter((s) => normalizeTr(s.tr).includes(n) || String(s.n) === n);
  }, [q, meta]);
  const open_ = (p: number) => {
    go(`sayfa-${p}`);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Git" wide>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const p = parseInt(pageInput, 10);
          if (p >= 1 && p <= 604) open_(p);
        }}
      >
        <input
          id="jump-page"
          inputMode="numeric"
          placeholder="Sayfa numarası (1–604)"
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value.replace(/\D/g, '').slice(0, 3))}
          className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[16px]"
        />
        <button className="shrink-0 rounded-2xl bg-brand px-5 font-semibold text-brand-ink">Aç</button>
      </form>

      <p className="mb-2 mt-5 text-sm font-medium text-muted">Cüz</p>
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
        {meta.juzStart.map((p, i) => (
          <button key={i} onClick={() => open_(p)} className="tnum rounded-xl bg-surface-2 py-2 text-sm font-semibold hover:bg-brand-soft hover:text-brand">
            {i + 1}
          </button>
        ))}
      </div>

      <p className="mb-2 mt-5 text-sm font-medium text-muted">Sure</p>
      <input
        id="jump-surah"
        placeholder="Sure ara: Yâsîn, Mülk…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="mb-2 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[16px]"
      />
      <ul className="max-h-[40svh] overflow-y-auto">
        {filtered.map((s) => (
          <li key={s.n}>
            <button onClick={() => open_(s.page)} className="grid w-full grid-cols-[2.2rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2">
              <span className="tnum text-sm text-muted">{s.n}</span>
              <span className="truncate font-medium">{s.tr}</span>
              <span className="tnum text-sm text-muted">s. {s.page}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
