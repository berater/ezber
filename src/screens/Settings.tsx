import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { exportJson, importJson, isServerSyncAvailable, logout, todayKey, updateSettings, useStore, useSyncMode } from '../lib/store';
import SyncLogin from '../components/SyncLogin';
import { Segmented, Sheet } from '../components/ui';

async function downloadBackup(): Promise<string> {
  const filename = `ezber-yedek-${todayKey()}.json`;
  const data = exportJson();
  const dl = window.claude ? await window.claude.use('downloads').catch(() => null) : null;
  if (dl) {
    await dl.save({ filename, data });
    return 'Yedek indirildi.';
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'Yedek indirildi.';
}

export default function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const sync = useSyncMode();
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <Sheet open={open} onClose={onClose} title="Ayarlar">
      <section className="flex flex-col gap-4">
        <label className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-medium">Allah lafzı kırmızı</span>
            <span className="block text-sm text-muted">Hayrat Mushafı'ndaki gibi</span>
          </span>
          <input
            id="lafz-red"
            type="checkbox"
            checked={settings.lafzRed}
            onChange={(e) => updateSettings({ lafzRed: e.target.checked })}
            className="h-6 w-6 accent-[var(--brand)]"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-medium">Arapça yazı boyutu</span>
          <Segmented
            value={settings.fontSize}
            onChange={(v) => updateSettings({ fontSize: v })}
            options={[
              { v: 's', label: 'Küçük' },
              { v: 'm', label: 'Orta' },
              { v: 'l', label: 'Büyük' },
            ]}
          />
        </div>
      </section>

      <section className="mt-6 border-t border-line pt-5">
        <p className="font-display text-lg font-semibold">Kayıt ve yedek</p>
        <p className="mt-1 text-sm text-muted">
          {sync === 'cloud'
            ? 'İlerlemen buluta kaydediliyor. Telefonda ve bilgisayarda kaldığın yerden devam edersin.'
            : sync === 'cloud-offline'
              ? 'Şu an bağlantı yok. Değişiklikler bu cihazda tutuluyor, bağlantı gelince buluta kaydedilecek.'
              : sync === 'needs-login'
                ? 'Senkron şifreni girersen ilerlemen buluta kaydedilir. Girmezsen bu cihazda saklanır.'
                : 'İlerlemen bu cihazdaki tarayıcıda saklanıyor. Tarayıcı verisi silinirse kaybolmaması için ara sıra yedek al.'}
        </p>
        {sync === 'needs-login' && (
          <div className="mt-3">
            <SyncLogin compact />
          </div>
        )}
        {isServerSyncAvailable() && sync === 'cloud' && (
          <button onClick={logout} className="mt-2 text-sm font-semibold text-muted underline underline-offset-4">
            Bu cihazda senkrondan çık
          </button>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => downloadBackup().then(setMsg, () => setMsg('Yedek indirilemedi.'))}
            className="flex items-center justify-center gap-2 rounded-2xl bg-surface-2 py-3 text-sm font-semibold"
          >
            <Download size={17} /> Yedeği indir
          </button>
          <button onClick={() => fileRef.current?.click()} className="flex items-center justify-center gap-2 rounded-2xl bg-surface-2 py-3 text-sm font-semibold">
            <Upload size={17} /> Yedekten yükle
          </button>
        </div>
        <input
          ref={fileRef}
          id="backup-file"
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) setPending(await f.text());
          }}
        />
        {pending && (
          <div className="mt-3 rounded-2xl border border-review/40 bg-review-soft p-3 text-sm">
            <p className="font-medium">Yedekteki veriler şu anki verilerinin yerine geçecek. Devam edilsin mi?</p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => {
                  try {
                    importJson(pending);
                    setMsg('Yedek yüklendi.');
                  } catch (err: any) {
                    setMsg(err?.message || 'Dosya okunamadı.');
                  }
                  setPending(null);
                }}
                className="rounded-full bg-review px-4 py-1.5 font-semibold text-white"
              >
                Evet, yükle
              </button>
              <button onClick={() => setPending(null)} className="rounded-full bg-surface px-4 py-1.5 font-semibold">
                Vazgeç
              </button>
            </div>
          </div>
        )}
        {msg && <p className="mt-2 text-sm font-medium text-brand">{msg}</p>}
      </section>

      <section className="mt-6 border-t border-line pt-5 text-sm text-muted">
        <p className="font-display text-lg font-semibold text-ink">Kaynaklar</p>
        <p className="mt-1">Arapça metin, Elmalılı Hamdi Yazır meali ve kelime kelime Türkçe anlamlar: Quran.com.</p>
        <p className="mt-1">Sayfa düzeni Hayrat Mushafı ile aynıdır: 604 sayfa, her cüz 20 sayfa, her sayfa ayet sonuyla biter.</p>
        <p className="mt-1">Ezber yüzdesi kelime sayısına göre hesaplanır; uzun ayetler daha çok ağırlık taşır. “Tekrar gerekiyor” işaretli ayetler ezberlenmiş sayılır.</p>
      </section>
    </Sheet>
  );
}
