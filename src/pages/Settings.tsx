import { useEffect, useRef, useState } from 'react'
import { Download, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldSelect, FieldSelectItem } from '@/components/field-select'
import { TextProviderFields, ProviderStatus, providerError, type ProviderCheck } from '@/components/text-provider-fields'
import { ImageProviderFields } from '@/components/image-provider-fields'
import { api, download } from '@/lib/api'
import { setLeaveGuard } from '@/lib/leave-guard'
import type { Settings as ProviderSettings } from '@/lib/types'
import { useWorkspace } from '@/lib/workspace'

const settingsKeys = ['textEndpoint', 'textModel', 'imageEndpoint', 'imageModel', 'textProvider', 'cliProfiles', 'imageProvider', 'unslothImageEndpoint', 'unslothImageModel', 'cloudflareAccountId', 'imageCredentials'] as const

function sameSettings(a: ProviderSettings, b: ProviderSettings) {
  return settingsKeys.every(key => JSON.stringify(a[key]) === JSON.stringify(b[key]))
}

export default function Settings() {
  const { data, refresh } = useWorkspace()
  const [settings, setSettings] = useState({ ...data.settings })
  const [busy, setBusy] = useState(false)
  const [theme, setTheme] = useState(localStorage.getItem('motif-theme') || 'system')
  const [conflict, setConflict] = useState(false)
  const [saveStatus, setSaveStatus] = useState<ProviderCheck | null>(null)
  const alive = useRef(true), serverSettings = useRef(data.settings), currentSettings = useRef(settings)
  currentSettings.current = settings

  useEffect(() => {
    const previous = serverSettings.current
    if (!sameSettings(previous, data.settings)) {
      if (sameSettings(currentSettings.current, previous) || sameSettings(currentSettings.current, data.settings)) {
        setSettings({ ...data.settings })
        setConflict(false)
      } else setConflict(true)
    }
    serverSettings.current = data.settings
  }, [data.settings])

  // Ask before in-app navigation drops unsaved provider settings; a save in flight finishes on its own.
  const dirty = !sameSettings(settings, data.settings)
  useEffect(() => {
    if (dirty && !busy) return setLeaveGuard(() => 'Leave Settings without saving your AI provider changes?')
  }, [dirty, busy])

  useEffect(() => {
    alive.current = true
    const sync = () => setTheme(localStorage.getItem('motif-theme') || 'system')
    window.addEventListener('motif-theme', sync)
    return () => { alive.current = false; window.removeEventListener('motif-theme', sync) }
  }, [])

  function appearance(value: string) {
    setTheme(value)
    localStorage.setItem('motif-theme', value)
    const dark = value === 'dark' || value === 'system' && matchMedia('(prefers-color-scheme: dark)').matches
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.documentElement.classList.toggle('dark', dark)
    dispatchEvent(new Event('motif-theme'))
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try { await action() }
    catch (error) { if (alive.current) toast.error(error instanceof Error ? error.message : 'Request failed.') }
    finally { if (alive.current) setBusy(false) }
  }

  async function save() {
    if (conflict) return
    let saved: ProviderSettings | undefined
    setSaveStatus(null)
    try {
      saved = await api<ProviderSettings>('settings', 'PUT', settings)
      if (alive.current) setSettings(saved)
      await refresh()
      if (alive.current) setSaveStatus({ state: 'ok', message: 'AI settings saved.' })
    } catch (error) {
      if (alive.current) setSaveStatus({
        state: 'error',
        message: saved ? 'AI settings were saved. Reload the workspace for the latest connection details.'
          : providerError(error, 'Couldn’t save your AI settings. Check the addresses and credentials, then try again.'),
      })
    }
  }

  async function importFile(file?: File) {
    if (!file) return
    if (file.size > 12_000_000) throw new Error('Backup exceeds 12 MB.')
    const backup = JSON.parse(await file.text())
    if (backup.format !== 'motif-local' || backup.version !== 1 || !Array.isArray(backup.brands) || !Array.isArray(backup.contents)
      || backup.brands.length > 100 || backup.contents.length > 1000) throw new Error('Invalid Motif backup.')
    if (!alive.current) return
    const result = await api<{ brands: number; imported: number }>('import', 'POST', backup)
    await refresh()
    if (alive.current) toast.success(`Imported ${result.brands} brand(s) and ${result.imported} creation(s).`)
  }

  function changeSettings(next: ProviderSettings) {
    setSettings(next)
    setSaveStatus(null)
  }

  return <div className="space-y-6">
    <header>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-2 text-muted-foreground">Manage AI, appearance and workspace backups.</p>
    </header>
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="font-medium">Appearance</h2><p className="text-sm text-muted-foreground">Saved in this browser.</p></div>
        <Label htmlFor="appearance" className="sr-only">Appearance</Label>
        <FieldSelect id="appearance" value={theme} onValueChange={appearance}>
          <FieldSelectItem value="system">Use system setting</FieldSelectItem>
          <FieldSelectItem value="light">Light</FieldSelectItem>
          <FieldSelectItem value="dark">Dark</FieldSelectItem>
        </FieldSelect>
      </CardContent>
    </Card>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle><h2>AI providers</h2></CardTitle>
          <CardDescription>Set up a writing app or an image provider when you need one. Templates work without AI.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={event => { event.preventDefault(); void run(save) }}>
            <TextProviderFields settings={settings} onChange={changeSettings} disabled={busy} />
            <ImageProviderFields settings={settings} onChange={changeSettings} credentialStatus={data.imageCredentials} disabled={busy} />
            {conflict && <Alert><AlertDescription>
              Settings changed while you were editing. Load the saved settings before making more changes.
              <Button type="button" variant="outline" size="sm" onClick={() => { changeSettings({ ...data.settings }); setConflict(false) }}>Load saved settings</Button>
            </AlertDescription></Alert>}
            <Button disabled={busy || conflict}><Save />{busy ? 'Working…' : 'Save settings'}</Button>
            <ProviderStatus result={saveStatus} />
          </form>
        </CardContent>
      </Card>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle><h2>Workspace backup</h2></CardTitle>
            <CardDescription>Export all brands, creations and model settings. Import adds copies and keeps your current settings.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button variant="outline" className="h-auto max-w-full whitespace-normal" disabled={busy} onClick={() => void run(async () => {
              const backup = await api('export')
              if (alive.current) download('motif-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(backup, null, 2), 'application/json')
            })}><Download />Download workspace backup</Button>
            <div className="space-y-2">
              <Label htmlFor="backup-import">Import workspace backup</Label>
              <Input id="backup-import" type="file" accept="application/json,.json" disabled={busy} onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                void run(() => importFile(file))
              }} />
              <p className="text-xs text-muted-foreground">Up to 12 MB, 100 brands and 1,000 creations.</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle><h2>Where your data goes</h2></CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Motif saves brands, creations and settings on this computer. Backups exclude provider and connector API keys.</p>
            <p>Writing apps and Cloudflare may use cloud services. Website scans and platform connections make external requests when you use them.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  </div>
}
