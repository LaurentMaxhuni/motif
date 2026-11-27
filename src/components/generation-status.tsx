import { useEffect, useState } from 'react'
import { ArrowRight, CircleAlert, CircleCheck, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { creativeError, type GenerationJob } from '@/lib/generation'

function Elapsed({ since, observed }: { since: number; observed: boolean }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  return <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
    {observed ? 'Watching for ' : 'Elapsed '}{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
  </span>
}

// Drafts are saved only when the whole batch finishes, so cancelling discards prepared ones.
// Ask first when there is something to lose.
function CancelGeneration({ prepared, pending, cancel }: { prepared: number; pending: boolean; cancel: () => void }) {
  const [confirming, setConfirming] = useState(false)
  if (!confirming || prepared === 0) return <Button type="button" variant="outline" size="sm" disabled={pending}
    onClick={() => prepared ? setConfirming(true) : cancel()}>Cancel generation</Button>
  return <div role="group" aria-label="Confirm cancellation" className="flex flex-wrap items-center gap-2">
    <span className="text-sm">Discard {prepared} prepared {prepared === 1 ? 'draft' : 'drafts'}?</span>
    <Button type="button" variant="outline" size="sm" autoFocus onClick={() => setConfirming(false)}>Keep going</Button>
    <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={cancel}>Stop and discard</Button>
  </div>
}

export function GenerationStatus({ job, timing, pending, cancel, retry, review }: {
  job: GenerationJob
  timing?: { since: number; observed: boolean }
  pending: boolean
  cancel: () => void
  retry: () => void
  review: () => void
}) {
  const stage = {
    plan: 'Developing creative concepts',
    design: 'Designing drafts',
    artwork: `Generating artwork for draft ${job.completed + 1}`,
    render: `Rendering draft ${job.completed + 1}`,
    review: `Reviewing and refining draft ${job.completed + 1}`,
    save: 'Saving drafts',
  }[job.stage]

  if (job.status === 'running') return <section aria-label="Generation progress" className="space-y-3 rounded-lg border bg-muted/40 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="status" className="flex items-center gap-2 text-sm font-medium"><Loader2 className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true"/>{stage}</p>
      {timing && <Elapsed key={job.id} {...timing}/>}
    </div>
    <div className="space-y-2">
      <Progress aria-label="Drafts prepared" aria-valuetext={`${job.completed} of ${job.count} drafts prepared`} value={job.completed / job.count * 100}/>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{job.completed} of {job.count} drafts prepared</span>
        <CancelGeneration key={job.id} prepared={job.completed} pending={pending} cancel={cancel}/>
      </div>
    </div>
  </section>

  const failed = job.status === 'failed'
  const completed = job.status === 'completed'
  const Icon = completed ? CircleCheck : CircleAlert
  return <section aria-label="Generation result" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
    <div className="flex min-w-0 items-start gap-2.5" role={failed ? 'alert' : 'status'}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${failed ? 'text-destructive' : completed ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}`} aria-hidden="true"/>
      <div>
        <p className="text-sm font-medium">{completed ? `${job.count} ${job.count === 1 ? 'draft' : 'drafts'} saved` : failed ? 'Generation failed' : 'Generation cancelled'}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {completed ? 'Open a draft to review the design and copy.' : failed
            ? creativeError(job.error, 'Check your AI providers in Settings, then try again.')
            : 'No drafts were saved.'}
        </p>
      </div>
    </div>
    {completed
      ? <Button type="button" size="sm" variant="outline" onClick={review}>Review drafts<ArrowRight/></Button>
      : <Button type="button" size="sm" variant="outline" disabled={pending} onClick={retry}>Retry generation</Button>}
  </section>
}
