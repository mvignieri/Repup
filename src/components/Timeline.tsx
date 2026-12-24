import type { RunPhase } from '../db/types';

export function Timeline({ phases, elapsed }: { phases: RunPhase[]; elapsed?: number }) {
  const total = phases.reduce((s, p) => s + p.durationSec, 0) || 1;
  let acc = 0;
  return (
    <div style={{ position: 'relative' }}>
      <div className="timeline" aria-hidden>
        {phases.map((p, i) => {
          const past = elapsed != null && acc + p.durationSec <= elapsed;
          acc += p.durationSec;
          return <div key={i} className={`${p.kind} ${past ? 'past' : ''}`} style={{ flex: p.durationSec }} />;
        })}
      </div>
      {elapsed != null && (
        <div style={{ position: 'absolute', top: -4, bottom: -4, width: 3, borderRadius: 2, background: 'var(--text)', left: `calc(${Math.min(100, (elapsed / total) * 100)}% - 1px)` }} />
      )}
    </div>
  );
}
