import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const NAVY = '#1c3f7d'
const OK = '#15803d'
const WARN = '#d97706'
const GRID = '#e2e7ef'
const INK = '#5b6a82'

function Tip({ active, payload, label, unit = '%' }: { active?: boolean; payload?: { name: string; value: number; payload: Record<string, unknown> }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  const title = (payload[0]!.payload.title as string | undefined) ?? label
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg max-w-64">
      <p className="font-semibold text-ink">{label}</p>
      {title && title !== label && <p className="text-muted mb-1">{title}</p>}
      {payload.map((p) => <p key={p.name} className="tabular text-ink">{p.name}: <b>{p.value}{unit}</b></p>)}
    </div>
  )
}

/** Attainment bars against the cohort target. Colour = status (attained / below target) + label in tooltip. */
export function AttainmentBars({ data, target, height = 240, dataKey = 'attainment', nameKey = 'clo' }: { data: Record<string, unknown>[]; target: number; height?: number; dataKey?: string; nameKey?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 12, right: 44, left: -18, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey={nameKey} tick={{ fill: INK, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
        <YAxis domain={[0, 100]} tick={{ fill: INK, fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip content={<Tip />} cursor={{ fill: 'rgb(11 31 75 / 0.04)' }} />
        <ReferenceLine y={target} stroke={WARN} strokeDasharray="4 4" label={{ value: `${target}%`, position: 'right', fill: WARN, fontSize: 11 }} />
        <Bar dataKey={dataKey} name="Attainment" radius={[4, 4, 0, 0]} maxBarSize={44}>
          {data.map((d, i) => <Cell key={i} fill={(d[dataKey] as number) >= target ? OK : NAVY} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Lightweight SVG radar (no chart lib) - attainment polygon vs dashed target ring, with hover tooltips. */
export function PloRadar({ data, target, height = 320 }: { data: { plo: string; short: string; attainment: number; contributing?: string[] }[]; target: number; height?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const size = 340
  const c = size / 2
  const R = 120
  const n = data.length
  const pt = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2
    const r = (Math.max(0, Math.min(100, v)) / 100) * R
    return [c + r * Math.cos(a), c + r * Math.sin(a)] as const
  }
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).join(',')).join(' ')
  const h = hover === null ? null : data[hover]!
  return (
    <div className="relative" style={{ height }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto h-full" role="img" aria-label={`PLO attainment radar. ${data.map((d) => `${d.plo} ${d.attainment}%`).join(', ')}`}>
        {[20, 40, 60, 80, 100].map((g) => <polygon key={g} points={poly(data.map(() => g))} fill="none" stroke={GRID} />)}
        {data.map((_, i) => { const [x, y] = pt(i, 100); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke={GRID} /> })}
        {[20, 40, 60, 80, 100].map((g) => <text key={g} x={c + 3} y={c - (g / 100) * R + 3} fontSize="8" fill={INK}>{g}</text>)}
        <polygon points={poly(data.map(() => target))} fill="none" stroke={WARN} strokeWidth={1.5} strokeDasharray="4 4" />
        <polygon points={poly(data.map((d) => d.attainment))} fill={NAVY} fillOpacity={0.16} stroke={NAVY} strokeWidth={2} strokeLinejoin="round" />
        {data.map((d, i) => {
          const [x, y] = pt(i, d.attainment)
          const [lx, ly] = pt(i, 118)
          const na = !d.contributing?.length
          return (
            <g key={d.plo} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
              <circle cx={x} cy={y} r={hover === i ? 5 : 3.5} fill={na ? '#fff' : d.attainment >= target ? OK : NAVY} stroke={NAVY} strokeWidth={1.5} />
              <circle cx={x} cy={y} r={12} fill="transparent" />
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight={hover === i ? 700 : 500} fill={INK} transform={`translate(${(lx - c) * 0.12} ${(ly - c) * 0.12})`}>{d.plo.replace('PLO', 'P')}</text>
            </g>
          )
        })}
      </svg>
      {h && (
        <div className="pointer-events-none absolute left-3 top-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
          <p className="font-semibold text-ink">{h.plo} · {h.short}</p>
          <p className="tabular text-ink">Attainment: <b>{h.attainment}%</b> (target {target}%)</p>
          {h.contributing && <p className="text-muted">From: {h.contributing.join(', ') || 'not assessed in FYP'}</p>}
        </div>
      )}
      <div className="absolute bottom-0 left-0 right-0 flex justify-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: NAVY }} />Attainment</span>
        <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed" style={{ borderColor: WARN }} />Target {target}%</span>
      </div>
    </div>
  )
}
