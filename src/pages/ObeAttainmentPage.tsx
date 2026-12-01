import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Download, Info, XCircle } from 'lucide-react'
import { endpoints } from '@/services/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { AsyncView, EmptyState } from '@/components/common/states'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton, Progress } from '@/components/ui/misc'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MILESTONES, RUBRICS } from '@/lib/domain/constants'
import { cn, formatDateTime } from '@/lib/utils'
import type { AttainmentReport } from '@/types'

const Charts = {
  Bars: React.lazy(() => import('@/components/charts/Charts').then((m) => ({ default: m.AttainmentBars }))),
  Radar: React.lazy(() => import('@/components/charts/Charts').then((m) => ({ default: m.PloRadar }))),
}

export default function ObeAttainmentPage() {
  const q = useQuery({ queryKey: ['attainment'], queryFn: endpoints.attainment })
  return (
    <AsyncView query={q} isEmpty={(r) => r.clos.every((c) => c.studentsAssessed === 0)}
      loading={<><PageHeader title="OBE attainment" /><div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-80" /><Skeleton className="h-80" /><Skeleton className="h-64 lg:col-span-2" /></div></>}
      empty={<><PageHeader title="OBE attainment" /><EmptyState title="No assessed work yet" description="Attainment is calculated from signed-off rubric scores. It will appear after the first supervisor sign-off." /></>}>
      {(r) => <Report r={r} />}
    </AsyncView>
  )
}

function exportCsv(r: AttainmentReport) {
  const lines = [
    ['Type', 'Outcome', 'Title', 'Attainment %', 'Average score %', 'Students assessed', 'Students >= threshold', 'Attained'],
    ...r.clos.map((c) => ['CLO', c.clo, c.title, c.attainment, c.avgScore, c.studentsAssessed, c.studentsAbove, c.attained ? 'Yes' : 'No']),
    ...r.plos.map((p) => ['PLO', p.plo, p.short, p.attainment, '', '', '', p.contributing.length ? (p.attained ? 'Yes' : 'No') : 'Not mapped']),
  ]
  const csv = lines.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `obe-attainment-${new Date().toISOString().slice(0, 10)}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}

function Report({ r }: { r: AttainmentReport }) {
  const attained = r.clos.filter((c) => c.attained).length
  const mappedPlos = r.plos.filter((p) => p.contributing.length)
  return (
    <>
      <PageHeader eyebrow="Outcome-Based Education" title="CLO / PLO attainment"
        description={`Computed on the server from signed-off rubric scores. A student attains a CLO at ≥ ${r.threshold}%. A CLO is attained when ≥ ${r.target}% of students do.`}
        actions={<Button variant="outline" onClick={() => exportCsv(r)} data-testid="export-csv"><Download /> Export CSV</Button>} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5"><p className="text-xs font-semibold uppercase tracking-wider text-muted">CLOs attained</p><p className="mt-2 text-3xl font-bold tabular">{attained}/{r.clos.length}</p><Progress className="mt-3" value={(attained / r.clos.length) * 100} tone={attained === r.clos.length ? 'ok' : 'warn'} /></Card>
        <Card className="p-5"><p className="text-xs font-semibold uppercase tracking-wider text-muted">PLOs covered by FYP</p><p className="mt-2 text-3xl font-bold tabular">{mappedPlos.length}/12</p><p className="mt-1 text-xs text-muted">{mappedPlos.filter((p) => p.attained).length} at or above target</p></Card>
        <Card className="p-5"><p className="text-xs font-semibold uppercase tracking-wider text-muted">Students assessed</p><p className="mt-2 text-3xl font-bold tabular">{Math.max(...r.clos.map((c) => c.studentsAssessed))}</p><p className="mt-1 text-xs text-muted">Generated {formatDateTime(r.generatedAt)}</p></Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>CLO attainment</CardTitle><CardDescription>Green: target met. Navy: below target.</CardDescription></div></CardHeader>
          <CardContent><React.Suspense fallback={<Skeleton className="h-64" />}><Charts.Bars data={r.clos as unknown as Record<string, unknown>[]} target={r.target} height={280} /></React.Suspense></CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>PLO attainment radar</CardTitle><CardDescription>Mapping-strength-weighted mean of contributing CLOs</CardDescription></div></CardHeader>
          <CardContent><React.Suspense fallback={<Skeleton className="h-64" />}><Charts.Radar data={r.plos} target={r.target} height={300} /></React.Suspense></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="table" className="mt-6">
        <TabsList>
          <TabsTrigger value="table">CLO table</TabsTrigger>
          <TabsTrigger value="heatmap">CLO → PLO heatmap</TabsTrigger>
          <TabsTrigger value="rubrics">Rubrics</TabsTrigger>
        </TabsList>
        <TabsContent value="table" className="mt-4">
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-canvas text-left text-xs uppercase tracking-wider text-muted"><tr><th className="p-3">CLO</th><th className="p-3">Description</th><th className="p-3 text-right">Avg score</th><th className="p-3 text-right">≥ {r.threshold}%</th><th className="p-3 text-right">Attainment</th><th className="p-3">Status</th></tr></thead>
              <tbody className="divide-y divide-line">
                {r.clos.map((c) => (
                  <tr key={c.clo}>
                    <td className="p-3 font-semibold">{c.clo}</td>
                    <td className="p-3 text-muted">{c.title}</td>
                    <td className="p-3 text-right tabular">{c.avgScore}%</td>
                    <td className="p-3 text-right tabular">{c.studentsAbove}/{c.studentsAssessed}</td>
                    <td className="p-3 text-right font-semibold tabular">{c.attainment}%</td>
                    <td className="p-3">{c.attained ? <Badge tone="ok"><CheckCircle2 />Attained</Badge> : <Badge tone="bad"><XCircle />Below target</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="heatmap" className="mt-4"><Heatmap r={r} /></TabsContent>
        <TabsContent value="rubrics" className="mt-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {MILESTONES.map((m) => (
              <Card key={m.key}>
                <CardHeader><div><CardTitle>{m.title}</CardTitle><CardDescription>{m.weight}% of the FYP grade</CardDescription></div></CardHeader>
                <CardContent className="space-y-2">
                  {RUBRICS[m.key].criteria.map((c) => (
                    <div key={c.id} className="flex items-center gap-2 text-sm"><span className="flex-1">{c.title}</span><Badge tone="navy">{c.clo}</Badge><span className="w-9 text-right text-xs text-muted tabular">{c.weight}%</span></div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}

const STRENGTH_BG = ['', 'bg-navy-100 text-navy-800', 'bg-navy-400 text-white', 'bg-navy-800 text-white']

function Heatmap({ r }: { r: AttainmentReport }) {
  return (
    <Card>
      <CardHeader><div><CardTitle>CLO → PLO mapping strength</CardTitle><CardDescription>1 = low, 2 = medium, 3 = high contribution. The last row shows the computed PLO attainment.</CardDescription></div></CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-separate border-spacing-1 text-center text-xs" aria-label="CLO to PLO mapping heatmap">
          <thead><tr><th className="w-16" />{r.plosDef.map((p) => <th key={p.id} className="p-1 font-semibold text-muted" title={p.title}>{p.id.replace('PLO', 'P')}</th>)}</tr></thead>
          <tbody>
            {r.mapping.map((clo) => (
              <tr key={clo.id}>
                <th className="text-left text-sm font-semibold" title={clo.title}>{clo.id}</th>
                {r.plosDef.map((p) => {
                  const s = clo.plos.find((x) => x.plo === p.id)?.strength ?? 0
                  return <td key={p.id} className={cn('h-9 rounded-md font-bold', s ? STRENGTH_BG[s] : 'bg-canvas text-line')} title={`${clo.id} → ${p.title}: ${s || 'not mapped'}`}>{s || '·'}</td>
                })}
              </tr>
            ))}
            <tr>
              <th className="pt-2 text-left text-sm font-semibold">PLO %</th>
              {r.plos.map((p) => (
                <td key={p.plo} className={cn('h-9 rounded-md pt-0 font-semibold tabular', !p.contributing.length ? 'bg-canvas text-muted' : p.attained ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad')} title={`${p.short}: ${p.contributing.length ? `${p.attainment}%` : 'not assessed in FYP'}`}>
                  {p.contributing.length ? Math.round(p.attainment) : '–'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><Info className="size-3.5" /> PLOs not mapped to the FYP must be evidenced by other courses in the program's OBE file.</p>
      </CardContent>
    </Card>
  )
}
