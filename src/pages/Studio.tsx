import { channels, kinds, textModelLabel } from '@/lib/types'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowRight, CalendarDays, Loader2, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Card,CardContent } from '@/components/ui/card'
import { FieldSelect,FieldSelectItem } from '@/components/field-select'
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog'
import { Alert,AlertDescription } from '@/components/ui/alert'
import { ToggleGroup,ToggleGroupItem } from '@/components/ui/toggle-group'
import CreationCard from '@/components/creation-card'
import { useWorkspace } from '@/lib/workspace'
import { GenerationStatus } from '@/components/generation-status'
import { PromptBuilder, creativeBriefLimit } from '@/components/prompt-builder'
import { creativeError, missingCreativeProviders } from '@/lib/generation'
import { CreativeSizeFields, defaultSizeSelection, selectedSize } from '@/components/creative-size-fields'
import { validCreativeSize } from '@/lib/creative-size'

const isSocial = (kind: string) => kind === 'Social post' || kind === 'Ad creative'

function ChannelField({ id, value, onChange, disabled }: {
  id: string; value: string; onChange: (value: string) => void; disabled: boolean
}) {
  return <div className="space-y-2">
    <Label htmlFor={id}>Channel</Label>
    <FieldSelect id={id} className="w-full" value={value} onValueChange={onChange} disabled={disabled}>
      {channels.filter(channel => channel !== 'Email' && channel !== 'Blog').map(channel =>
        <FieldSelectItem key={channel}>{channel}</FieldSelectItem>)}
    </FieldSelect>
  </div>
}

function submitBrief(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }
}

function ProviderSetup({ message, openSettings }: { message: string; openSettings: () => void }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border bg-muted/40 p-3">
    <p className="text-sm text-muted-foreground">{message}</p>
    <Button type="button" onClick={openSettings}>Configure AI providers<ArrowRight/></Button>
  </div>
}

