import { useMemo, useState } from 'react';
import { ArrowRight, Cloud, CloudOff, Flame, Settings as Gear, Smartphone } from 'lucide-react';
import type { QuranMeta } from '../lib/quran';
import { juzOfPage, surahsOnPage } from '../lib/quran';
import { computeProgress, dayCompletion, pct, streak } from '../lib/progress';
import { todayKey, useStore, useSyncMode } from '../lib/store';
import { Ring } from '../components/ui';
import SettingsSheet from './Settings';
import SyncLogin from '../components/SyncLogin';

const fmt = (n: number) => n.toLocaleString('tr-TR');

function cellColor(r: number, learning: boolean, review: boolean) {
  if (review) return 'color-mix(in oklab, var(--review) 78%, var(--cell))';
  if (r > 0) return `color-mix(in oklab, var(--brand) ${Math.round(30 + 70 * r)}%, var(--cell))`;
  if (learning) return 'color-mix(in oklab, var(--learn) 45%, var(--cell))';
  return 'var(--cell)';
}

export default function Home({ meta }: { meta: QuranMeta }) {
  const hifz = useStore((s) => s.hifz);
  const lastPage = useStore((s) => s.settings.lastPage);
  const st = useStore((s) => s);
  const sync = useSyncMode();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [allSurahs, setAllSurahs] = useState(false);
  const prog = useMemo(() => computeProgress(meta, hifz), [meta, hifz]);

  const activeZikirs = st.zikirs.filter((z) => !z.archived);
  const today = todayKey();
  const todayLog = st.zlog[today] ?? {};
  const doneZikirs = activeZikirs.filter((z) => (todayLog[z.id]?.[0] ?? 0) >= z.target).length;
  const zStreak = useMemo(() => streak(st), [st]);
  const todayRatio = dayCompletion(st, today) ?? 0;

  const lastSurah = surahsOnPage(meta, lastPage)[0];
  const startedSurahs = meta.surahs.filter((s) => prog.surahRatio[s.n] > 0).sort((a, b) => prog.surahRatio[b.n] - prog.surahRatio[a.n]);
  const dateLabel = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });

  return (
    <main className="gutter pt-5 md:pt-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] font-semibold leading-none tracking-tight md:hidden">Ezber</h1>
          <p className="mt-1 text-sm capitalize text-muted md:mt-0 md:text-base">{dateLabel}</p>
        </div>
        <div className="flex items-center gap-1">
          <span
            className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted"
            title={sync === 'cloud' ? 'Hesabına kaydediliyor' : sync === 'local' ? 'Bu cihazda saklanıyor' : ''}
          >
            {sync === 'cloud' ? <Cloud size={14} /> : sync === 'cloud-offline' ? <CloudOff size={14} /> : <Smartphone size={14} />}
            {sync === 'cloud' ? 'Kaydediliyor' : sync === 'cloud-offline' ? 'Çevrimdışı' : sync === 'loading' ? 'Bağlanıyor' : sync === 'needs-login' ? 'Giriş yok' : 'Bu cihazda'}
          </span>
          <button onClick={() => setSettingsOpen(true)} aria-label="Ayarlar" className="rounded-full p-2.5 text-muted hover:bg-surface-2 hover:text-ink">
            <Gear size={22} />
          </button>
        </div>
      </div>

      {sync === 'needs-login' && (
        <div className="mb-4 md:mb-6">
          <SyncLogin />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-6">
        <div className="flex flex-col gap-4 md:gap-6">
          <section className="card p-5 md:p-6">
            <p className="text-sm font-medium text-muted">Kur'an'ın ezberlendi</p>
            <p className="tnum mt-1 font-display text-[64px] font-semibold leading-none tracking-tight text-brand md:text-[76px]">{pct(prog.ratio)}</p>
            <div className="mt-5 flex h-3 gap-[3px]" aria-label="Cüz bazında ilerleme">
              {prog.juzRatio.slice(1).map((r, i) => (
                <div key={i} className="relative flex-1 overflow-hidden rounded-[3px] bg-cell" title={`${i + 1}. cüz: ${pct(r)}`}>
                  <div className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${r * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-xs text-muted">
              <span>1. cüz</span>
              <span>30. cüz</span>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-line pt-5">
              <Stat label="Ayet" value={fmt(prog.memorizedVerses)} of="6.236" />
              <Stat label="Kelime" value={fmt(prog.memorizedWords)} of={fmt(meta.totalWords)} />
              <Stat label="Tam sayfa" value={fmt(prog.fullPages)} of="604" />
              <Stat label="Tam cüz" value={fmt(prog.fullJuz)} of="30" />
            </dl>
            {(prog.learningVerses > 0 || prog.reviewVerses > 0) && (
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                {prog.learningVerses > 0 && (
                  <span className="rounded-full bg-learn-soft px-3 py-1 font-medium text-learn">{fmt(prog.learningVerses)} ayet çalışılıyor</span>
                )}
                {prog.reviewVerses > 0 && (
                  <span className="rounded-full bg-review-soft px-3 py-1 font-medium text-review">{fmt(prog.reviewVerses)} ayet tekrar bekliyor</span>
                )}
              </div>
            )}
          </section>

          <a href={`#sayfa-${lastPage}`} className="card group flex items-center gap-4 p-4 transition hover:border-brand md:p-5">
            <div className="grid h-14 w-12 shrink-0 place-items-center rounded-lg border border-paper-line bg-paper font-display text-lg font-semibold">
              {lastPage}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">Kaldığın yer</p>
              <p className="truncate font-display text-lg font-semibold">
                {lastSurah?.tr} · {juzOfPage(lastPage)}. cüz
              </p>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-brand-ink transition group-hover:gap-2">
              Devam <ArrowRight size={16} />
            </span>
          </a>

          <a href="#zikir" className="card flex items-center gap-4 p-4 transition hover:border-brand md:p-5">
            <Ring value={todayRatio} size={56} stroke={6}>
              <span className="tnum text-sm font-semibold">
                {activeZikirs.length ? `${doneZikirs}/${activeZikirs.length}` : '—'}
              </span>
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">Bugünün zikirleri</p>
              <p className="font-display text-lg font-semibold">
                {!activeZikirs.length ? 'Zikirlerini ekle' : doneZikirs === activeZikirs.length ? 'Hepsi tamam' : `${activeZikirs.length - doneZikirs} zikir kaldı`}
              </p>
            </div>
            {zStreak > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-review-soft px-3 py-1.5 text-sm font-semibold text-review">
                <Flame size={16} /> {zStreak} gün
              </span>
            )}
          </a>
        </div>

        <div className="flex flex-col gap-4 md:gap-6">
          <section className="card p-4 md:p-6">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <div>
                <h2 className="font-display text-xl font-semibold">Mushaf haritası</h2>
                <p className="text-sm text-muted">Her satır bir cüz, her kare bir sayfa. Dokunarak sayfayı aç.</p>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-muted">
                <Legend color="var(--brand)" label="Ezber" />
                <Legend color="color-mix(in oklab, var(--learn) 45%, var(--cell))" label="Çalışılıyor" />
                <Legend color="color-mix(in oklab, var(--review) 78%, var(--cell))" label="Tekrar" />
              </div>
            </div>
            <div className="mx-auto grid max-w-[460px] gap-[3px]" style={{ gridTemplateColumns: '1.5rem repeat(23, minmax(0, 1fr))' }}>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                <MapRow key={j} juz={j} pages={meta.juzPages[j]} prog={prog} lastPage={lastPage} />
              ))}
            </div>
          </section>

          {prog.reviewPages.length > 0 && (
            <section className="card p-4 md:p-6">
              <h2 className="font-display text-lg font-semibold">Tekrar bekleyen sayfalar</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {prog.reviewPages.map((p) => (
                  <a key={p} href={`#sayfa-${p}`} className="tnum rounded-full border border-review/40 bg-review-soft px-3 py-1.5 text-sm font-semibold text-review">
                    {p}
                  </a>
                ))}
              </div>
            </section>
          )}

          {startedSurahs.length > 0 && (
            <section className="card p-4 md:p-6">
              <h2 className="mb-2 font-display text-lg font-semibold">Sureler</h2>
              <ul className="divide-y divide-line">
                {(allSurahs ? startedSurahs : startedSurahs.slice(0, 6)).map((s) => (
                  <li key={s.n}>
                    <a href={`#sayfa-${s.page}`} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,6rem)_3.2rem] items-center gap-3 py-2.5">
                      <span className="tnum text-sm text-muted">{s.n}</span>
                      <span className="truncate font-medium">{s.tr}</span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-cell">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${prog.surahRatio[s.n] * 100}%` }} />
                      </span>
                      <span className="tnum text-right text-sm font-semibold">{pct(prog.surahRatio[s.n], 0)}</span>
                    </a>
                  </li>
                ))}
              </ul>
              {startedSurahs.length > 6 && (
                <button onClick={() => setAllSurahs((v) => !v)} className="mt-2 w-full rounded-xl bg-surface-2 py-2.5 text-sm font-semibold">
                  {allSurahs ? 'Daha az göster' : `Tümünü göster (${startedSurahs.length})`}
                </button>
              )}
            </section>
          )}
        </div>
      </div>
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </main>
  );
}

