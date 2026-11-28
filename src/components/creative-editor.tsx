import { useEffect,useRef,useState,type FormEvent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Check, Copy, Download, History, Loader2, Save, PenLine, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert,AlertDescription } from '@/components/ui/alert'
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog'
import { AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel } from '@/components/ui/alert-dialog'
import { FieldSelect,FieldSelectItem } from '@/components/field-select'
import { api,download,slug,localDateTime } from '@/lib/api'
import { creativeError, missingCreativeProviders } from '@/lib/generation'
import { sizeLabel, squareSize } from '@/lib/creative-size'
import { channels,statuses,type Content,type CreativeReview } from '@/lib/types'
import { useWorkspace } from '@/lib/workspace'
import CreativePreview from './creative-preview'
import { CreativeHistory } from './creative-history'
import { CreationStatusBadge } from './creation-card'

type EditorProps = { item: Content; onClose: () => void; onRestoreFocus: () => void }

export default function CreativeEditor(props:EditorProps){
  const {brand}=useWorkspace()
  return brand?.id===props.item.brandId?<EditorSession key={`${props.item.id}:${props.item.version}:${brand.id}`} {...props}/>:null
}

function CreativeReviewPanel({review}:{review:CreativeReview}){
  const passed=review.score!==undefined&&review.issues.length===0
  return <section aria-label="Creative rationale and quality check" className="space-y-2 rounded-xl border bg-background p-5 text-sm">
    {review.concept&&<p><span className="font-medium">Concept</span><span className="text-muted-foreground"> · {review.concept}</span></p>}
    {review.score!==undefined&&<p className="flex flex-wrap items-center gap-2"><span className="font-medium">Quality check</span><Badge variant={review.score>=80?'secondary':'outline'}>{review.score}/100</Badge>{passed&&<span className="text-muted-foreground">No layout, legibility or hierarchy issues found.</span>}</p>}
    {review.issues.length>0&&<ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">{review.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
  </section>
}

function EditorSession({item,onClose,onRestoreFocus}:EditorProps){
  const {brand,data,refresh}=useWorkspace()
  const [draft,setDraft]=useState<Content>(item),[previous,setPrevious]=useState<Content|null>(null),[instruction,setInstruction]=useState(''),[regenerate,setRegenerate]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[status,setStatus]=useState(''),[confirm,setConfirm]=useState<'delete'|'duplicate'|'discard'|null>(null)
  const [saved,setSaved]=useState(item)
  const revisionSetup = missingCreativeProviders(data, regenerate || !draft.image ? 'hybrid' : 'ai')
  const live=useRef(true),locked=useRef(false)
  const dialogTitle = useRef<HTMLHeadingElement>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [restoreVersion, setRestoreVersion] = useState<number | null>(null)
  useEffect(()=>{live.current=true;return()=>{live.current=false}},[])
  function close(){live.current=false;onClose()}
  // Escape, an outside click and the close button all ask before unsaved edits are dropped.
  function requestClose(){if(draft!==saved)openConfirm('discard');else close()}
  // The confirmations have no trigger element, so remember what to return focus to.
  const confirmReturn=useRef<HTMLElement|null>(null)
  function openConfirm(kind:'delete'|'duplicate'|'discard'){confirmReturn.current=document.activeElement instanceof HTMLElement?document.activeElement:null;setConfirm(kind)}
  function update<K extends keyof Content>(key:K,value:Content[K]){setDraft(current=>({...current,[key]:value}))}
  async function run(label:string,operation:()=>Promise<void>){if(locked.current)return;locked.current=true;setBusy(label);setError('');try{await operation()}catch(e){if(live.current)setError(creativeError(e,'Motif couldn’t complete this action. Try again.'))}finally{locked.current=false;if(live.current)setBusy('')}}
  function revise(e:FormEvent){e.preventDefault();if(!instruction.trim()||revisionSetup)return;void run('Revising',async()=>{const result=await api<{item:Content}>('revise','POST',{...draft,instruction:instruction.trim(),regenerateArtwork:regenerate});if(!live.current)return;setPrevious(draft);setDraft(result.item);setInstruction('');setRegenerate(false);setStatus('Revision ready to review.')})}
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const approve = submitter instanceof HTMLButtonElement && submitter.value === 'approve'
    const next = approve ? { ...draft, status: 'Approved' } : draft
    void run('Saving', async () => {
      await api('contents/' + draft.id, 'PUT', next)
      await refresh()
      if (!live.current) return
      toast.success(next.status === 'Approved' && saved.status !== 'Approved' ? 'Creation approved and saved.' : 'Creation saved.')
      close()
    })
  }
  function restore() {
    if (restoreVersion === null) return
    void run('Restoring', async () => {
      const { item } = await api<{ item: Content }>(
        'contents/' + draft.id + '/versions/' + restoreVersion + '/restore',
        'POST',
        { version: draft.version },
      )
      if (live.current) {
        setDraft(item)
        setSaved(item)
        setPrevious(null)
        setInstruction('')
        setRegenerate(false)
        setRestoreVersion(null)
        setHistoryOpen(false)
        setStatus('Version restored and saved as a draft.')
      }
      await refresh()
    })
  }
  async function exportCreative(png:boolean){await run('Exporting',async()=>{
    const name=slug(draft.title)
    if(draft.design){const result=await api<{document:string,rendered:string}>('compose','POST',draft);if(!live.current)return;if(!png){download(name+'.html',result.document,'text/html');return}const bytes=Uint8Array.from(atob(result.rendered.split(',')[1]),c=>c.charCodeAt(0));download(name+'.png',bytes,'image/png');return}
    const svg=renderToStaticMarkup(<CreativePreview item={draft} brand={brand}/>)
    if(!png){download(name+'.svg',svg,'image/svg+xml');return}
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
    try{const image=new Image();await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('Could not render creative. Download SVG instead.'));image.src=url});if(!live.current)return;const canvas=document.createElement('canvas');canvas.width=canvas.height=1080;const context=canvas.getContext('2d');if(!context)throw new Error('PNG export unavailable. Download SVG instead.');context.drawImage(image,0,0,1080,1080);const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('PNG export failed.');if(live.current)download(name+'.png',blob,'image/png')}finally{URL.revokeObjectURL(url)}
  })}
  function confirmAction(){void run(confirm==='delete'?'Deleting':'Duplicating',async()=>{if(confirm==='delete')await api('contents/'+draft.id,'DELETE',{version:draft.version});else await api('contents','POST',{...draft,title:draft.title+' (copy)',status:'Draft',scheduledAt:''});await refresh();if(!live.current)return;toast.success(confirm==='delete'?'Creation deleted.':'Copy added to workspace.');close()})}
  return <Dialog open onOpenChange={open => { if (!open) requestClose() }}>
    <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-clip p-0 sm:max-w-6xl"
      onOpenAutoFocus={event => { event.preventDefault(); dialogTitle.current?.focus() }}
      onCloseAutoFocus={event => { event.preventDefault(); onRestoreFocus() }}
    >
      <DialogHeader className="shrink-0 border-b px-4 py-4 pr-12 text-left sm:px-6 sm:pr-12">
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle ref={dialogTitle} tabIndex={-1} className="outline-none">Review creation</DialogTitle>
          <CreationStatusBadge status={draft.status}/>
        </div>
        <DialogDescription className="wrap-anywhere">{draft.title} · {draft.kind}</DialogDescription>
      </DialogHeader>

      <div className="grid min-h-0 min-w-0 overflow-y-auto overscroll-contain lg:grid-cols-[1.05fr_1fr]">
        <div className="min-w-0 space-y-4 bg-muted/35 p-4 sm:p-6">
          <div className="overflow-hidden rounded-lg border bg-background"><CreativePreview item={draft} brand={brand}/></div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{sizeLabel(draft.size ?? squareSize)} · {draft.source}</span>
            <div className="flex flex-wrap gap-2" aria-label="Export formats" role="group">
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void exportCreative(true)}><Download/>PNG</Button>
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void exportCreative(false)}>{draft.design ? 'HTML' : 'SVG'}</Button>
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => download(slug(draft.title)+'.md',`${draft.headline}\n\n${draft.subhead ? draft.subhead+'\n\n' : ''}${draft.body}\n\n${draft.cta}`,'text/markdown')}>Download copy</Button>
            </div>
          </div>
          <section aria-label="Generated copy" className="space-y-2 rounded-lg border bg-background p-4 [overflow-wrap:anywhere]">
            <h2 className="text-xs font-medium text-muted-foreground">Generated copy</h2>
            <h3 className="text-lg font-semibold">{draft.headline}</h3>
            {draft.subhead && <p>{draft.subhead}</p>}
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{draft.body}</p>
            <p className="text-sm font-medium">{draft.cta}</p>
          </section>
          {draft.review && <CreativeReviewPanel review={draft.review}/>}
        </div>

        <div className="min-w-0 space-y-5 p-4 sm:p-6">
          <form id="revision-form" onSubmit={revise} className="space-y-4" aria-busy={busy==='Revising'}>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">Revise with AI</h2>
              <p className="text-sm text-muted-foreground">Describe changes to the design or copy, then review the new preview.</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="revision-instruction">Describe your changes</Label>
              <Textarea id="revision-instruction" name="instruction" rows={3} maxLength={4000} required disabled={!!busy} value={instruction} onChange={event => setInstruction(event.target.value)} placeholder="Make the headline shorter and give the product more space."/>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox id="regenerate-artwork" name="regenerateArtwork" aria-describedby="revision-artwork-help" disabled={!!busy} checked={regenerate} onCheckedChange={checked => setRegenerate(checked===true)}/>
                <Label htmlFor="regenerate-artwork">Generate new artwork</Label>
              </div>
              <p id="revision-artwork-help" className="text-xs text-muted-foreground">{draft.image ? 'Leave unchecked to keep the current artwork.' : 'The first AI revision adds artwork to this creation.'}</p>
            </div>
            {revisionSetup && <p id="revision-provider-help" className="text-sm text-muted-foreground">Configure AI providers in Settings to revise this creation.</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" type="submit" disabled={!!busy || !!revisionSetup || !instruction.trim()} aria-describedby={revisionSetup ? 'revision-provider-help' : undefined}>
                {busy==='Revising' ? <Loader2 className="motion-safe:animate-spin"/> : <PenLine/>}Revise with AI
              </Button>
              {previous && <Button variant="outline" type="button" disabled={!!busy} onClick={() => { setDraft(previous); setPrevious(null); setStatus('Previous preview restored.'); setError('') }}>
                <Undo2/>Undo revision
              </Button>}
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={!!busy} aria-expanded={historyOpen} aria-controls={historyOpen ? 'creative-version-history' : undefined} onClick={() => setHistoryOpen(open => !open)}>
              <History/>Version history
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={!!busy} onClick={() => openConfirm('duplicate')}><Copy/>Duplicate</Button>
            <Button type="button" variant="ghost" size="icon-sm" disabled={!!busy} aria-label="Delete creation" onClick={() => openConfirm('delete')}><Trash2 className="text-destructive"/></Button>
          </div>
          {historyOpen && <CreativeHistory key={draft.version} id={draft.id} currentVersion={draft.version} brand={brand} disabled={!!busy} onRestore={setRestoreVersion}/>}

          <form id="editor-form" onSubmit={save} className="space-y-4 border-t pt-5">
            <h2 className="text-lg font-semibold tracking-tight">Creation details</h2>
            <div className="space-y-2">
              <Label htmlFor="creative-title">Internal title</Label>
              <Input id="creative-title" name="title" value={draft.title} onChange={event => update('title',event.target.value)} required maxLength={300} disabled={!!busy}/>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="creative-channel">Channel</Label>
                <FieldSelect id="creative-channel" name="channel" className="w-full" value={draft.channel} onValueChange={value => update('channel',value)} disabled={!!busy}>
                  {channels.map(channel => <FieldSelectItem key={channel}>{channel}</FieldSelectItem>)}
                </FieldSelect>
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="creative-status">Status</Label>
                <FieldSelect id="creative-status" name="status" className="w-full" value={draft.status} onValueChange={value => update('status',value)} disabled={!!busy}>
                  {statuses.map(status => <FieldSelectItem key={status}>{status}</FieldSelectItem>)}
                </FieldSelect>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="creative-date">Calendar date &amp; time</Label>
              <Input id="creative-date" name="scheduledAt" type="datetime-local" value={draft.scheduledAt ? localDateTime(draft.scheduledAt) : ''} onChange={event => {
                const value = event.target.value
                update('scheduledAt', value ? new Date(value).toISOString() : '')
              }} disabled={!!busy}/>
            </div>
            <div className="space-y-2">
              <Label htmlFor="creative-notes">Internal notes</Label>
              <Textarea id="creative-notes" name="notes" rows={2} value={draft.notes} onChange={event => update('notes',event.target.value)} maxLength={4000} disabled={!!busy}/>
            </div>
          </form>
        </div>
      </div>

      <div className="shrink-0 space-y-2 border-t bg-background px-4 py-3 sm:px-6">
        {error && !confirm && restoreVersion === null && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" aria-live="polite" className="min-w-0 text-xs text-muted-foreground">
            {busy ? `${busy}…` : [status, draft !== saved ? 'Unsaved changes.' : ''].filter(Boolean).join(' ')}
          </p>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button form="editor-form" type="submit" variant={draft.status === 'Draft' ? 'outline' : 'default'} disabled={!!busy}>
              {busy === 'Saving' ? <Loader2 className="motion-safe:animate-spin"/> : <Save/>}Save creation
            </Button>
            {draft.status === 'Draft' && <Button form="editor-form" type="submit" value="approve" disabled={!!busy}><Check/>Approve &amp; save</Button>}
          </div>
        </div>
      </div>

      <AlertDialog open={confirm!==null} onOpenChange={open => { if (!open && !busy) setConfirm(null) }}>
        <AlertDialogContent onCloseAutoFocus={event => { const target = confirmReturn.current; if (target?.isConnected) { event.preventDefault(); target.focus() } }}>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm==='delete' ? 'Delete this creation?' : confirm==='discard' ? 'Discard unsaved changes?' : 'Duplicate this creation?'}</AlertDialogTitle>
            <AlertDialogDescription>{confirm==='delete' ? 'This removes the saved creation from your workspace.' : confirm==='discard' ? 'Your edits to this creation haven’t been saved. Closing now loses them.' : 'Add a copy of this preview to your workspace as an unscheduled draft.'}</AlertDialogDescription>
          </AlertDialogHeader>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!busy}>{confirm==='discard' ? 'Keep editing' : 'Cancel'}</AlertDialogCancel>
            {confirm==='discard' ? <Button variant="destructive" onClick={close}>Discard changes</Button> : <Button variant={confirm==='delete' ? 'destructive' : 'default'} onClick={confirmAction} disabled={!!busy}>{busy && <Loader2 className="motion-safe:animate-spin"/>}{confirm==='delete' ? 'Delete creation' : 'Create copy'}</Button>}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    <AlertDialog open={restoreVersion !== null} onOpenChange={open => { if (!open && !busy) setRestoreVersion(null) }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Restore version {restoreVersion}?</AlertDialogTitle>
          <AlertDialogDescription>Motif will save this version as a new draft and clear its calendar date. The current saved version will remain in history. Unsaved edits will be discarded.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={!!busy}>Cancel</AlertDialogCancel>
          <Button disabled={!!busy} onClick={restore}>{busy === 'Restoring' ? 'Restoring…' : 'Restore version'}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </DialogContent></Dialog>
}
