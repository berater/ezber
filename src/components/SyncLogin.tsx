import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { login } from '../lib/store';

/** Cloudflare senkron şifresi girişi */
export default function SyncLogin({ compact }: { compact?: boolean }) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!pw.trim()) return;
        setBusy(true);
        setErr('');
        try {
          await login(pw);
        } catch (e: any) {
          setErr(e?.message === 'Şifre yanlış.' ? 'Şifre yanlış.' : 'Bağlanılamadı. İnternetini kontrol et.');
        } finally {
          setBusy(false);
        }
      }}
      className={compact ? '' : 'card p-5'}
    >
      {!compact && (
        <div className="mb-3 flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
            <KeyRound size={22} />
          </div>
          <div>
            <p className="font-display text-lg font-semibold leading-tight">Senkron şifreni gir</p>
            <p className="text-sm text-muted">Bir kez girmen yeterli. İlerlemen bu şifreyle kaydedilir; telefon ve bilgisayar aynı veriyi görür.</p>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <input
          id={compact ? 'sync-password-settings' : 'sync-password'}
          type="password"
          autoComplete="current-password"
          placeholder="Senkron şifresi"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[16px]"
        />
        <button disabled={busy || !pw.trim()} className="shrink-0 rounded-2xl bg-brand px-5 font-semibold text-brand-ink disabled:opacity-50">
          {busy ? '…' : 'Giriş'}
        </button>
      </div>
      {err && <p className="mt-2 text-sm font-medium text-review">{err}</p>}
    </form>
  );
}
