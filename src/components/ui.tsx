import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="sheet-backdrop absolute inset-0 bg-black/35" onClick={onClose} />
      <div
        className={`sheet relative max-h-[88svh] w-full overflow-y-auto rounded-t-[26px] bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] shadow-2xl sm:rounded-[26px] ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="font-display text-xl font-semibold leading-tight">{title}</div>
          <button onClick={onClose} aria-label="Kapat" className="-mr-1 -mt-1 rounded-full p-2 text-muted hover:bg-surface-2">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Ring({ value, size = 44, stroke = 5, color = 'var(--brand)', track = 'var(--cell)', children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {v > 0 && <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`}
          style={{ transition: 'stroke-dasharray .35s ease' }}
        />}
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-full bg-surface-2 p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.v}
          role="tab"
          aria-selected={value === o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${value === o.v ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const STATUS_META = {
  1: { label: 'Çalışıyorum', short: 'Çalışıyorum', color: 'var(--learn)', soft: 'var(--learn-soft)' },
  2: { label: 'Ezberledim', short: 'Ezber', color: 'var(--brand)', soft: 'var(--brand-soft)' },
  3: { label: 'Tekrar gerekiyor', short: 'Tekrar', color: 'var(--review)', soft: 'var(--review-soft)' },
} as const;

export function StatusButtons({ value, onChange }: { value: 0 | 1 | 2 | 3; onChange: (v: 0 | 1 | 2 | 3) => void }) {
  const opts: (1 | 2 | 3)[] = [2, 1, 3];
  return (
    <div className="grid grid-cols-3 gap-2">
      {opts.map((s) => {
        const m = STATUS_META[s];
        const on = value === s;
        return (
          <button
            key={s}
            onClick={() => onChange(on ? 0 : s)}
            className="rounded-2xl border px-2 py-3 text-sm font-semibold transition active:scale-[0.97]"
            style={{
              borderColor: on ? m.color : 'var(--line)',
              background: on ? m.color : 'var(--surface)',
              color: on ? 'var(--surface)' : 'var(--ink)',
            }}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );
}
