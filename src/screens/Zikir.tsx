import { useEffect, useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Check, Flame, Minus, Pencil, Plus, RotateCcw, X } from 'lucide-react';
import { bumpZikir, newId, resetZikir, todayKey, upsertZikir, useStore, type State, type Vakit, type Zikir } from '../lib/store';
import { dayCompletion, streak, VAKIT_LABEL } from '../lib/progress';
import { Ring, Segmented, Sheet } from '../components/ui';

const VAKIT_ORDER: Vakit[] = ['sabah', 'namaz', 'gun', 'aksam'];

const PRESETS: Omit<Zikir, 'id' | 'created'>[] = [
  { name: 'Sübhânallâh', arabic: 'سُبْحَانَ ٱللَّهِ', target: 33, vakit: 'namaz' },
  { name: 'Elhamdülillâh', arabic: 'ٱلْحَمْدُ لِلَّهِ', target: 33, vakit: 'namaz' },
  { name: 'Allâhu ekber', arabic: 'ٱللَّهُ أَكْبَرُ', target: 33, vakit: 'namaz' },
  { name: 'Estağfirullâh', arabic: 'أَسْتَغْفِرُ ٱللَّهَ', target: 100, vakit: 'gun' },
  { name: 'Salavât-ı şerîfe', arabic: 'ٱللَّهُمَّ صَلِّ عَلَىٰ سَيِّدِنَا مُحَمَّدٍ', target: 100, vakit: 'gun' },
  { name: 'Lâ ilâhe illallâh', arabic: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ', target: 100, vakit: 'gun' },
];

export default function ZikirScreen() {
  const st = useStore((s) => s);
  const [counter, setCounter] = useState<string | null>(null);
  const [edit, setEdit] = useState<Partial<Zikir> | null>(null);
  const today = todayKey();
  const log = st.zlog[today] ?? {};
  const active = st.zikirs.filter((z) => !z.archived);
  const archived = st.zikirs.filter((z) => z.archived);
  const s = useMemo(() => streak(st), [st]);
  const done = active.filter((z) => (log[z.id]?.[0] ?? 0) >= z.target).length;
  const dateLabel = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  const counting = counter ? st.zikirs.find((z) => z.id === counter) : null;

  return (
    <main className="gutter pt-5 md:pt-8">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] font-semibold leading-none tracking-tight">Zikir</h1>
          <p className="mt-1 text-sm capitalize text-muted">{dateLabel}</p>
        </div>
        <button onClick={() => setEdit({})} className="flex items-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink">
          <Plus size={18} /> Yeni zikir
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-6">
        <div className="flex flex-col gap-4">
          {active.length === 0 ? (
            <section className="card p-5">
              <p className="font-display text-xl font-semibold">Zikir listen boş</p>
              <p className="mt-1 text-muted">Kendi zikirlerini “Yeni zikir” ile ekle ya da aşağıdakilerden birini seçip hedefini ayarla. İstediğin zaman ekleyip çıkarabilirsin.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button key={p.name} onClick={() => setEdit(p)} className="rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-medium hover:border-brand">
                    {p.name} <span className="text-muted">×{p.target}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            VAKIT_ORDER.filter((v) => active.some((z) => z.vakit === v)).map((v) => (
              <section key={v}>
                <h2 className="mb-2 text-sm font-semibold text-muted">{VAKIT_LABEL[v]}</h2>
                <div className="flex flex-col gap-2">
                  {active
                    .filter((z) => z.vakit === v)
                    .map((z) => {
                      const c = log[z.id]?.[0] ?? 0;
                      const ok = c >= z.target;
                      return (
                        <div key={z.id} className="card flex items-center gap-3 p-3 pr-2">
                          <button onClick={() => setCounter(z.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                            <Ring value={c / z.target} size={52} stroke={5}>
                              {ok ? <Check size={20} className="text-brand" strokeWidth={3} /> : <span className="tnum text-[13px] font-semibold">{c}</span>}
                            </Ring>
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{z.name}</p>
                              <p className="tnum text-sm text-muted">
                                {c} / {z.target}
                              </p>
                            </div>
                            {z.arabic && (
                              <p className="ml-auto hidden truncate font-quran text-xl sm:block" dir="rtl">
                                {z.arabic}
                              </p>
                            )}
                          </button>
                          <button onClick={() => setEdit(z)} aria-label={`${z.name} düzenle`} className="rounded-full p-2.5 text-muted hover:bg-surface-2">
                            <Pencil size={17} />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </section>
            ))
          )}

          {archived.length > 0 && (
            <details className="card p-4">
              <summary className="cursor-pointer text-sm font-semibold text-muted">Arşivdeki zikirler ({archived.length})</summary>
              <ul className="mt-3 divide-y divide-line">
                {archived.map((z) => (
                  <li key={z.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="truncate">{z.name}</span>
                    <button onClick={() => upsertZikir({ ...z, archived: false })} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-medium">
                      <ArchiveRestore size={15} /> Geri al
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <section className="card flex items-center gap-4 p-5">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-review-soft text-review">
              <Flame size={28} />
            </div>
            <div>
              <p className="tnum font-display text-3xl font-semibold leading-none">{s} gün</p>
              <p className="mt-1 text-sm text-muted">Bütün zikirlerin tamamlandığı ardışık günler</p>
            </div>
          </section>
          <section className="card p-5">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-lg font-semibold">Son 15 hafta</h2>
              {active.length > 0 && (
                <span className="tnum text-sm text-muted">
                  Bugün {done}/{active.length}
                </span>
              )}
            </div>
            <Heatmap st={st} />
          </section>
        </div>
      </div>

      {counting && <Counter z={counting} count={log[counting.id]?.[0] ?? 0} onClose={() => setCounter(null)} />}
      <Editor value={edit} onClose={() => setEdit(null)} />
    </main>
  );
}

function Heatmap({ st }: { st: State }) {
  const weeks = 15;
  const cells: { day: string; v: number | null; future: boolean }[] = [];
  const now = new Date();
  // Pazartesi başlangıçlı haftalar
  const start = new Date(now);
  const dow = (now.getDay() + 6) % 7;
  start.setDate(now.getDate() - dow - (weeks - 1) * 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = todayKey(d);
    cells.push({ day: key, v: d > now ? null : dayCompletion(st, key), future: d > now });
  }
  const days = ['Pzt', '', 'Çar', '', 'Cum', '', 'Paz'];
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2">
      <div className="grid grid-rows-7 gap-[3px] text-[11px] leading-none text-muted">
        {days.map((d, i) => (
          <span key={i} className="flex items-center">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
        {cells.map((c) => (
          <span
            key={c.day}
            title={c.day}
            className="aspect-square rounded-[3px]"
            style={{
              background: c.future
                ? 'transparent'
                : c.v === null || c.v === 0
                  ? 'var(--cell)'
                  : `color-mix(in oklab, var(--brand) ${Math.round(25 + 75 * c.v)}%, var(--cell))`,
              outline: c.day === todayKey() ? '1.5px solid var(--ink)' : undefined,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Counter({ z, count, onClose }: { z: Zikir; count: number; onClose: () => void }) {
  const [bump, setBump] = useState(0);
  const ok = count >= z.target;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const tap = () => {
    bumpZikir(z.id, 1);
    setBump((b) => b + 1);
    try {
      navigator.vibrate?.(count + 1 === z.target ? [60, 60, 120] : 12);
    } catch {
      /* titreşim yoksa geç */
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label={z.name}>
      <div className="gutter flex items-center justify-between pt-[calc(14px+env(safe-area-inset-top,0px))]">
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-semibold">{z.name}</p>
          <p className="text-sm text-muted">Hedef {z.target}</p>
        </div>
        <button onClick={onClose} aria-label="Kapat" className="rounded-full bg-surface-2 p-3">
          <X size={22} />
        </button>
      </div>
      <button onClick={tap} className="flex flex-1 select-none flex-col items-center justify-center gap-5 outline-none" aria-label="Say">
        {z.arabic && (
          <p className="font-quran text-[34px] leading-[1.7]" dir="rtl">
            {z.arabic}
          </p>
        )}
        <Ring value={count / z.target} size={250} stroke={14}>
          <div className="text-center">
            <p key={bump} className="pop tnum font-display text-[84px] font-semibold leading-none tracking-tight">
              {count}
            </p>
            <p className="tnum mt-1 text-muted">/ {z.target}</p>
          </div>
        </Ring>
        <p className={`h-6 text-sm font-semibold ${ok ? 'text-brand' : 'text-muted'}`}>{ok ? 'Tamamlandı, mâşâallah' : 'Saymak için ekrana dokun'}</p>
      </button>
      <div className="gutter grid grid-cols-2 gap-3 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
        <button onClick={() => bumpZikir(z.id, -1)} className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface py-3.5 font-semibold">
          <Minus size={18} /> Bir geri
        </button>
        <ResetButton onReset={() => resetZikir(z.id)} />
      </div>
    </div>
  );
}

function ResetButton({ onReset }: { onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(t);
  }, [confirm]);
  return (
    <button
      onClick={() => (confirm ? (onReset(), setConfirm(false)) : setConfirm(true))}
      className={`flex items-center justify-center gap-2 rounded-2xl py-3.5 font-semibold transition ${confirm ? 'bg-review text-white' : 'border border-line bg-surface'}`}
    >
      <RotateCcw size={18} /> {confirm ? 'Emin misin?' : 'Sıfırla'}
    </button>
  );
}

function Editor({ value, onClose }: { value: Partial<Zikir> | null; onClose: () => void }) {
  const [name, setName] = useState('');
  const [arabic, setArabic] = useState('');
  const [target, setTarget] = useState('33');
  const [vakit, setVakit] = useState<Vakit>('gun');
  useEffect(() => {
    if (!value) return;
    setName(value.name ?? '');
    setArabic(value.arabic ?? '');
    setTarget(String(value.target ?? 33));
    setVakit(value.vakit ?? 'gun');
  }, [value]);
  if (!value) return null;
  const isNew = !value.id;
  const t = parseInt(target, 10);
  const valid = name.trim().length > 0 && t > 0;
  const save = () => {
    if (!valid) return;
    upsertZikir({
      id: value.id ?? newId(),
      created: value.created ?? todayKey(),
      archived: value.archived,
      name: name.trim(),
      arabic: arabic.trim() || undefined,
      target: Math.min(100000, t),
      vakit,
    });
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={isNew ? 'Yeni zikir' : 'Zikri düzenle'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-4"
      >
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Adı</span>
          <input id="zikir-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Sübhânallâh" className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[16px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Arapça metni (isteğe bağlı)</span>
          <input id="zikir-arabic" dir="rtl" value={arabic} onChange={(e) => setArabic(e.target.value)} className="w-full rounded-2xl border border-line bg-surface px-4 py-3 font-quran text-[20px]" />
        </label>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Günlük hedef</span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="zikir-target"
              inputMode="numeric"
              value={target}
              onChange={(e) => setTarget(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="tnum w-28 rounded-2xl border border-line bg-surface px-4 py-3 text-[16px]"
            />
            {[33, 99, 100, 500, 1000].map((n) => (
              <button type="button" key={n} onClick={() => setTarget(String(n))} className={`tnum rounded-full px-3 py-2 text-sm font-medium ${t === n ? 'bg-brand-soft text-brand' : 'bg-surface-2'}`}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Ne zaman</span>
          <div className="no-scrollbar overflow-x-auto">
            <Segmented value={vakit} onChange={setVakit} options={VAKIT_ORDER.map((v) => ({ v, label: VAKIT_LABEL[v] }))} />
          </div>
        </div>
        <button disabled={!valid} className="rounded-2xl bg-brand py-3.5 font-semibold text-brand-ink disabled:opacity-40">
          Kaydet
        </button>
        {!isNew && (
          <button
            type="button"
            onClick={() => {
              upsertZikir({ ...(value as Zikir), archived: true });
              onClose();
            }}
            className="flex items-center justify-center gap-2 rounded-2xl bg-surface-2 py-3 text-sm font-semibold text-muted"
          >
            <Archive size={16} /> Arşivle (geçmiş kayıtları silinmez)
          </button>
        )}
      </form>
    </Sheet>
  );
}
