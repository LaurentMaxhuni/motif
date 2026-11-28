import { useEffect, useRef, useState } from 'react'
import { Save, Search } from 'lucide-react'
import { textModelLabel, type Brand as BrandData } from '@/lib/types'
import { useWorkspace } from '@/lib/workspace'
import { api } from '@/lib/api'
import { setLeaveGuard } from '@/lib/leave-guard'
import { toast } from 'sonner'
import { BrandFields } from '@/components/brand-fields'
import { ResearchForm, ResearchReport, useResearch } from '@/components/research'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'

const editableFields = ['name', 'website', 'description', 'product', 'audience', 'voice', 'image', 'goal', 'industry', 'language'] as const
function sameDraft(a: BrandData, b: BrandData) {
  return a.version === b.version && editableFields.every(key => a[key] === b[key])
    && a.colors.length === b.colors.length && a.colors.every((color, index) => color === b.colors[index])
}

export default function Brand() {
  const { brand, data, refresh } = useWorkspace()
  return brand ? <BrandEditor key={brand.id} brand={brand} model={textModelLabel(data.settings)} refresh={refresh} />
    : <p className="text-muted-foreground">Create a brand to build its Brand DNA.</p>
}

function BrandEditor({ brand, model, refresh }: { brand: BrandData; model: string; refresh: () => Promise<void> }) {
  const [draft, setDraft] = useState(brand)
  const [open, setOpen] = useState(false)
  const [review, setReview] = useState<BrandData | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const research = useResearch(brand.id)
  const alive = useRef(true), serverBrand = useRef(brand)
  const analyzeButton = useRef<HTMLButtonElement>(null), reviewHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    const previous = serverBrand.current
    if (brand.version < previous.version) return
    if (brand.version !== previous.version) setDraft(current => sameDraft(current, previous) ? brand : current)
    serverBrand.current = brand
  }, [brand])
  useEffect(() => {
    if (open && review) reviewHeading.current?.focus()
  }, [open, Boolean(review)])

  const stale = draft.version < brand.version
  const dirty = !sameDraft(draft, draft.version > brand.version ? serverBrand.current : brand)
  const logo = draft.analysis?.findings?.visualIdentity?.logoImages?.[0] as { dataUrl: string; backdrop?: string } | undefined

  useEffect(() => {
    if (!dirty && !review) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, Boolean(review)])
  // In-app navigation: ask before dropping edits. A save already in flight finishes on its own.
  useEffect(() => {
    if (review) return setLeaveGuard(() => 'Leave without applying the website research? The review will be discarded.')
    if (dirty && !saving) return setLeaveGuard(() => 'Leave Brand DNA without saving your changes?')
  }, [dirty, saving, Boolean(review)])

  async function save(value: BrandData, researched = false) {
    if (saving || value.version < brand.version) return
    setSaving(true)
    setError('')
    let saved: BrandData | undefined
    try {
      saved = await api<BrandData>('brands/' + brand.id, 'PUT', value)
      if (alive.current) {
        serverBrand.current = saved
        setDraft(saved)
        if (researched) { setReview(null); setOpen(false) }
      }
      await refresh()
    } catch (cause) {
      if (alive.current) setError(saved ? 'Brand DNA was saved. Reload the workspace to see the latest version.' : (cause as Error).message)
      // The editor is gone if the person navigated away mid-save; say so rather than drop the edits silently.
      else if (!saved) toast.error('Your Brand DNA changes weren’t saved.', { description: `${(cause as Error).message} Open Brand DNA to make them again.`, duration: 15000 })
    } finally {
      if (alive.current) setSaving(false)
    }
  }

  function close() {
    if (saving) return
    research.stop()
    setOpen(false)
    setReview(null)
    setError('')
  }

  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Brand DNA</h1>
        <p className="text-muted-foreground">The business details Motif uses in new campaigns.</p>
      </div>
      <Button ref={analyzeButton} variant="outline" disabled={saving} onClick={() => { setError(''); setOpen(true) }}>
        <Search />Analyze website
      </Button>
    </header>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
      <form className="min-w-0 space-y-3" onSubmit={event => { event.preventDefault(); void save(draft) }}>
        <Card><CardContent>
          <BrandFields value={draft} onChange={setDraft} disabled={saving} />
        </CardContent></Card>
        {stale && <Alert><AlertDescription>
          Brand DNA changed while you were editing. Load the latest version to replace the edits shown here.
          <Button type="button" variant="outline" size="sm" onClick={() => { setDraft(brand); setError('') }}>Load saved version</Button>
        </AlertDescription></Alert>}
        {error && !open && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <div className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 shadow-sm">
          <p role="status" className="text-sm text-muted-foreground">{saving ? 'Saving Brand DNA…' : dirty ? 'Unsaved changes' : 'Brand DNA saved'}</p>
          <Button disabled={saving || stale || !dirty}><Save />{saving ? 'Saving…' : 'Save Brand DNA'}</Button>
        </div>
      </form>
      <aside className="min-w-0 rounded-xl border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Brand preview</h2>
        {logo && <div className="mb-4 inline-flex max-w-full rounded-lg p-3" style={{ background: logo.backdrop || 'transparent' }}>
          <img src={logo.dataUrl} alt={`${draft.name} logo`} className="max-h-10 max-w-full object-contain" />
        </div>}
        <div className="mb-4 flex flex-wrap gap-2" aria-label="Brand colors" role="list">
          {draft.colors.map((color, index) => <span key={index} role="listitem" aria-label={color} className="size-8 rounded-full border" style={{ background: color }} />)}
        </div>
        <p className="text-lg font-medium wrap-anywhere">{draft.name}</p>
        <p className="mt-2 text-sm wrap-anywhere text-muted-foreground">{draft.voice || 'Add a brand voice to guide how Motif writes.'}</p>
        {draft.analysis && <Badge variant="secondary" className="mt-4 max-w-full whitespace-normal wrap-anywhere">{draft.source}</Badge>}
      </aside>
    </div>
    {draft.analysis && <ResearchReport analysis={draft.analysis} image={draft.image}
      onUseImage={saving ? undefined : image => setDraft(current => ({ ...current, image }))} />}

    <Dialog open={open} onOpenChange={value => { if (!value) close() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"
        onCloseAutoFocus={event => { event.preventDefault(); analyzeButton.current?.focus() }}>
        <DialogHeader>
          <DialogTitle ref={reviewHeading} tabIndex={-1}>{review ? 'Review researched Brand DNA' : 'Research your website'}</DialogTitle>
          <DialogDescription>{review
            ? 'Check the suggested details and edit anything that needs correcting. Apply the reviewed draft to save it to Brand DNA.'
            : 'Read up to 20 public pages and review the suggestions before your Brand DNA changes.'}</DialogDescription>
        </DialogHeader>
        {review ? <form className="min-w-0 space-y-6" onSubmit={event => { event.preventDefault(); void save(review, true) }}>
          <BrandFields value={review} onChange={setReview} disabled={saving} />
          {review.analysis && <ResearchReport analysis={review.analysis} image={review.image}
            onUseImage={saving ? undefined : image => setReview(current => current && ({ ...current, image }))} />}
          {review.version < brand.version && <Alert><AlertDescription>Brand DNA changed while you were reviewing. Close this draft and analyze again from the latest saved version.</AlertDescription></Alert>}
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="flex flex-wrap gap-3">
            <Button disabled={saving || review.version < brand.version}>{saving ? 'Saving…' : 'Apply reviewed Brand DNA'}</Button>
            <Button variant="outline" type="button" disabled={saving} onClick={close}>Discard research</Button>
          </div>
        </form> : <ResearchForm website={draft.website} model={model} research={research}
          onResult={result => setReview({ ...draft, ...result, id: draft.id, version: draft.version, image: draft.image, goal: draft.goal, industry: draft.industry, language: draft.language })} />}
      </DialogContent>
    </Dialog>
  </div>
}
