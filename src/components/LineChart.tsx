import { useMemo, useRef, useState } from 'react';

export interface Point { x: number; y: number }

/**
 * Grafico a linea a una serie (SVG puro, nessuna dipendenza).
 * Linea 2px, marker 8px, griglia recessiva, crosshair + tooltip al tocco/hover.
 * Colore della serie validato sul fondo scuro (--chart).
 */
export function LineChart({ points, format, formatX, height = 180, ariaLabel }: {
  points: Point[];
  format: (y: number) => string;
  formatX: (x: number) => string;
  height?: number;
  ariaLabel: string;
}) {
  const W = 340;
  const H = height;
  const pad = { l: 40, r: 12, t: 14, b: 24 };
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const g = useMemo(() => {
    if (!points.length) return null;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    let y0 = Math.min(...ys);
    let y1 = Math.max(...ys);
    const span = y1 - y0 || Math.max(1, Math.abs(y1) * 0.05);
    y0 -= span * 0.15;
    y1 += span * 0.15;
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const sx = (x: number) => (x1 === x0 ? (pad.l + W - pad.r) / 2 : pad.l + ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r));
    const sy = (y: number) => pad.t + (1 - (y - y0) / (y1 - y0)) * (H - pad.t - pad.b);
    const ticks = [0, 0.5, 1].map((f) => y0 + f * (y1 - y0));
    return { sx, sy, ticks, x0, x1 };
  }, [points, H]);

  if (!g) return null;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${g.sx(p.x).toFixed(1)},${g.sy(p.y).toFixed(1)}`).join(' ');

  const onMove = (clientX: number) => {
    const svg = ref.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    let best = 0;
    let bd = Infinity;
    points.forEach((p, i) => { const d = Math.abs(g.sx(p.x) - x); if (d < bd) { bd = d; best = i; } });
    setHover(best);
  };

  const hp = hover != null ? points[hover] : null;
  return (
    <div style={{ position: 'relative' }}>
      <svg
        ref={ref}
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerDown={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        <g className="grid">
          {g.ticks.map((t, i) => <line key={i} x1={pad.l} x2={W - pad.r} y1={g.sy(t)} y2={g.sy(t)} />)}
        </g>
        {g.ticks.map((t, i) => <text key={i} x={pad.l - 6} y={g.sy(t) + 4} textAnchor="end">{format(t)}</text>)}
        <text x={pad.l} y={H - 6}>{formatX(g.x0)}</text>
        {g.x1 !== g.x0 && <text x={W - pad.r} y={H - 6} textAnchor="end">{formatX(g.x1)}</text>}
        <path d={path} fill="none" stroke="var(--chart)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.length <= 40 && points.map((p, i) => (
          <circle key={i} cx={g.sx(p.x)} cy={g.sy(p.y)} r={4} fill="var(--chart)" stroke="var(--surface)" strokeWidth={2} />
        ))}
        {hp && (
          <>
            <line x1={g.sx(hp.x)} x2={g.sx(hp.x)} y1={pad.t} y2={H - pad.b} stroke="var(--text-3)" strokeDasharray="3 3" />
            <circle cx={g.sx(hp.x)} cy={g.sy(hp.y)} r={5} fill="var(--chart)" stroke="var(--text)" strokeWidth={2} />
          </>
        )}
      </svg>
      {hp && (
        <div className="chart-tip" style={{ left: `${(g.sx(hp.x) / W) * 100}%`, top: `${(g.sy(hp.y) / H) * 100}%` }}>
          <b>{format(hp.y)}</b> <span className="faint">· {formatX(hp.x)}</span>
        </div>
      )}
    </div>
  );
}