export default function Studio(){
  const {brand,contents,data,generation,navigate,weekPlanRequested,clearWeekPlan}=useWorkspace()
  const [brief,setBrief]=useState(''),[kind,setKind]=useState<typeof kinds[number]>('Social post'),[count,setCount]=useState('1'),[pending,setPending]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('All content'),[plan,setPlan]=useState(false),[planBrief,setPlanBrief]=useState(''),[planKind,setPlanKind]=useState('Social post'),[planMode,setPlanMode]=useState('hybrid')
  const [canvas, setCanvas] = useState(defaultSizeSelection)
  const [planCanvas, setPlanCanvas] = useState(defaultSizeSelection)
  const [channel, setChannel] = useState('Instagram')
  const [planChannel, setPlanChannel] = useState('Instagram')
  const { job } = generation
  const submittedJob = useRef<string | undefined>(undefined)
  // The brief text that started the tracked job; only that text is cleared when it completes.
  const submittedBrief = useRef<string | undefined>(undefined)
  const actionPending = useRef(false)
  const planTrigger = useRef<HTMLButtonElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const busy = pending || !generation.loaded || job?.status === 'running'
  const setup = missingCreativeProviders(data, 'hybrid')
  const planSetup = missingCreativeProviders(data, planMode)
  const openSettings = () => navigate('settings')

  // Open the planner on a mode that can run now, so a workspace without AI lands on templates.
  const openPlanner = () => {
    setError('')
    setPlanMode(current => missingCreativeProviders(data, current)
      ? (['hybrid', 'ai', 'template'].find(mode => !missingCreativeProviders(data, mode)) ?? current)
      : current)
    setPlan(true)
  }

  useEffect(() => {
    if (weekPlanRequested) { openPlanner(); clearWeekPlan() }
  }, [weekPlanRequested, clearWeekPlan])

  useEffect(() => {
    if (job?.status !== 'completed' || job.id !== submittedJob.current) return
    submittedJob.current = undefined
    const finishedBrief = submittedBrief.current
    submittedBrief.current = undefined
    setFilter('All content')
    setQuery('')
    if (job.weekly && plan) { setPlan(false); navigate('calendar') }
    if (!job.weekly && finishedBrief !== undefined) setBrief(current => current === finishedBrief ? '' : current)
  }, [job, navigate, plan])

  async function run(action: () => Promise<typeof job>) {
    if (actionPending.current) return
    actionPending.current = true
    setPending(true)
    setError('')
    try { return await action() }
    catch (cause) { setError(creativeError(cause, 'Motif couldn’t complete this request. Try again.')) }
    finally { actionPending.current = false; setPending(false) }
  }

  async function generate(event: FormEvent, weekly = false) {
    event.preventDefault()
    if (busy || !brand || (weekly ? planSetup : setup)) return
    const mode = weekly ? planMode : 'hybrid'
    const targetKind = weekly ? planKind : kind
    const size = mode === 'hybrid' ? selectedSize(weekly ? planCanvas : canvas) : undefined
    if (size && !validCreativeSize(size)) return
    const scheduledDates = weekly ? Array.from({ length: 5 }, (_, index) => {
      const day = new Date()
      day.setDate(day.getDate() + index + 1)
      day.setHours(10, 0, 0, 0)
      return day.toISOString()
    }) : undefined
    const started = await run(() => generation.start({
      brief: weekly ? planBrief : brief,
      kind: targetKind,
      channel: isSocial(targetKind) ? weekly ? planChannel : channel : undefined,
      count: weekly ? 5 : Number(count),
      mode,
      size,
      scheduledDates,
    }))
    if (started) { submittedJob.current = started.id; submittedBrief.current = weekly ? undefined : brief }
  }

  const progress = job && <GenerationStatus
    job={job}
    timing={generation.timing}
    pending={pending}
    cancel={() => void run(() => generation.cancel(job.id))}
    retry={() => void run(async () => {
      const started = await generation.retry(job.id)
      // A retry re-runs an older request, so it never clears whatever brief is typed now.
      if (started) { submittedJob.current = started.id; submittedBrief.current = undefined }
      return started
    })}
    review={() => navigate(job.weekly ? 'calendar' : 'workspace')}
  />
  const search = query.trim().toLowerCase()
  const items = contents.filter(item =>
    (filter === 'All content' || item.kind === filter) &&
    `${item.title} ${item.headline} ${item.body}`.toLowerCase().includes(search),
  )
  const pendingMessage = pending && job?.status !== 'running' ? 'Contacting Motif…' : !generation.loaded ? 'Checking for an active generation…' : ''

  return <div className="space-y-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">New creative</h1>
        <p className="mt-2 text-muted-foreground [overflow-wrap:anywhere]">Create a draft for {brand?.name || 'your brand'}.</p>
      </div>
      <Button ref={planTrigger} variant="outline" onClick={openPlanner} disabled={busy}><CalendarDays/>Plan my week</Button>
    </header>

    <Card className="max-w-4xl py-0 shadow-none">
      <CardContent className="space-y-5 p-4 sm:p-6">
        {!plan && progress}
        {generation.error && !plan && <p role="status" className="text-sm text-muted-foreground">{generation.error}</p>}
        {error && !plan && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <Label htmlFor="brief" className="text-lg font-semibold">Creative brief</Label>
            <p id="brief-help" className="text-sm text-muted-foreground">
              {contents.length ? 'Describe what to make and what people should do next.' : 'For your first draft, describe what you’re promoting and what people should do next.'}
            </p>
          </div>
          <PromptBuilder brief={brief} kind={kind} brandId={brand?.id} aiReady={Boolean(textModelLabel(data.settings))} disabled={busy} onApply={(nextBrief, nextKind) => {
            setBrief(nextBrief)
            setKind(nextKind)
          }}/>
        </div>
        <form onSubmit={generate} className="space-y-4">
          <Textarea id="brief" name="brief" aria-describedby="brief-help" value={brief} onChange={event => setBrief(event.target.value)} onKeyDown={submitBrief} maxLength={creativeBriefLimit} rows={4} disabled={busy} placeholder="A post for our autumn menu. Feature the pumpkin soup and invite people to book a table." className="min-h-28 resize-y bg-background p-3 text-base"/>
          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="creative-kind">Content type</Label>
              <FieldSelect id="creative-kind" name="kind" aria-label="Content type" className="w-full" value={kind} onValueChange={value => {
                const selected = kinds.find(option => option === value)
                if (selected) setKind(selected)
              }} disabled={busy}>{kinds.map(option => <FieldSelectItem key={option}>{option}</FieldSelectItem>)}</FieldSelect>
            </div>
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="creative-count">Variations</Label>
              <FieldSelect id="creative-count" name="count" aria-label="Number of variations" className="w-full" value={count} onValueChange={setCount} disabled={busy}>
                {[1,3,6].map(number => <FieldSelectItem key={number} value={number}>{number} {number === 1 ? 'variation' : 'variations'}</FieldSelectItem>)}
              </FieldSelect>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,24rem)]">
            {isSocial(kind) && <ChannelField id="creative-channel-target" value={channel} onChange={setChannel} disabled={busy}/>}
            <CreativeSizeFields id="creative-size" value={canvas} onChange={setCanvas} disabled={busy}/>
          </div>
          <p className="text-xs text-muted-foreground">Start with one variation. Leave the brief blank to use your Brand DNA alone.</p>
          {!plan && pendingMessage && !generation.error && <p role="status" className="text-sm text-muted-foreground">{pendingMessage}</p>}
          {setup
            ? <ProviderSetup message={setup} openSettings={openSettings}/>
            : <div className="flex flex-wrap items-center gap-3 border-t pt-4">
              <Button type="submit" className="w-full sm:w-auto" disabled={busy || !brand || !validCreativeSize(selectedSize(canvas))} aria-keyshortcuts="Control+Enter Meta+Enter">
                {busy ? <Loader2 className="motion-safe:animate-spin"/> : <Plus/>}{busy ? 'Creating…' : 'Create'}
              </Button>
              {!busy && <span className="hidden text-xs text-muted-foreground md:inline">Ctrl or Cmd + Enter</span>}
            </div>}
        </form>
      </CardContent>
    </Card>

    {contents.length > 0 && <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Your creations</h2>
        <Button variant="ghost" onClick={() => navigate('workspace')}>Workspace<ArrowRight/></Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" spacing={1} value={filter} onValueChange={value => { if (value) setFilter(value) }} aria-label="Content type filter" className="max-w-full flex-wrap justify-start">
          {['All content', ...kinds].map(option => <ToggleGroupItem key={option} value={option} className="rounded-md text-muted-foreground data-[state=on]:bg-accent data-[state=on]:font-semibold data-[state=on]:text-foreground">{option}</ToggleGroupItem>)}
        </ToggleGroup>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden="true"/>
          <Input ref={searchInput} type="search" aria-label="Search creations" placeholder="Search creations…" value={query} onChange={event => setQuery(event.target.value)} className="pl-9"/>
        </div>
      </div>
      <p role="status" className="sr-only">{items.length} {items.length === 1 ? 'creation' : 'creations'} found</p>
      {items.length ? <div className="grid gap-4 sm:grid-cols-2 lg:gap-5 xl:grid-cols-3">
        {items.map(item => <CreationCard key={item.id} item={item}/>)}
      </div> : <Card className="items-center gap-3 px-5 py-10 text-center shadow-none">
        <h3 className="font-semibold">No matching creations</h3>
        <Button variant="outline" onClick={() => { setQuery(''); setFilter('All content'); searchInput.current?.focus() }}>Clear filters</Button>
      </Card>}
    </section>}

    <Dialog open={plan} onOpenChange={setPlan}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto" onCloseAutoFocus={event => { event.preventDefault(); planTrigger.current?.focus() }}>
        <DialogHeader>
          <DialogTitle>Plan a week of posts</DialogTitle>
          <DialogDescription>Create five drafts for the next five days. Review each one before approving.</DialogDescription>
        </DialogHeader>
        <form onSubmit={event => generate(event, true)} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="plan-brief">Focus for the week (optional)</Label>
            <Textarea id="plan-brief" name="brief" maxLength={creativeBriefLimit} value={planBrief} disabled={busy} onKeyDown={submitBrief} onChange={event => setPlanBrief(event.target.value)} placeholder="Introduce the spring collection, one piece a day."/>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="plan-kind">Content type</Label>
            <FieldSelect id="plan-kind" value={planKind} disabled={busy} onValueChange={setPlanKind}>
              {kinds.map(option => <FieldSelectItem key={option}>{option}</FieldSelectItem>)}
            </FieldSelect>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="plan-mode">Generation mode</Label>
            <FieldSelect id="plan-mode" value={planMode} disabled={busy} onValueChange={setPlanMode}>
              <FieldSelectItem value="hybrid">AI design + artwork</FieldSelectItem>
              <FieldSelectItem value="ai">AI copy</FieldSelectItem>
              <FieldSelectItem value="template">Design templates</FieldSelectItem>
            </FieldSelect>
          </div>
          {isSocial(planKind) && <ChannelField id="plan-channel" value={planChannel} onChange={setPlanChannel} disabled={busy}/>}
          {planMode === 'hybrid' && <CreativeSizeFields id="plan-size" value={planCanvas} onChange={setPlanCanvas} disabled={busy}/>}
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {planSetup
            ? <ProviderSetup message={planSetup} openSettings={openSettings}/>
            : <Button type="submit" disabled={busy || (planMode === 'hybrid' && !validCreativeSize(selectedSize(planCanvas)))} aria-keyshortcuts="Control+Enter Meta+Enter">
              {busy ? <Loader2 className="motion-safe:animate-spin"/> : <CalendarDays/>}{busy ? 'Creating…' : 'Create my week'}
            </Button>}
        </form>
        {(job?.weekly || job?.status === 'running') && progress}
        {generation.error ? <p role="status" className="text-sm text-muted-foreground">{generation.error}</p>
          : pendingMessage && <p role="status" className="text-sm text-muted-foreground">{pendingMessage}</p>}
      </DialogContent>
    </Dialog>
  </div>
}