function Stat({ label, value, of }: { label: string; value: string; of: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="tnum mt-0.5 whitespace-nowrap font-display text-xl font-semibold">
        {value} <span className="text-sm font-normal text-muted">/ {of}</span>
      </dd>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-3 w-2.5 rounded-[3px]" style={{ background: color }} />
      {label}
    </span>
  );
}

function MapRow({ juz, pages, prog, lastPage }: { juz: number; pages: number[]; prog: ReturnType<typeof computeProgress>; lastPage: number }) {
  return (
    <>
      <span className="tnum self-center pr-1 text-right text-[11px] leading-none text-muted">{juz}</span>
      {pages.map((p) => (
        <a
          key={p}
          href={`#sayfa-${p}`}
          title={`Sayfa ${p} · ${pct(prog.pageRatio[p], 0)}`}
          aria-label={`Sayfa ${p}`}
          className="block aspect-[3/4] rounded-[3px] transition hover:scale-125"
          style={{
            background: cellColor(prog.pageRatio[p], prog.pageLearning[p], prog.pageReview[p]),
            outline: p === lastPage ? '2px solid var(--ink)' : undefined,
            outlineOffset: p === lastPage ? '1px' : undefined,
          }}
        />
      ))}
      {Array.from({ length: 23 - pages.length }, (_, i) => (
        <span key={'e' + i} />
      ))}
    </>
  );
}
