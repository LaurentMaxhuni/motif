import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, ExternalLink, Loader2, RefreshCw, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FieldSelect, FieldSelectItem } from '@/components/field-select'
import { api } from '@/lib/api'
import { safeImage } from '@/components/creative-preview'
import { useWorkspace } from '@/lib/workspace'
const providers = {
  buffer: {
    name: 'Buffer', description: 'Send drafts and schedule posts. Artwork needs a public image URL.',
    docs: 'https://developers.buffer.com/guides/getting-started.html',
    tokenLabel: 'API key', tokenHint: 'In Buffer, open Settings → API and create a personal key.',
    fields: [['organizationId', 'Organization ID', 'Follow the Buffer guide to look up the organization that owns your channels.']],
    testHint: 'Check the API key and organization ID in Edit.',
  },
  zernio: {
    name: 'Zernio', description: 'Send drafts with saved artwork, or schedule posts for connected channels.',
    docs: 'https://docs.zernio.com/quickstart',
    tokenLabel: 'API key', tokenHint: 'In your Zernio dashboard, open API Keys and create a key for the profiles you want to use.',
    fields: [],
    testHint: 'Check the API key and make sure it can access the right profiles.',
  },
  metricool: {
    name: 'Metricool', description: 'Send text to your planner. Add artwork in Metricool. Requires an API-enabled plan.',
    docs: 'https://help.metricool.com/basic-guide-for-api-integration-r97af',
    tokenLabel: 'API access token', tokenHint: 'In Metricool, open Account Settings → API. API access requires an Advanced or Custom plan.',
    fields: [
      ['userId', 'User ID', 'Open your brand in Metricool. Copy the number after userId= in the address bar.'],
      ['blogId', 'Brand / Blog ID', 'In the same address, copy the number after blogId=.'],
    ],
    testHint: 'Check the API access token, user ID, brand ID and plan in Metricool.',
  },
}
type Provider=keyof typeof providers
type Connection={id:string;version:number;provider:Provider;name:string;config:Record<string,string>}
type Account={id:string;platform:string;name?:string;username?:string}
type Check={state:'checking'|'ok'|'error';message:string}
type Delivery={id:string;contentId:string;provider:string;status?:string;state?:string;mode:string;updatedAt?:string;createdAt:string;platform:string;accountId:string;remoteId?:string;error?:string}
type View={mode:'edit'|'send'|'disconnect';provider:Provider;connection?:Connection}|null

