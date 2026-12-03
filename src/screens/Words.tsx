import { useMemo, useState } from 'react';
import { Check, RotateCcw, Trash2 } from 'lucide-react';
import { setState, setWordKnown, toggleWord, updateSettings, useStore, type SavedWord } from '../lib/store';
import { Segmented } from '../components/ui';
import { go } from '../App';
import { loadIndex } from '../lib/quran';

export default function Words() {
  const words = useStore((s) => s.words);
  const [tab, setTab] = useState<'defter' | 'calis'>('defter');
  const known = words.filter((w) => w.known).length;

  return (
    <main className="gutter pt-5 md:pt-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] font-semibold leading-none tracking-tight">Kelimeler</h1>
          <p className="mt-1 text-sm text-muted">
            {words.length ? `${words.length} kelime · ${known} tanesini biliyorsun` : 'Kur’an kelimelerinden kendi defterin'}
          </p>
        </div>
        {words.length > 0 && (
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { v: 'defter', label: 'Defterim' },
              { v: 'calis', label: 'Çalış' },
            ]}
          />
        )}
      </div>

      {words.length === 0 ? (
        <section className="card max-w-xl p-5">
          <p className="font-display text-xl font-semibold">Defterin henüz boş</p>
          <p className="mt-1 text-muted">
            Kur’an ekranında <b className="text-ink">Kelime</b> moduna geç. Her kelimenin altında Türkçe anlamı yazar. Bir kelimeye dokunup “Kelime defterine ekle” dersen burada toplanır, sonra kartlarla çalışırsın.
          </p>
          <button
            onClick={() => {
              updateSettings({ mode: 'kelime' });
              go('kuran');
            }}
            className="mt-4 rounded-2xl bg-brand px-5 py-3 font-semibold text-brand-ink"
          >
            Kelime moduna git
          </button>
        </section>
      ) : tab === 'defter' ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
          {[...words].reverse().map((w) => (
            <div key={w.id} className="card flex flex-col p-4">
              <p className="font-quran text-[32px] leading-[1.7]" dir="rtl">
                {w.ar}
              </p>
              <p className="font-display text-lg font-semibold leading-snug">{w.tr}</p>
              <p className="text-sm italic text-muted">{w.tl}</p>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                <a href="#kuran" onClick={(e) => openVerse(e, w)} className="tnum text-sm font-medium text-muted hover:text-brand">
                  {w.id.split(':').slice(0, 2).join(':')}
                </a>
                <div className="flex gap-1">
                  <button
                    onClick={() => setWordKnown(w.id, !w.known)}
                    aria-pressed={!!w.known}
                    className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium ${w.known ? 'bg-brand-soft text-brand' : 'bg-surface-2 text-muted'}`}
                  >
                    <Check size={15} /> {w.known ? 'Biliyorum' : 'Öğreniyorum'}
                  </button>
                  <button onClick={() => toggleWord(w)} aria-label="Defterden çıkar" className="rounded-full p-2 text-muted hover:bg-surface-2">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Flashcards words={words} />
      )}
    </main>
  );
}

/** Kelimenin geçtiği ayetin sayfasını açar */
function openVerse(e: React.MouseEvent, w: SavedWord) {
  e.preventDefault();
  const [s, a] = w.id.split(':').map(Number);
  loadIndex().then((meta) => {
    const v = meta.verses.find((x) => x[0] === s && x[1] === a);
    if (v) go(`sayfa-${v[2]}`);
  });
}

function Flashcards({ words }: { words: SavedWord[] }) {
  const queue = useMemo(() => {
    const q = words.filter((w) => !w.known);
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    return q;
    // yalnızca sekme açıldığında karıştır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const w = queue[i];

  if (!w) {
    return (
      <section className="card mx-auto max-w-md p-6 text-center">
        <p className="font-display text-2xl font-semibold">{queue.length ? 'Tur bitti' : 'Hepsini biliyorsun'}</p>
        <p className="mt-1 text-muted">Yeni kelimeler ekledikçe burada çıkar.</p>
        <button
          onClick={() => setState((s) => ({ ...s, words: s.words.map((x) => ({ ...x, known: false })) }))}
          className="mx-auto mt-4 flex items-center gap-2 rounded-2xl bg-surface-2 px-4 py-2.5 text-sm font-semibold"
        >
          <RotateCcw size={16} /> Hepsini yeniden çalış
        </button>
      </section>
    );
  }
  const nextCard = (knownIt: boolean) => {
    if (knownIt) setWordKnown(w.id, true);
    setFlip(false);
    setI((x) => x + 1);
  };
  return (
    <div className="mx-auto max-w-md">
      <p className="tnum mb-2 text-center text-sm text-muted">
        {i + 1} / {queue.length}
      </p>
      <button onClick={() => setFlip((f) => !f)} className="card flex min-h-[300px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="font-quran text-[60px] leading-[1.6]" dir="rtl">
          {w.ar}
        </p>
        {flip ? (
          <>
            <p className="font-display text-2xl font-semibold">{w.tr}</p>
            <p className="text-sm italic text-muted">{w.tl}</p>
          </>
        ) : (
          <p className="text-sm text-muted">Anlamını görmek için dokun</p>
        )}
      </button>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button onClick={() => nextCard(false)} className="rounded-2xl border border-line bg-surface py-3.5 font-semibold">
          Tekrar sor
        </button>
        <button onClick={() => nextCard(true)} className="rounded-2xl bg-brand py-3.5 font-semibold text-brand-ink">
          Biliyorum
        </button>
      </div>
    </div>
  );
}
