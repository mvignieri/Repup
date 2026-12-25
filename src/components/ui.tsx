import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { IBack, IClose, IProfile as IProfileIcon } from './icons';
import { fmtDuration } from '../lib/format';

export function TopBar({ title, back, right }: { title: ReactNode; back?: boolean | string; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="topbar">
      {back && (
        <button className="back" aria-label="Indietro" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}><IBack /></button>
      )}
      <h1>{title}</h1>
      {right}
    </header>
  );
}

export function Sheet({ title, onClose, children, footer, tall }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; tall?: boolean }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  // nel body: fuori dalle animazioni della pagina, sopra la tab bar
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet ${tall ? 'tall' : ''}`} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn sm" aria-label="Chiudi" onClick={onClose}><IClose /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="big">{icon}</div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

/** Input numerico che accetta la virgola italiana e restituisce undefined se vuoto. */
export function NumInput({ value, onChange, step = 1, min = 0, placeholder, className = '', ariaLabel }: {
  value?: number; onChange: (v: number | undefined) => void; step?: number; min?: number; placeholder?: string; className?: string; ariaLabel?: string;
}) {
  const [text, setText] = useState(value == null ? '' : String(value).replace('.', ','));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value == null ? '' : String(value).replace('.', ','));
  }, [value]);
  return (
    <input
      className={`input num ${className}`}
      inputMode={step % 1 === 0 ? 'numeric' : 'decimal'}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => { focused.current = true; e.currentTarget.select(); }}
      onBlur={() => { focused.current = false; setText(value == null ? '' : String(value).replace('.', ',')); }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '');
        setText(t);
        if (t === '') return onChange(undefined);
        const n = Number(t.replace(',', '.'));
        if (!Number.isNaN(n)) onChange(Math.max(min, n));
      }}
    />
  );
}

/** Durata con due campi e l'unità sempre visibile dentro il campo ("min", "sec"). */
export function DurationInput({ seconds, onChange, compact }: { seconds?: number; onChange: (s: number | undefined) => void; compact?: boolean }) {
  const m = seconds == null ? undefined : Math.floor(seconds / 60);
  const s = seconds == null ? undefined : seconds % 60;
  return (
    <div className={`dur ${compact ? 'compact' : ''}`}>
      <label className="dur-field">
        <NumInput value={m} ariaLabel="minuti" placeholder="0" onChange={(v) => onChange((v ?? 0) * 60 + (s ?? 0))} />
        <span>{compact ? 'm' : 'min'}</span>
      </label>
      <label className="dur-field">
        <NumInput value={s} ariaLabel="secondi" placeholder="0" onChange={(v) => onChange((m ?? 0) * 60 + Math.min(59, v ?? 0))} />
        <span>{compact ? 's' : 'sec'}</span>
      </label>
    </div>
  );
}

/** Campo numerico con l'unità di misura scritta dentro ("min", "km/h"…). */
export function UnitInput({ unit, value, onChange, step, placeholder }: { unit: string; value?: number; onChange: (v: number | undefined) => void; step?: number; placeholder?: string }) {
  return (
    <label className="dur-field unit">
      <NumInput value={value} step={step} placeholder={placeholder} onChange={onChange} />
      <span>{unit}</span>
    </label>
  );
}

const REST_PRESETS = [30, 45, 60, 90, 120, 180];

/** Scelta del recupero: preset rapidi + valore personalizzato. Il valore scelto è sempre scritto per esteso. */
export function RestPicker({ seconds, onChange, label = 'Recupero tra le serie' }: { seconds: number; onChange: (s: number) => void; label?: string }) {
  const [custom, setCustom] = useState(!REST_PRESETS.includes(seconds));
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row between">
        <span className="small muted">{label}</span>
        <b className="small accent-text">{seconds ? fmtDuration(seconds) : 'nessuno'}</b>
      </div>
      <div className="chips">
        {REST_PRESETS.map((p) => (
          <button key={p} type="button" className={`chip sm ${!custom && seconds === p ? 'on' : ''}`} onClick={() => { setCustom(false); onChange(p); }}>{fmtDuration(p)}</button>
        ))}
        <button type="button" className={`chip sm ${custom ? 'on' : ''}`} onClick={() => setCustom(true)}>Altro…</button>
      </div>
      {custom && <DurationInput seconds={seconds} onChange={(v) => onChange(v ?? 0)} />}
    </div>
  );
}

const ToastCtx = createContext<(msg: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="tablist">
      {options.map(([v, l]) => (
        <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  // key sul valore: quando cambia, il numero "scatta" con una piccola animazione invece di saltare
  const k = typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
  return <div className="stat"><span key={k} className="v">{value}</span><span className="l">{label}</span></div>;
}

export function confirmAction(message: string) {
  return window.confirm(message);
}

/** Avatar in alto a destra delle pagine principali: apre il profilo. */
export function ProfileButton({ name }: { name?: string }) {
  const nav = useNavigate();
  return (
    <button className="avatar sm" aria-label="Profilo" onClick={() => nav('/profile')}>
      {name ? name.slice(0, 1).toUpperCase() : <IProfileIcon weight="fill" />}
    </button>
  );
}