function ChannelCheck({ check }: { check?: Check }) {
  if (!check) return null
  const Icon = check.state === 'checking' ? Loader2 : check.state === 'error' ? CircleAlert : CheckCircle2
  return <div role={check.state === 'error' ? 'alert' : 'status'}
    className={`flex items-start gap-2 rounded-md border bg-muted/40 p-3 text-sm ${check.state === 'error' ? 'border-destructive/35 text-destructive' : ''}`}>
    <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${check.state === 'checking' ? 'motion-safe:animate-spin' : ''}`} />
    <p>{check.message}</p>
  </div>
}

function checkError(cause: unknown, provider: Provider) {
  const reason = cause instanceof Error ? cause.message : ''
  if (/credentials unavailable/i.test(reason)) return 'Motif couldn’t read the saved key. Enter it again in Edit, then retry.'
  if (/HTTP 429/i.test(reason)) return 'The provider is limiting requests. Wait a moment, then try again.'
  if (/HTTP (401|403)|rejected the GraphQL|brand was not returned/i.test(reason))
    return `${providers[provider].name} didn’t accept this connection. ${providers[provider].testHint}`
  return `Motif couldn’t load channels from ${providers[provider].name}. ${providers[provider].testHint} Then try again.`
}
export default function Connections(){const {brand}=useWorkspace();return brand?<BrandConnections key={brand.id} brandId={brand.id}/>:<p>Add a brand to manage connections.</p>}
function BrandConnections({brandId}:{brandId:string}){
  const {brand,contents}=useWorkspace()
  const [connections,setConnections]=useState<Connection[]>([]),[deliveries,setDeliveries]=useState<Delivery[]>([]),[accounts,setAccounts]=useState<Record<string,Account[]>>({}),[view,setView]=useState<View>(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[confirmed,setConfirmed]=useState(false),[contentId,setContentId]=useState(''),[accountChoice,setAccountChoice]=useState('0'),[mode,setMode]=useState('draft'),[attachArtwork,setAttachArtwork]=useState(false)
  const alive=useRef(true),epoch=useRef(0),listEpoch=useRef(0)
  const [checks, setChecks] = useState<Record<string, Check | undefined>>({})
  const [formError, setFormError] = useState('')
  const trigger = useRef<HTMLElement | null>(null), connectionsHeading = useRef<HTMLHeadingElement>(null)
  useEffect(()=>{alive.current=true;void load();return ()=>{alive.current=false;epoch.current++;listEpoch.current++}},[])
  async function load(){const request=++listEpoch.current;setLoading(true);try{const [c,d]=await Promise.all([api<{connections:Connection[]}>('connections?brandId='+encodeURIComponent(brandId)),api<{deliveries:Delivery[]}>('deliveries?brandId='+encodeURIComponent(brandId))]);if(!alive.current||request!==listEpoch.current)return;setConnections(c.connections);setDeliveries(d.deliveries);setError('')}catch(e){if(alive.current&&request===listEpoch.current)setError(e instanceof Error?e.message:'Could not load connections.')}finally{if(alive.current&&request===listEpoch.current)setLoading(false)}}
  function open(next:View) {
    if (next && document.activeElement instanceof HTMLElement) trigger.current = document.activeElement
    epoch.current++
    setView(next); setBusy(false); setFormError(''); setConfirmed(false)
    setContentId(contents.find(c => ['Approved','Ready','Scheduled'].includes(c.status))?.id || '')
    setAccountChoice('0'); setMode('draft'); setAttachArtwork(false)
  }
  async function act(work:(valid:()=>boolean)=>Promise<void>, onError?: (cause: unknown) => void) {
    if (busy) return
    const current = epoch.current
    const valid = () => alive.current && current === epoch.current
    setBusy(true)
    try { await work(valid) }
    catch (cause) { if (valid()) {
      if (onError) onError(cause)
      else toast.error(cause instanceof Error ? cause.message : 'Request failed.')
    } }
    finally { if (valid()) setBusy(false) }
  }
  function clearCheck(id: string) {
    setAccounts(old => ({ ...old, [id]: [] }))
    setChecks(old => ({ ...old, [id]: undefined }))
  }
  async function test(connection:Connection) {
    if (busy) return
    const { id, provider } = connection
    const status = (value: Check) => setChecks(old => ({ ...old, [id]: value }))
    clearCheck(id)
    status({ state: 'checking', message: `Checking ${providers[provider].name} for channels…` })
    await act(async valid => {
      const result = await api<{ accounts: Account[] }>('connections/' + id + '/test', 'POST', { brandId })
      if (!valid()) return
      const channels = result.accounts || []
      setAccounts(old => ({ ...old, [id]: channels }))
      status({ state: 'ok', message: channels.length
        ? `${channels.length} ${channels.length === 1 ? 'channel' : 'channels'} found. You can choose a destination when you send content.`
        : `Connected. No supported channels were found. Add channels in ${providers[provider].name} and test again.` })
    }, cause => status({ state: 'error', message: checkError(cause, provider) }))
  }
  async function save(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!view || busy) return
    const current = view
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setFormError('')
    await act(async valid => {
      const config = Object.fromEntries(providers[current.provider].fields.map(([key]) => [key, values[key]]))
      await api('connections','POST',{id:current.connection?.id,version:current.connection?.version,brandId,provider:current.provider,name:values.name,...(values.token?{token:values.token}:{}),config})
      if (!valid()) return
      if (current.connection) clearCheck(current.connection.id)
      open(null)
      toast.success('Connection saved locally.')
      await load()
    }, cause => {
      const reason = cause instanceof Error ? cause.message : ''
      setFormError(/changed|conflict/i.test(reason) ? 'This connection changed. Close this form and refresh the list.'
        : 'Couldn’t save this connection. Check the name, key and any account IDs, then try again.')
    })
  }
  async function disconnect(connection: Connection) {
    setFormError('')
    await act(async valid => {
      await api('connections/' + connection.id, 'DELETE', { brandId, version: connection.version })
      if (!valid()) return
      clearCheck(connection.id)
      trigger.current = connectionsHeading.current
      open(null)
      await load()
      if (alive.current) toast.success('Connection removed.')
    }, () => setFormError('Couldn’t disconnect this connection. Refresh the list and try again.'))
  }
  const reviewed=contents.filter(c=>['Approved','Ready','Scheduled'].includes(c.status)),selected=reviewed.find(c=>c.id===contentId),connection=view?.connection,destinations=connection?accounts[connection.id]||[]:[]
  const artwork = connection?.provider === 'zernio' && mode === 'draft' ? safeImage(selected?.rendered) : undefined
  const includeArtwork = !!artwork && attachArtwork
  useEffect(()=>{setConfirmed(false);setAttachArtwork(false)},[selected?.id,selected?.version,mode])
  async function send(event:React.FormEvent<HTMLFormElement>){event.preventDefault();if(!connection||!selected||!confirmed)return;const values=Object.fromEntries(new FormData(event.currentTarget));const account=destinations[Number(accountChoice)];if(!account)return;const current=connection,item=selected;await act(async valid=>{const result=await api<{duplicate?:boolean;status:string;retryable?:boolean;error?:string}>('deliveries','POST',{connectionId:current.id,connectionVersion:current.version,contentVersion:item.version,brandId,contentId:item.id,accountId:account.id,platform:account.platform,mode,scheduledAt:values.scheduledAt?new Date(String(values.scheduledAt)).toISOString():undefined,mediaUrl:values.mediaUrl||undefined,attachArtwork:includeArtwork||undefined});if(!valid())return;
    if(result.retryable){setConfirmed(false);toast.error(result.error||'Artwork upload failed. No draft was sent.');await load();return}
    open(null);toast[result.status==='failed'||result.status==='uncertain'?'warning':'success'](result.duplicate?'Delivery already recorded. No duplicate sent.':result.status==='uncertain'?'Delivery uncertain. Check the platform before retrying.':result.status==='failed'?'Platform rejected delivery. Check history.':'Content sent to selected platform.');await load()})}
  const guide = view && providers[view.provider]
  const channelCheck = connection && checks[connection.id]

  return <div className="space-y-6">
    <header>
      <h1 className="text-2xl font-semibold tracking-tight">Connections</h1>
      <p className="mt-2 text-muted-foreground">Connect a social account to send a reviewed draft or schedule a post.</p>
    </header>

    <div className="grid gap-4 xl:grid-cols-3">
      {(Object.keys(providers) as Provider[]).map(id => <Card key={id} className="min-w-0">
        <CardHeader>
          <CardTitle><h2>{providers[id].name}</h2></CardTitle>
          <CardDescription>{providers[id].description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" disabled={busy} onClick={() => open({ mode: 'edit', provider: id })}>Connect {providers[id].name}</Button>
        </CardContent>
      </Card>)}
    </div>

    <section aria-labelledby="saved-connections" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="saved-connections" ref={connectionsHeading} tabIndex={-1} className="text-lg font-semibold wrap-anywhere">Connections for {brand?.name}</h2>
          <p className="text-sm text-muted-foreground">A connection test loads available channels without creating a post.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading || busy}><RefreshCw />Refresh</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loading && <p role="status" className="text-sm text-muted-foreground">Loading connections…</p>}
      {!loading && !connections.length && !error && <p className="rounded-lg border p-4 text-sm text-muted-foreground">No connections yet. Choose a provider above to add one.</p>}
      {connections.map(item => <Card key={item.id}>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-medium wrap-anywhere">{item.name}</h3>
            <p className="text-sm text-muted-foreground">{providers[item.provider].name}{checks[item.id] ? '' : ' · Channels haven’t been checked'}</p>
          </div>
          <ChannelCheck check={checks[item.id]} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={() => void test(item)}>Test & load channels</Button>
            <Button disabled={busy} onClick={() => open({ mode: 'send', provider: item.provider, connection: item })}><Send />Send content</Button>
            <Button variant="outline" disabled={busy} onClick={() => open({ mode: 'edit', provider: item.provider, connection: item })}>Edit</Button>
            <Button variant="ghost" size="icon" disabled={busy} aria-label={'Disconnect ' + item.name}
              onClick={() => open({ mode: 'disconnect', provider: item.provider, connection: item })}><Trash2 /></Button>
          </div>
        </CardContent>
      </Card>)}
    </section>

    <Card>
      <CardHeader>
        <CardTitle><h2>Delivery history</h2></CardTitle>
        <CardDescription>Check uncertain deliveries on the platform before retrying.</CardDescription>
      </CardHeader>
      <CardContent>{deliveries.length ? deliveries.slice(0, 20).map(delivery => <div key={delivery.id} className="space-y-2 border-b py-4 text-sm wrap-anywhere">
        <div className="flex flex-wrap justify-between gap-2">
          <strong>{contents.find(item => item.id === delivery.contentId)?.title || 'Removed creation'}</strong>
          <Badge variant="secondary">{delivery.status || delivery.state || 'Recorded'}</Badge>
        </div>
        <p className="text-muted-foreground">{delivery.provider} · {delivery.mode} · {new Date(delivery.updatedAt || delivery.createdAt).toLocaleString()}</p>
        <p className="text-xs text-muted-foreground">{delivery.platform} · account {delivery.accountId}{delivery.remoteId ? ' · Remote ID: ' + delivery.remoteId : ''}</p>
        {delivery.error && <p className="text-destructive">{delivery.error}</p>}
      </div>) : <p className="text-sm text-muted-foreground">No content sent for this business.</p>}</CardContent>
    </Card>

    <Dialog open={!!view} onOpenChange={value => { if (!value && !busy) open(null) }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" showCloseButton={!busy}
        onCloseAutoFocus={event => { event.preventDefault(); (trigger.current?.isConnected ? trigger.current : connectionsHeading.current)?.focus() }}>
        <DialogHeader className="pr-5">
          <DialogTitle className="wrap-anywhere">{view?.mode === 'edit' ? (connection ? 'Edit ' : 'Connect ') + guide?.name
            : view?.mode === 'disconnect' ? 'Disconnect ' + connection?.name + '?' : 'Send to ' + (guide?.name || 'platform')}</DialogTitle>
          <DialogDescription>{view?.mode === 'edit' ? 'Motif encrypts your credentials on this computer. You can test the connection after saving.'
            : view?.mode === 'disconnect' ? 'This removes the saved credentials from Motif. Existing drafts and scheduled posts stay on the platform.'
            : 'Choose a reviewed creation and a destination. Drafts go to the provider for review. Scheduled posts publish at the chosen time.'}</DialogDescription>
        </DialogHeader>

        {view?.mode === 'edit' && guide && <form className="space-y-4" onSubmit={save} onChange={() => setFormError('')}>
          <a href={guide.docs} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-sm text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
            {guide.name} API setup guide<ExternalLink aria-hidden="true" className="size-3" />
          </a>
          <div className="space-y-2">
            <Label htmlFor="connection-name">Connection name</Label>
            <Input id="connection-name" name="name" required maxLength={100} defaultValue={(connection?.name || guide.name + ' · ' + brand?.name).slice(0, 100)} disabled={busy} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="connection-token">{guide.tokenLabel}</Label>
            <Input id="connection-token" name="token" type="password" autoComplete="off" required={!connection}
              aria-describedby="connection-token-hint" placeholder={connection ? 'Leave blank to keep saved key' : undefined}
              maxLength={4096} disabled={busy} />
            <p id="connection-token-hint" className="text-xs text-muted-foreground">{guide.tokenHint}</p>
          </div>
          {guide.fields.map(([key, label, hint]) => <div className="space-y-2" key={key}>
            <Label htmlFor={'connection-' + key}>{label}</Label>
            <Input id={'connection-' + key} name={key} required autoComplete="off" aria-describedby={'hint-' + key}
              inputMode={view.provider === 'metricool' ? 'numeric' : undefined} pattern={view.provider === 'metricool' ? '[0-9]+' : undefined}
              defaultValue={connection?.config[key] || ''} disabled={busy} />
            <p id={'hint-' + key} className="text-xs text-muted-foreground">{hint}</p>
          </div>)}
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
          <Button disabled={busy}>{busy ? 'Saving…' : 'Save connection'}</Button>
        </form>}

        {view?.mode === 'disconnect' && connection && <>
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => open(null)}>Cancel</Button>
            <Button variant="destructive" disabled={busy} onClick={() => void disconnect(connection)}>{busy ? 'Disconnecting…' : 'Disconnect'}</Button>
          </div>
        </>}

        {view?.mode === 'send' && connection && (!destinations.length ? <div className="space-y-4">
          {!channelCheck && <p className="text-sm">Load destination channels before sending.</p>}
          <ChannelCheck check={channelCheck} />
          <Button disabled={busy} onClick={() => void test(connection)}>Test & load channels</Button>
        </div> : !reviewed.length ? <p className="text-sm text-muted-foreground">Approve and save a creation in your workspace before sending.</p>
          : <form onSubmit={send} className="space-y-4 [&_[data-slot=select-trigger]]:w-full">
            <div className="space-y-2">
              <Label htmlFor="send-content">Saved creation</Label>
              <FieldSelect id="send-content" value={contentId} onValueChange={value => { setContentId(value); setConfirmed(false) }} disabled={busy}>
                {reviewed.map(item => <FieldSelectItem key={item.id} value={item.id}>{item.title} · {item.channel}</FieldSelectItem>)}
              </FieldSelect>
            </div>
            {selected && <div className="max-h-48 overflow-auto rounded-lg border bg-muted/40 p-3 text-sm wrap-anywhere">
              <strong>{selected.headline}</strong>
              <p className="mt-2 whitespace-pre-wrap">{selected.body}</p>
              <p className="mt-2">{selected.cta}</p>
            </div>}
            <div className="space-y-2">
              <Label htmlFor="send-account">Destination channel</Label>
              <FieldSelect id="send-account" value={accountChoice} onValueChange={value => { setAccountChoice(value); setConfirmed(false) }} disabled={busy}>
                {destinations.map((account, index) => <FieldSelectItem key={account.id} value={index}>{account.name || account.username || account.id} · {account.platform}</FieldSelectItem>)}
              </FieldSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="send-mode">Action</Label>
              <FieldSelect id="send-mode" value={mode} onValueChange={value => { setMode(value); setConfirmed(false) }} disabled={busy}>
                <FieldSelectItem value="draft">Send draft for review</FieldSelectItem>
                <FieldSelectItem value="schedule">Schedule on platform</FieldSelectItem>
              </FieldSelect>
            </div>
            {mode === 'schedule' && <div className="space-y-2">
              <Label htmlFor="send-date">Schedule date and time</Label>
              <Input id="send-date" name="scheduledAt" type="datetime-local" required disabled={busy} onChange={() => setConfirmed(false)} />
            </div>}
            {connection.provider === 'metricool' ? <p className="text-xs text-muted-foreground">Metricool sends text only. Add artwork inside Metricool.</p>
              : <div className="space-y-3">
                {artwork && <>
                  <div className="flex items-start gap-3">
                    <Checkbox id="send-artwork" checked={includeArtwork} disabled={busy} onCheckedChange={value => { setAttachArtwork(value === true); setConfirmed(false) }} />
                    <Label htmlFor="send-artwork" className="leading-relaxed">Attach saved artwork</Label>
                  </div>
                  {includeArtwork && <>
                    <img src={artwork} alt="Artwork to send" className="max-h-40 max-w-full rounded-md border object-contain" />
                    <p className="text-xs text-muted-foreground">Motif will upload this image to Zernio when you send the draft.</p>
                  </>}
                </>}
                {!includeArtwork && <div className="space-y-2">
                  <Label htmlFor="send-media">Public artwork URL (optional)</Label>
                  <Input id="send-media" name="mediaUrl" type="url" placeholder="https://your-media-host.com/creative.png" disabled={busy} onChange={() => setConfirmed(false)} />
                  <p className="text-xs text-muted-foreground">Supply a public image URL or leave it blank for text only. Instagram drafts require an image.</p>
                </div>}
              </div>}
            <div className="flex items-start gap-3">
              <Checkbox id="send-confirm" checked={confirmed} onCheckedChange={value => setConfirmed(value === true)} disabled={busy} />
              <Label htmlFor="send-confirm" className="text-sm leading-relaxed">I reviewed this saved creation and destination. Send it to this external platform.</Label>
            </div>
            <Button disabled={busy || !confirmed || !selected}><Send />{busy ? 'Sending…' : mode === 'schedule' ? 'Schedule on platform' : 'Send draft to platform'}</Button>
          </form>)}
      </DialogContent>
    </Dialog>
  </div>
}
