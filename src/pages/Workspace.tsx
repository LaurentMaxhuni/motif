import { useRef, useState } from 'react'
import { Download, FolderClosed, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import CreationCard from '@/components/creation-card'
import { useWorkspace } from '@/lib/workspace'
import { statuses } from '@/lib/types'
import { download,slug } from '@/lib/api'

export default function Workspace(){
  const {contents,brand,navigate}=useWorkspace(),[query,setQuery]=useState(''),[filter,setFilter]=useState('All')
  const searchInput = useRef<HTMLInputElement>(null)
  const search = query.trim().toLowerCase()
  const items=contents.filter(c=>(filter==='All'||c.status===filter)&&`${c.title} ${c.headline} ${c.body}`.toLowerCase().includes(search))
  function csv(){const safe=(value:unknown)=>{let s=String(value||'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};download(slug(brand?.name||'motif')+'-content.csv','\ufeff'+[['Title','Type','Channel','Status','Scheduled at','Headline','Body','CTA','Source'],...contents.map(c=>[c.title,c.kind,c.channel,c.status,c.scheduledAt,c.headline,c.body,c.cta,c.source])].map(row=>row.map(safe).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Workspace</h1>
        <p className="mt-2 text-muted-foreground">Review drafts, approve creations, and export your work.</p>
      </div>
      {contents.length > 0 && <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={csv}><Download/>Export CSV</Button>
        <Button onClick={()=>navigate('studio')}><Plus/>Create</Button>
      </div>}
    </header>
    {contents.length === 0 ? <Card className="items-center gap-4 px-5 py-10 text-center shadow-none sm:py-16">
      <span className="grid size-11 place-items-center rounded-lg border bg-muted"><FolderClosed className="size-5" aria-hidden="true"/></span>
      <div>
        <h2 className="text-xl font-semibold">No creations yet</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">Write a brief in Creative studio. Your drafts will appear here for review.</p>
      </div>
      <Button onClick={()=>navigate('studio')}><Plus/>Create your first draft</Button>
    </Card> : <>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
        {[
          ['Creations', contents.length],
          ['To review', contents.filter(c=>c.status==='Draft').length],
          ['Approved', contents.filter(c=>c.status==='Approved').length],
          ['On the calendar', contents.filter(c=>['Scheduled','Ready'].includes(c.status)).length],
        ].map(([label, count]) => <div key={label} className="flex flex-col gap-1 bg-card px-4 py-3 sm:px-5">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="order-first text-2xl font-semibold tabular-nums">{count}</dd>
        </div>)}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" spacing={1} value={filter} onValueChange={value=>{if(value)setFilter(value)}} aria-label="Content status filter" className="max-w-full flex-wrap justify-start">
          {['All',...statuses].map(status=><ToggleGroupItem key={status} value={status} className="rounded-md text-muted-foreground data-[state=on]:bg-accent data-[state=on]:font-semibold data-[state=on]:text-foreground">{status}</ToggleGroupItem>)}
        </ToggleGroup>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden="true"/>
          <Input ref={searchInput} type="search" aria-label="Search creations" placeholder="Search creations…" className="pl-9" value={query} onChange={e=>setQuery(e.target.value)}/>
        </div>
      </div>
      <p role="status" className="sr-only">{items.length} {items.length === 1 ? 'creation' : 'creations'} found</p>
      {items.length ? <div className="grid gap-4 sm:grid-cols-2 lg:gap-5 xl:grid-cols-3">
        {items.map(item=><CreationCard key={item.id} item={item}/>)}
      </div> : <Card className="items-center gap-3 px-5 py-10 text-center shadow-none">
        <h2 className="font-semibold">No matching creations</h2>
        <Button variant="outline" onClick={()=>{setQuery('');setFilter('All');searchInput.current?.focus()}}>Clear filters</Button>
      </Card>}
    </>}
  </div>
}
