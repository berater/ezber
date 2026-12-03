import { useEffect, useState } from 'react';
import { BookOpen, House, Languages, Sparkle } from 'lucide-react';
import { loadIndex, type QuranMeta } from './lib/quran';
import { initPersistence, getState } from './lib/store';
import Home from './screens/Home';
import Reader from './screens/Reader';
import ZikirScreen from './screens/Zikir';
import Words from './screens/Words';

export type Route = { name: 'home' } | { name: 'page'; page: number } | { name: 'zikir' } | { name: 'kelimeler' };

function parseHash(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  const m = h.match(/^sayfa-(\d{1,3})$/);
  if (m) return { name: 'page', page: Math.min(604, Math.max(1, +m[1])) };
  if (h === 'kuran') return { name: 'page', page: getState().settings.lastPage || 1 };
  if (h === 'zikir') return { name: 'zikir' };
  if (h === 'kelimeler') return { name: 'kelimeler' };
  return { name: 'home' };
}

export function go(hash: string) {
  if (location.hash !== '#' + hash) location.hash = hash;
}

let persistStarted = false;

export default function App() {
  const [route, setRoute] = useState<Route>(parseHash);
  const [meta, setMeta] = useState<QuranMeta | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    if (!persistStarted) {
      persistStarted = true;
      initPersistence();
    }
    loadIndex().then(setMeta, () => setError(true));
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const tab = route.name === 'page' ? 'kuran' : route.name;
  const tabs = [
    { id: 'home', hash: '', label: 'Ana sayfa', Icon: House },
    { id: 'kuran', hash: 'kuran', label: "Kur'an", Icon: BookOpen },
    { id: 'zikir', hash: 'zikir', label: 'Zikir', Icon: Sparkle },
    { id: 'kelimeler', hash: 'kelimeler', label: 'Kelimeler', Icon: Languages },
  ];

  return (
    <div className="min-h-svh pb-[calc(76px+env(safe-area-inset-bottom,0px))] md:pb-10">
      <header className="gutter sticky top-0 z-30 hidden border-b border-line bg-bg/90 backdrop-blur md:block">
        <div className="flex h-16 items-center justify-between">
          <a href="#" className="font-display text-2xl font-semibold tracking-tight">
            Ezber
          </a>
          <nav className="flex gap-1">
            {tabs.map((t) => (
              <a
                key={t.id}
                href={'#' + t.hash}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${tab === t.id ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}
              >
                <t.Icon size={17} />
                {t.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {error ? (
        <div className="gutter py-20 text-center">
          <p className="font-display text-xl font-semibold">Kur'an verisi yüklenemedi</p>
          <p className="mt-2 text-muted">İnternet bağlantını kontrol edip sayfayı yenile.</p>
        </div>
      ) : !meta ? (
        <div className="gutter grid place-items-center py-32 text-muted">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-line border-t-brand" />
          <p className="mt-4 text-sm">Kur'an verisi yükleniyor…</p>
        </div>
      ) : route.name === 'home' ? (
        <Home meta={meta} />
      ) : route.name === 'page' ? (
        <Reader meta={meta} page={route.page} />
      ) : route.name === 'zikir' ? (
        <ZikirScreen />
      ) : (
        <Words />
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {tabs.map((t) => (
            <a
              key={t.id}
              href={'#' + t.hash}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[12px] font-medium ${tab === t.id ? 'text-brand' : 'text-muted'}`}
            >
              <t.Icon size={22} strokeWidth={tab === t.id ? 2.4 : 1.8} />
              {t.label}
            </a>
          ))}
        </div>
      </nav>
    </div>
  );
}
