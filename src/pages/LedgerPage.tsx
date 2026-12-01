import * as React from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Copy, Link2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { endpoints } from '@/services/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { AsyncView, EmptyState, LoadingList } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Can } from '@/middleware/guards'
import { MILESTONE_TITLE } from '@/lib/domain/constants'
import { formatDateTime, shortHash } from '@/lib/utils'

export default function LedgerPage() {
  const q = useQuery({ queryKey: ['signoffs'], queryFn: endpoints.signoffs })
  const [search, setSearch] = React.useState('')
  const verify = useMutation({ mutationFn: endpoints.verifyLedger })
  const copy = (h: string) => navigator.clipboard?.writeText(h).then(() => toast.success('Hash copied'), () => toast.error('Clipboard unavailable'))

  return (
    <>
      <PageHeader eyebrow="Audit evidence" title="Supervisor sign-off ledger"
        description="Append-only, hash-chained record of every milestone verification. Each entry's SHA-256 covers its payload and the previous entry's hash, so any edit breaks the chain."
        actions={<Can roles={['coordinator']}><Button onClick={() => verify.mutate()} loading={verify.isPending} data-testid="verify-chain"><Link2 /> Verify chain integrity</Button></Can>} />

      {verify.data && (
        <div role="status" data-testid="verify-result" className={verify.data.valid ? 'mb-4 flex items-start gap-3 rounded-xl border border-ok/30 bg-ok-soft p-4' : 'mb-4 flex items-start gap-3 rounded-xl border border-bad/30 bg-bad-soft p-4'}>
          {verify.data.valid ? <ShieldCheck className="size-5 text-ok" /> : <ShieldAlert className="size-5 text-bad" />}
          <div className="text-sm">
            <p className="font-semibold">{verify.data.valid ? `Chain intact: all ${verify.data.checked} entries verified` : `Chain broken at entry #${verify.data.brokenAt}`}</p>
            {verify.data.head && <p className="font-mono text-[11px] text-muted break-all">Head: {verify.data.head}</p>}
          </div>
        </div>
      )}
      {verify.isError && <p className="mb-4 text-sm text-bad">{(verify.error as Error).message}</p>}

      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by project, supervisor or hash" className="mb-4 max-w-sm" aria-label="Filter ledger" />

      <AsyncView query={q} loading={<LoadingList />} empty={<EmptyState icon={ShieldCheck} title="No sign-offs recorded" description="Entries are created when a supervisor digitally signs off a milestone." />}>
        {(all) => {
          const rows = all.filter((s) => `${s.projectTitle} ${s.supervisorName} ${s.hash}`.toLowerCase().includes(search.toLowerCase()))
          if (!rows.length) return <EmptyState title="No matching entries" />
          return (
            <div className="card overflow-x-auto" data-testid="ledger">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-canvas text-left text-xs uppercase tracking-wider text-muted">
                  <tr><th className="p-3">#</th><th className="p-3">Project / milestone</th><th className="p-3">Signed by</th><th className="p-3 text-right">Score</th><th className="p-3">Signed at</th><th className="p-3">Hash (prev → this)</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((s) => (
                    <tr key={s.id} className="hover:bg-canvas/60">
                      <td className="p-3 font-semibold tabular">{s.seq}</td>
                      <td className="p-3"><Link to={`/projects/${s.projectId}`} className="font-medium hover:text-navy-700">{s.projectTitle}</Link><p className="text-xs text-muted">{MILESTONE_TITLE[s.milestoneKey]}</p></td>
                      <td className="p-3">{s.supervisorName}</td>
                      <td className="p-3 text-right font-semibold tabular">{s.score}</td>
                      <td className="p-3 text-muted">{formatDateTime(s.signedAt)}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="text-muted" title={s.prevHash}>{s.prevHash.slice(0, 6)}</span>→<span className="rounded bg-ok-soft px-1.5 py-0.5 text-ok" title={s.hash}>{shortHash(s.hash)}</span>
                          <button onClick={() => copy(s.hash)} className="rounded p-1 text-muted hover:bg-line cursor-pointer" aria-label={`Copy hash of entry ${s.seq}`}><Copy className="size-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }}
      </AsyncView>
    </>
  )
}
