import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, ExternalLink, Loader2, PlugZap, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldSelect, FieldSelectItem } from '@/components/field-select'
import { api } from '@/lib/api'
import { localServers, textGuides, type ProviderGuide } from '@/lib/providers'
import { cliProviders, type CliProvider, type Settings } from '@/lib/types'
import { writingModels } from '@/lib/model-recommendations'
import { ModelRecommendations } from '@/components/model-recommendations'

interface Model { id: string; label?: string; description?: string }
const DEFAULT = '__default__', CUSTOM = '__custom__'

export type ProviderCheck = { state: 'checking' | 'ok' | 'error'; message: string }

export function ProviderStatus({ result }: { result: ProviderCheck | null }) {
  if (!result) return null
  const Icon = result.state === 'checking' ? Loader2 : result.state === 'error' ? CircleAlert : CheckCircle2
  return <div role={result.state === 'error' ? 'alert' : 'status'}
    className={`flex items-start gap-2 rounded-md border p-3 text-sm ${result.state === 'error' ? 'border-destructive/35 text-destructive' : 'bg-muted/40'}`}>
    <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${result.state === 'checking' ? 'motion-safe:animate-spin' : ''}`} />
    <span className="min-w-0 wrap-anywhere">{result.message}</span>
  </div>
}

export function providerError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : ''
  if (/version|invalid event output/i.test(message) && /opencode|update the cli/i.test(message))
    return 'This version of the writing app is incompatible. Update it and try again.'
  if (/not found\. (Install|Check Settings)|unsupported CLI shim|shell scripts are unsupported|absolute file path/i.test(message))
    return 'Motif couldn’t open the writing app. Install it or check its full program path under Advanced.'
  if (/local HTTP endpoint|must use localhost/i.test(message))
    return 'Use a local server address such as http://127.0.0.1:11434/v1 or http://localhost:11434/v1.'
  if (/32-character Cloudflare account ID/i.test(message))
    return 'Copy the 32-character account ID from your Cloudflare dashboard.'
  if (/add a Cloudflare API token|could not be decrypted/i.test(message))
    return 'Enter a current API key or token and try again.'
  if (/spaces or line breaks/i.test(message))
    return 'Paste the key or token without spaces or line breaks.'
  if (/authentication failed/i.test(message))
    return 'The writing app couldn’t sign in. Sign in to it again, then retry here.'
  if (/rejected the API key|HTTP (401|403)/i.test(message))
    return 'The provider rejected the credentials. Check the key and account permissions, then retry.'
  if (/quota|rate limit|HTTP 429/i.test(message))
    return 'The provider reached its quota or rate limit. Wait for the limit to reset and try again.'
  if (/timed out/i.test(message))
    return 'The provider took too long to reply. Check that the app is running or choose a faster model.'
  if (/load a supported text-to-image model|choose an image model/i.test(message))
    return 'Load a text-to-image model in your image app, then enter its exact name here.'
  if (/image API was not found|HTTP 404/i.test(message))
    return 'The app didn’t recognize the address. Check the port and include /v1.'
  if (/b64_json|invalid (?:base64|json)|not a supported PNG/i.test(message))
    return 'The app returned an unsupported response. Check that it supports the OpenAI-compatible API for this request.'
  if (/test reply was unexpected|no final text/i.test(message))
    return 'The model replied in an unexpected format. Choose another model and check again.'
  return fallback
}

export function GuideCard({ guide, summary = guide.summary }: { guide: ProviderGuide; summary?: string }) {
  return <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
    <p>{summary}</p>
    <details>
      <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">Setup instructions</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
      {guide.links.length > 0 && <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2">{guide.links.map(link => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">{link.label}<ExternalLink aria-hidden="true" className="size-3"/></a>)}</div>}
    </details>
  </div>
}

export function TextProviderFields({ settings, onChange, disabled = false }: { settings: Settings; onChange: (value: Settings) => void; disabled?: boolean }) {
  const provider = settings.textProvider || 'local'
  const recommended = writingModels(provider)
  const isLocal = provider === 'local'
  const profile = !isLocal ? settings.cliProfiles?.[provider] || { executable: '', model: '' } : null
  const model = isLocal ? settings.textModel : profile?.model || ''
  const [models, setModels] = useState<Model[]>([])
  const [discovery, setDiscovery] = useState<ProviderCheck | null>(null)
  const [check, setCheck] = useState<ProviderCheck | null>(null)
  const [custom, setCustom] = useState(false)
  const [customServer, setCustomServer] = useState(false)
  const alive = useRef(true), epoch = useRef(0), latest = useRef(settings)
  latest.current = settings
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  function setModel(value: string) {
    if (isLocal) onChange({ ...settings, textModel: value })
    else if (profile) onChange({ ...settings, cliProfiles: { ...settings.cliProfiles, [provider]: { ...profile, model: value } } })
  }
  function setExecutable(value: string) { if (profile) onChange({ ...settings, cliProfiles: { ...settings.cliProfiles, [provider]: { ...profile, executable: value } } }) }

  const findLocalModels = () => api<{ models: string[] }>('models', 'POST', { kind: 'text', textEndpoint: settings.textEndpoint })
  const localHelp = 'Motif couldn’t reach your writing app. Start its local server, check the address and refresh the list.'
  const cliHelp = 'Motif couldn’t get a reply from the writing app. Open it, check your sign-in and selected model, then try again.'

  async function loadModels() {
    const sequence = ++epoch.current
    setDiscovery({ state: 'checking', message: 'Looking for writing models…' })
    try {
      if (isLocal && !settings.textEndpoint.trim()) throw new Error('Enter a local HTTP endpoint.')
      const result = isLocal
        ? { models: (await findLocalModels()).models.map(id => ({ id })) }
        : await api<{ models: Model[] }>('cli/models', 'POST', { textProvider: provider, cliProfiles: settings.cliProfiles })
      if (!alive.current || sequence !== epoch.current) return
      setModels(result.models)
      const count = result.models.length
      setDiscovery({
        state: 'ok',
        message: count ? `${count} writing ${count === 1 ? 'model' : 'models'} available.`
          : isLocal ? 'The writing app responded with no models. Load one in the app, then refresh the list.'
          : 'The app has no models to list. Use its default or set up a model in the app.',
      })
      // Pick the first model automatically when a local server needs one and none is chosen yet.
      if (isLocal && !latest.current.textModel && result.models[0]) onChange({ ...latest.current, textModel: result.models[0].id })
    } catch (error) {
      if (!alive.current || sequence !== epoch.current) return
      setModels([])
      setDiscovery({ state: 'error', message: providerError(error, isLocal ? localHelp : 'Couldn’t list writing models. Check the app is installed and set up, then refresh the list.') })
    }
  }
  // Follow the selection: reload the list whenever the provider, address or executable changes.
  const executable = profile?.executable || ''
  useEffect(() => {
    setCheck(null); setCustom(false); setModels([])
    setDiscovery({ state: 'checking', message: 'Looking for writing models…' })
    const timer = setTimeout(() => void loadModels(), isLocal ? 500 : 0)
    return () => { clearTimeout(timer); epoch.current++ }
  }, [provider, isLocal ? settings.textEndpoint : executable])
  useEffect(() => { setCheck(null) }, [model])

  async function test() {
    const sequence = epoch.current
    setCheck({ state: 'checking', message: 'Checking the writing connection…' })
    try {
      if (isLocal) {
        const { models } = await findLocalModels()
        if (!alive.current || sequence !== epoch.current) return
        setCheck(models.includes(model)
          ? { state: 'ok', message: 'Connected. Your writing app lists the selected model.' }
          : { state: 'error', message: 'The app didn’t list this model. Load it in the app or choose one from the refreshed list.' })
      } else {
        const result = await api<{ ok: boolean; provider: string }>('cli/test', 'POST', settings)
        if (alive.current && sequence === epoch.current) setCheck({ state: 'ok', message: `${result.provider} replied. Save settings to use it.` })
      }
    } catch (error) {
      if (alive.current && sequence === epoch.current) setCheck({ state: 'error', message: providerError(error, isLocal ? localHelp : cliHelp) })
    }
  }

  const loading = discovery?.state === 'checking'
  const testing = check?.state === 'checking'
  const known = models.some(item => item.id === model)
  const showCustom = custom || (!!model && !known && !loading)
  const selectValue = showCustom ? CUSTOM : model || (isLocal ? '' : DEFAULT)
  const preset = (!customServer && localServers.find(server => server.endpoint === settings.textEndpoint)?.id) || 'custom'
  const busy = disabled || testing

  return <section className="space-y-4" aria-label="Writing provider setup">
    <div className="space-y-2">
      <Label htmlFor="text-provider">Writing AI</Label>
      <FieldSelect id="text-provider" value={provider} disabled={busy} onValueChange={value => onChange({ ...settings, textProvider: value as Settings['textProvider'] })}>
        <FieldSelectItem value="local">{textGuides.local.name}</FieldSelectItem>
        {Object.keys(cliProviders).map(id => <FieldSelectItem key={id} value={id}>{textGuides[id as CliProvider].name}</FieldSelectItem>)}
      </FieldSelect>
      <p className="text-xs text-muted-foreground">Writes copy and designs layouts. It can also suggest Brand DNA from website excerpts.</p>
    </div>
    <GuideCard guide={textGuides[provider]} summary={isLocal ? 'Use a model running in Ollama, LM Studio or another compatible app on this computer.' : undefined}/>
    <ModelRecommendations models={recommended.models.map(model => ({ model, href: recommended.href }))} note={recommended.note}/>
    {isLocal && <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
      <div className="space-y-2">
        <Label htmlFor="text-app">App</Label>
        <FieldSelect id="text-app" value={preset} disabled={busy} onValueChange={value => {
          const server = localServers.find(item => item.id === value)
          setCustomServer(!server)
          if (server) onChange({ ...settings, textEndpoint: server.endpoint, textModel: '' })
        }}>
          {localServers.map(server => <FieldSelectItem key={server.id} value={server.id}>{server.label}</FieldSelectItem>)}
          <FieldSelectItem value="custom">Other</FieldSelectItem>
        </FieldSelect>
      </div>
      <div className="space-y-2">
        <Label htmlFor="text-endpoint">Address</Label>
        <Input id="text-endpoint" type="url" required value={settings.textEndpoint} disabled={busy} onChange={event => onChange({ ...settings, textEndpoint: event.target.value })}/>
      </div>
    </div>}
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="text-model">Model</Label>
        <Button type="button" variant="ghost" size="sm" className="h-7" disabled={busy || loading} onClick={() => void loadModels()}>{loading ? <Loader2 className="size-3.5 animate-spin"/> : <RefreshCw className="size-3.5"/>}Refresh list</Button>
      </div>
      <FieldSelect id="text-model" value={selectValue} disabled={busy || loading} placeholder={loading ? 'Looking for models…' : 'Choose a model'} onValueChange={value => {
        if (value === CUSTOM) { setCustom(true); return }
        setCustom(false); setModel(value === DEFAULT ? '' : value)
      }}>
        {!isLocal && <FieldSelectItem value={DEFAULT}>Recommended (its default model)</FieldSelectItem>}
        {models.map(item => <FieldSelectItem key={item.id} value={item.id}>{item.label ? `${item.label}${item.description ? ` · ${item.description}` : ''}` : item.id}</FieldSelectItem>)}
        <FieldSelectItem value={CUSTOM}>Type a model name…</FieldSelectItem>
      </FieldSelect>
      {showCustom && <Input id="text-model-custom" aria-label="Model name" value={model} maxLength={200} disabled={busy} placeholder={provider === 'claude' ? 'e.g. sonnet' : 'Exact model name'} onChange={event => setModel(event.target.value)} autoFocus={custom}/>}
      <ProviderStatus result={discovery}/>
    </div>
    {profile && <details className="rounded-md border px-3 py-2 text-sm">
      <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">Advanced</summary>
      <div className="mt-3 space-y-2">
        <Label htmlFor="cli-executable">Program location</Label>
        <Input id="cli-executable" value={profile.executable} disabled={busy} maxLength={2000} placeholder="Found automatically" onChange={event => setExecutable(event.target.value)}/>
        <p className="text-xs text-muted-foreground">Only needed if {cliProviders[provider as CliProvider]} isn't found automatically. Use the full path to the program file.</p>
      </div>
    </details>}
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" disabled={busy || loading} onClick={() => {
        if (isLocal && !model.trim()) setCheck({ state: 'error', message: 'Choose or enter a writing model before checking the connection.' })
        else void test()
      }}><PlugZap />Check connection</Button>
      <span className="text-xs text-muted-foreground">{isLocal ? 'Checks that your app lists the selected model.' : 'Sends one short prompt, which may count toward your plan.'}</span>
    </div>
    <ProviderStatus result={check}/>
    {!isLocal && <p className="text-xs text-muted-foreground">Your prompts and brand details go to the service {cliProviders[provider as CliProvider]} is signed in to.</p>}
  </section>
}
