import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldSelect, FieldSelectItem } from '@/components/field-select'
import { api } from '@/lib/api'
import { imageGuides } from '@/lib/providers'
import { GuideCard, ProviderStatus, providerError, type ProviderCheck } from '@/components/text-provider-fields'
import type { ImageProvider, Settings } from '@/lib/types'
import { imageModelRecommendations } from '@/lib/model-recommendations'
import { ModelRecommendations } from '@/components/model-recommendations'

export function ImageProviderFields({ settings, onChange, credentialStatus = {}, disabled = false }: {
  settings: Settings; onChange: (value: Settings) => void; credentialStatus?: Partial<Record<ImageProvider, boolean>>; disabled?: boolean
}) {
  const provider = settings.imageProvider || 'local'
  const isCloud = provider === 'cloudflare', isUnsloth = provider === 'unsloth'
  const endpointKey = isUnsloth ? 'unslothImageEndpoint' : 'imageEndpoint'
  const modelKey = isUnsloth ? 'unslothImageModel' : 'imageModel'
  const endpoint = settings[endpointKey] || (isUnsloth ? 'http://127.0.0.1:8888/v1' : '')
  const model = settings[modelKey] || ''
  const account = settings.cloudflareAccountId || ''
  const credential = settings.imageCredentials?.[provider], hasKey = credentialStatus[provider]
  const [models, setModels] = useState<string[]>([])
  const [discovery, setDiscovery] = useState<ProviderCheck | null>(null)
  const [check, setCheck] = useState<ProviderCheck | null>(null)
  const [preview, setPreview] = useState('')
  const alive = useRef(true), epoch = useRef(0)
  const busy = disabled || discovery?.state === 'checking' || check?.state === 'checking'

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    epoch.current++
    setDiscovery(null); setCheck(null); setPreview(''); setModels([])
  }, [provider, endpoint, account, credential, hasKey])
  useEffect(() => { setCheck(null); setPreview('') }, [model])

  function change(key: keyof Settings, value: string) { onChange({ ...settings, [key]: value }) }
  function key(value: string | null) { onChange({ ...settings, imageCredentials: { ...settings.imageCredentials, [provider]: value } }) }

  async function run(test = false) {
    if (busy) return
    const sequence = epoch.current
    const update = test ? setCheck : setDiscovery
    update({ state: 'checking', message: test ? 'Generating a sample image…' : 'Looking for image models…' })
    if (test) setPreview('')
    else setModels([])
    try {
      if (test) {
        const result = await api<{ image: string }>('image/test', 'POST', settings)
        if (!alive.current || sequence !== epoch.current) return
        setPreview(result.image)
        update({ state: 'ok', message: 'The provider returned a test image. Save settings to use it in your creatives.' })
      } else {
        const result = await api<{ models: string[] }>('image/models', 'POST', settings)
        if (!alive.current || sequence !== epoch.current) return
        setModels(result.models)
        const count = result.models.length
        update({ state: 'ok', message: count ? `${count} image ${count === 1 ? 'model' : 'models'} available.` : 'The app responded with no image models. Load one in the app, then check again.' })
      }
    } catch (error) {
      if (!alive.current || sequence !== epoch.current) return
      const fix = isCloud ? 'Check your account ID, token permissions and Workers AI allowance.'
        : 'Make sure your image server is running. Check the address, model name and API key.'
      update({ state: 'error', message: providerError(error, `The image provider couldn’t ${test ? 'make a test image' : 'list its models'}. ${fix}`) })
    }
  }

  return <section className="space-y-4 border-t pt-5" aria-label="Artwork provider setup">
    <div className="space-y-2">
      <Label htmlFor="image-provider">Image AI</Label>
      <FieldSelect id="image-provider" value={provider} disabled={busy} onValueChange={value => onChange({ ...settings, imageProvider: value as ImageProvider })}>
        <FieldSelectItem value="cloudflare">{imageGuides.cloudflare.name}</FieldSelectItem>
        <FieldSelectItem value="unsloth">{imageGuides.unsloth.name}</FieldSelectItem>
        <FieldSelectItem value="local">{imageGuides.local.name}</FieldSelectItem>
      </FieldSelect>
      <p className="text-xs text-muted-foreground">Creates artwork for your campaigns.</p>
    </div>
    <GuideCard guide={imageGuides[provider]} summary={isCloud ? 'Makes images with FLUX.1 Schnell on Cloudflare Workers AI.' : undefined} />
    <ModelRecommendations models={imageModelRecommendations(provider)} note={isCloud
      ? 'Motif’s Cloudflare connection uses FLUX.1 Schnell. Balanced and Best quality picks need a compatible local image server.'
      : 'Load the model in your image app and use its listed ID. Model support and memory requirements vary by server.'}/>
    {isCloud ? <div className="space-y-2">
      <Label htmlFor="cloudflare-account">Cloudflare account ID</Label>
      <Input id="cloudflare-account" value={account} onChange={event => change('cloudflareAccountId', event.target.value)}
        disabled={busy} required maxLength={32} placeholder="32 characters" />
      <p className="text-xs text-muted-foreground">Image descriptions are sent to Cloudflare and use your Workers AI allowance.</p>
    </div> : <>
      <div className="space-y-2">
        <Label htmlFor={isUnsloth ? 'unsloth-image-endpoint' : 'image-endpoint'}>Address</Label>
        <Input id={isUnsloth ? 'unsloth-image-endpoint' : 'image-endpoint'} type="url" required disabled={busy}
          value={endpoint} onChange={event => change(endpointKey, event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={isUnsloth ? 'unsloth-image-model' : 'image-model'}>Model</Label>
        <Input id={isUnsloth ? 'unsloth-image-model' : 'image-model'} value={model} disabled={busy} maxLength={200}
          onChange={event => change(modelKey, event.target.value)} placeholder="Exact image model name" />
      </div>
      {models.length > 0 && <div className="space-y-2">
        <Label htmlFor="image-detected-model">Models found</Label>
        <FieldSelect id="image-detected-model" value={model} disabled={busy} onValueChange={value => change(modelKey, value)}>
          {models.map(id => <FieldSelectItem key={id} value={id}>{id}</FieldSelectItem>)}
        </FieldSelect>
        <p className="text-xs text-muted-foreground">Choose a model that makes images from text.</p>
      </div>}
    </>}
    <div className="space-y-2">
      <Label htmlFor="image-api-key">{isCloud ? 'Cloudflare API token' : isUnsloth ? 'Unsloth API key' : 'API key (optional)'}</Label>
      <Input id="image-api-key" type="password" autoComplete="new-password" value={credential || ''} disabled={busy}
        maxLength={4000} onChange={event => key(event.target.value)} placeholder={hasKey ? 'Leave blank to keep saved key' : 'Paste API key'} />
      {hasKey && credential !== null && <Button type="button" variant="link" className="h-auto p-0" disabled={busy}
        onClick={() => key(null)}>Remove saved key</Button>}
      <p className="text-xs text-muted-foreground">{credential === null ? 'Key will be removed when you save.' : 'Motif encrypts saved keys on this computer and leaves them out of backups.'}</p>
    </div>
    <div className="flex flex-wrap gap-2">
      {!isCloud && <Button type="button" variant="outline" disabled={busy} onClick={() => void run()}><Search />Find models</Button>}
      <Button type="button" variant="outline" disabled={busy} onClick={() => void run(true)}><ImagePlus />Make a test image</Button>
    </div>
    <p className="text-xs text-muted-foreground">A test uses the settings shown here. It may count toward your allowance.</p>
    <ProviderStatus result={discovery} />
    <ProviderStatus result={check} />
    {preview && <img src={preview} alt="Image provider test result" className="max-h-64 max-w-full rounded-lg border object-contain" />}
  </section>
}
