import { useState } from 'react';

/**
 * Barre verticali per una sola serie (es. carico settimanale). Una tinta, barre sottili con l'estremità
 * arrotondata, griglia leggera. Il valore si legge toccando una barra (o passandoci sopra):
 * l'ultima barra è selezionata all'inizio.
 */
export function BarChart({ data, format, ariaLabel, height = 150 }: {
  data: { label: string; value: number; detail?: string }[]; format: (v: number) => string; ariaLabel: string; height?: number;
}) {
  const [sel, setSel] = useState(data.length - 1);
  const max = Math.max(1, ...data.map((d) => d.value));
  const W = 320;
  const H = height;
  const top = 8;
  const bottom = 22;
  const plotH = H - top - bottom;
  const slot = W / data.length;
  const bw = Math.min(26, slot * 0.56);
  const cur = data[sel];

  return (
    <div className="barchart">
      <div className="row between" aria-live="polite">
        <span className="xsmall muted">{cur?.label}{cur?.detail ? ` · ${cur.detail}` : ''}</span>
        <b className="tnum">{cur ? format(cur.value) : ''}</b>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} preserveAspectRatio="none" style={{ width: '100%', height }}>
        {[0.5, 1].map((g) => (
          <line key={g} x1={0} x2={W} y1={top + plotH * (1 - g)} y2={top + plotH * (1 - g)} className="bar-grid" />
        ))}
        <line x1={0} x2={W} y1={top + plotH} y2={top + plotH} className="bar-axis" />
        {data.map((d, i) => {
          const h = d.value > 0 ? Math.max(3, (d.value / max) * plotH) : 0;
          const x = i * slot + (slot - bw) / 2;
          const y = top + plotH - h;
          const r = Math.min(4, bw / 2, h);
          return (
            <g key={i} onClick={() => setSel(i)} onMouseEnter={() => setSel(i)} style={{ cursor: 'pointer' }}>
              {/* area di tocco più grande della barra */}
              <rect x={i * slot} y={top} width={slot} height={plotH + bottom} fill="transparent" />
              {h > 0 && (
                <path className={`bar ${i === sel ? 'sel' : ''}`}
                  d={`M${x},${top + plotH} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${top + plotH} Z`} />
              )}
              <text x={i * slot + slot / 2} y={H - 6} textAnchor="middle" className={`bar-label ${i === sel ? 'sel' : ''}`}>{d.label.split(' ').slice(-2).join(' ')}</text>
              <title>{`${d.label}: ${format(d.value)}`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
