import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Settings2 } from 'lucide-react'
import { api } from '@/lib/api'
import { imageModelLabel, textModelLabel, type Brand, type Settings } from '@/lib/types'
import { useWorkspace } from '@/lib/workspace'
import { BrandFields, emptyBrand } from '@/components/brand-fields'
import { WelcomeLanding } from '@/components/welcome-landing'
import { ResearchForm, ResearchReport, useResearch } from '@/components/research'
import { ImageProviderFields } from '@/components/image-provider-fields'
import { TextProviderFields, providerError } from '@/components/text-provider-fields'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { creativeError } from '@/lib/generation'

const steps = ['Business', 'Brand DNA', 'Studio'] as const
type Step = typeof steps[number]

function resume(): { draft: Brand; step: Step } {
  try {
    const saved = JSON.parse(localStorage.getItem('motif-onboarding') || 'null')
    if (saved?.draft && typeof saved.draft === 'object' && !Array.isArray(saved.draft)) {
      const draft = emptyBrand(), input = saved.draft
      for (const key of ['id', 'name', 'website', 'description', 'product', 'audience', 'voice', 'image', 'source', 'goal', 'industry', 'language'] as const) {
        if (typeof input[key] === 'string') draft[key] = input[key]
      }
      if (Number.isSafeInteger(input.version) && input.version >= 0) draft.version = input.version
      if (Array.isArray(input.colors) && input.colors.length >= 2 && input.colors.every((color: unknown) => typeof color === 'string' && /^#[\da-f]{6}$/i.test(color))) draft.colors = input.colors
      if (input.analysis && typeof input.analysis === 'object' && !Array.isArray(input.analysis)) draft.analysis = input.analysis
      const step = (saved.step === 'Studio' || saved.step === 3) && draft.id ? 'Studio'
        : saved.step === 'Brand DNA' || saved.step === 2 ? 'Brand DNA' : 'Business'
      return { draft, step }
    }
  } catch { /* Start clean if browser storage is unavailable. */ }
  return { draft: emptyBrand(), step: 'Business' }
}

function SetupProgress({ step }: { step: Step }) {
  const current = steps.indexOf(step)
  return <div className="space-y-2">
    <p className="text-xs font-medium text-muted-foreground">Step {current + 1} of {steps.length}</p>
    <ol aria-label="Setup progress" className="grid grid-cols-3 gap-2 text-xs sm:gap-4 sm:text-sm">
      {steps.map((title, index) => <li key={title} aria-current={current === index ? 'step' : undefined}
        className={`flex items-center gap-1.5 border-t-2 pt-2 ${index <= current ? 'border-primary' : 'border-border'} ${index === current ? 'font-semibold' : 'text-muted-foreground'}`}>
        {index < current && <><Check aria-hidden="true" className="size-3.5 shrink-0" /><span className="sr-only">Completed: </span></>}{title}
      </li>)}
    </ol>
  </div>
}

export default function Onboarding() {
  const { data, refresh, selectBrand, navigate, planWeek } = useWorkspace()
  const [initial] = useState(resume)
  const [draft, setDraft] = useState(initial.draft)
  const [step, setStep] = useState(initial.step)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showProviders, setShowProviders] = useState(false)
  const [settings, setSettings] = useState<Settings>(data.settings)
  const [providersSaved, setProvidersSaved] = useState(false)
  const research = useResearch('onboarding'), alive = useRef(true)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const configureButton = useRef<HTMLButtonElement>(null)
  const firstVisit = !data.brands.length && !data.workspace.onboardingCompleted
  const hasCreativeAI = Boolean(textModelLabel(data.settings) && imageModelLabel(data.settings)
    && (data.settings.imageProvider !== 'cloudflare' || data.imageCredentials?.cloudflare))
  const [sessionId] = useState(() => crypto.randomUUID())

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    try { localStorage.setItem('motif-onboarding', JSON.stringify({ sessionId, step, draft, enteredName: draft.name })) } catch { /* Storage can be disabled. */ }
  }, [sessionId, step, draft])
  useEffect(() => {
    if (stepHeading.current) stepHeading.current.focus()
    else if (location.hash === '#brand-setup') document.getElementById('brand-setup')?.focus()
  }, [firstVisit, step])

  function goTo(next: Step) {
    setError('')
    setStep(next)
  }

  async function saveBrand() {
    if (busy) return
    setBusy(true)
    setError('')
    let saved: Brand | undefined
    try {
      // Without an explicit preference, the workspace treats any saved brand as completed.
      if (firstVisit && !draft.id) await api('workspace', 'PUT', { onboardingCompleted: false })
      saved = await api<Brand>(draft.id ? 'brands/' + draft.id : 'brands', draft.id ? 'PUT' : 'POST', draft)
      try {
        if (JSON.parse(localStorage.getItem('motif-onboarding') || 'null')?.sessionId === sessionId)
          localStorage.setItem('motif-onboarding', JSON.stringify({ sessionId, step: 'Studio', draft: saved, enteredName: saved.name }))
      } catch { /* Storage can be disabled. */ }
      if (alive.current) setDraft(saved)
      await refresh()
      if (alive.current) {
        selectBrand(saved.id)
        goTo('Studio')
      }
    } catch (cause) {
      // Keep the server's reason (for example, the brand changed in another window and must be reloaded).
      if (alive.current) setError(saved ? 'Your brand was saved. Continue to refresh the workspace.' : creativeError(cause, 'Couldn’t save Brand DNA. Check the details and try again.'))
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  async function saveProviders() {
    if (busy) return
    setBusy(true)
    setError('')
    let savedSettings = false
    try {
      const saved = await api<Settings>('settings', 'PUT', settings)
      savedSettings = true
      if (alive.current) {
        setSettings(saved)
        setProvidersSaved(true)
        setShowProviders(false)
      }
      await refresh()
      if (alive.current) configureButton.current?.focus()
    } catch (error) {
      if (alive.current) setError(savedSettings
        ? 'AI settings were saved. Reload the workspace to see the latest connection details.'
        : providerError(error, 'Couldn’t save your AI settings. Check the addresses and credentials, then try again.'))
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  async function finish(page: 'studio' | 'connections' | 'templates') {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (!data.workspace.onboardingCompleted) {
        await api('workspace', 'PUT', { onboardingCompleted: true })
        await refresh()
      }
      if (!alive.current) return
      selectBrand(draft.id)
      try { localStorage.removeItem('motif-onboarding') } catch { /* Storage can be disabled. */ }
      if (location.hash === '#brand-setup' || location.hash === '#how-motif-works')
        history.replaceState(history.state, '', location.pathname + location.search)
      if (page === 'templates') planWeek()
      else navigate(page)
    } catch {
      if (alive.current) setError('Couldn’t open your workspace. Your brand is saved. Try again.')
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  const setup = <Card>
    <CardHeader>
      <CardTitle>Your business</CardTitle>
      <CardDescription>Use your website to fill in a draft, or enter the details yourself.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-5">
      {firstVisit && <SetupProgress step={step} />}
      <div className="space-y-2">
        <Label htmlFor="onboarding-name">Business name</Label>
        <Input id="onboarding-name" maxLength={100} value={draft.name} disabled={research.running}
          onChange={event => setDraft({ ...draft, name: event.target.value })} />
      </div>
      <ResearchForm website={draft.website} model={textModelLabel(data.settings)} research={research} compact
        onWebsiteChange={website => setDraft(current => ({ ...current, website }))}
        onResult={result => {
          setDraft(current => ({ ...current, ...result, name: current.name.trim() || result.name || '' }))
          goTo('Brand DNA')
        }}
        secondaryAction={<Button type="button" variant="outline" disabled={research.running} onClick={() => goTo('Brand DNA')}>
          Enter Brand DNA myself <ArrowRight />
        </Button>} />
    </CardContent>
  </Card>

  if (firstVisit && step === 'Business') return <WelcomeLanding>{setup}</WelcomeLanding>

  return <div className={`mx-auto max-w-3xl space-y-6 py-4 ${firstVisit ? 'px-4 sm:px-8' : ''}`}>
    <SetupProgress step={step} />
    <header className="space-y-2">
      <h1 ref={stepHeading} tabIndex={-1} className="text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">
        {step === 'Studio' ? `${draft.name} has a home.` : step === 'Brand DNA' ? 'Make this brand your own.' : 'Set up your business'}
      </h1>
      {step === 'Brand DNA' && <p className="text-muted-foreground">Motif uses these details when you make a creative. Check any details from your website before saving.</p>}
      {step === 'Studio' && <p className="text-muted-foreground">Your Brand DNA is saved. Start with template drafts or set up AI to create individual pieces in the studio.</p>}
    </header>
    {step === 'Business' && setup}
    {step === 'Brand DNA' && <form className="space-y-5" onSubmit={event => { event.preventDefault(); void saveBrand() }}>
      <Card><CardContent>
        <BrandFields value={draft} onChange={setDraft} disabled={busy} />
      </CardContent></Card>
      {draft.analysis && <ResearchReport analysis={draft.analysis} image={draft.image}
        onUseImage={busy ? undefined : image => setDraft(current => ({ ...current, image }))} />}
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" disabled={busy} onClick={() => goTo('Business')}><ArrowLeft />Back</Button>
        <Button disabled={busy}>{busy ? 'Saving…' : 'Make this my Brand DNA'}<Check /></Button>
      </div>
    </form>}
    {step === 'Studio' && <>
      <Card>
        <CardHeader><CardTitle>Make your first creative</CardTitle>
          <CardDescription>{hasCreativeAI ? 'Choose a format in the studio and describe what you want to promote.'
            : 'To start without AI, open the weekly planner and select Design templates.'}</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant={hasCreativeAI ? 'outline' : 'default'} disabled={busy} onClick={() => void finish('templates')}><CalendarDays />Plan with templates</Button>
            <Button variant={hasCreativeAI ? 'default' : 'outline'} disabled={busy} onClick={() => void finish('studio')}>
              {hasCreativeAI ? 'Create my first campaign' : 'Open creative studio'}<ArrowRight />
            </Button>
            <Button ref={configureButton} variant="outline" disabled={busy} aria-expanded={showProviders} aria-controls="onboarding-providers"
              onClick={() => { setError(''); setShowProviders(!showProviders) }}>
              <Settings2 />{showProviders ? 'Hide AI setup' : 'Set up AI (optional)'}
            </Button>
          </div>
          {providersSaved && <p role="status" className="text-sm font-medium">AI settings saved.</p>}
        </CardContent>
      </Card>
      {error && !showProviders && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <div id="onboarding-providers" hidden={!showProviders}>
        {showProviders && <Card>
          <CardHeader><CardTitle>AI providers</CardTitle><CardDescription>Connect an app for writing or images. You can change these settings later.</CardDescription></CardHeader>
          <CardContent><form className="space-y-5" onSubmit={event => { event.preventDefault(); void saveProviders() }}>
            <TextProviderFields settings={settings} onChange={setSettings} disabled={busy} />
            <ImageProviderFields settings={settings} onChange={setSettings} credentialStatus={data.imageCredentials} disabled={busy} />
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy}>{busy ? 'Saving…' : 'Save AI settings'}</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => {
                setShowProviders(false); setError(''); configureButton.current?.focus()
              }}>Skip AI setup</Button>
            </div>
          </form></CardContent>
        </Card>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" disabled={busy} onClick={() => goTo('Brand DNA')}><ArrowLeft />Back</Button>
        <Button variant="ghost" disabled={busy} onClick={() => void finish('connections')}>Connect social channels</Button>
      </div>
    </>}
  </div>
}
