import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { AudioLines, CalendarDays, ChevronDown, Fingerprint, FolderClosed, LayoutGrid, Link2, MessageSquare, Monitor, Moon, Plus, Settings as SettingsIcon, ShieldCheck, Sun, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { confirmLeave } from '@/lib/leave-guard'
import { FieldSelect, FieldSelectItem } from '@/components/field-select'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { WorkspaceContext } from '@/lib/workspace'
import { api } from '@/lib/api'
import { useTheme, type Theme } from '@/lib/theme'
import { useGeneration } from '@/hooks/use-generation'
import { GenerationIndicator } from '@/components/generation-indicator'
import type { GenerationJob } from '@/lib/generation'
import type { Content, Page, Snapshot } from '@/lib/types'
const Studio=lazy(()=>import('@/pages/Studio'))
const Workspace=lazy(()=>import('@/pages/Workspace'))
const Calendar=lazy(()=>import('@/pages/Calendar'))
const Brand=lazy(()=>import('@/pages/Brand'))
const Connections=lazy(()=>import('@/pages/Connections'))
const Assistant=lazy(()=>import('@/pages/Assistant'))
const Activity=lazy(()=>import('@/pages/Activity'))
const Settings=lazy(()=>import('@/pages/Settings'))
const Onboarding=lazy(()=>import('@/pages/Onboarding'))
const CreativeEditor=lazy(()=>import('@/components/creative-editor'))

const navigation = [
  {id:'studio',icon:LayoutGrid}, {id:'workspace',icon:FolderClosed}, {id:'calendar',icon:CalendarDays},
  {id:'brand',icon:Fingerprint}, {id:'connections',icon:Link2}, {id:'chat',icon:MessageSquare},
] as const
const pageLabels: Record<Page, string> = {
  studio: 'Creative studio', workspace: 'Workspace', calendar: 'Calendar', brand: 'Brand DNA',
  connections: 'Connections', chat: 'Assistant', analytics: 'Activity', settings: 'Settings',
  onboarding: 'Set up your business',
}

export default function App() {
  const [data,setData] = useState<Snapshot|null>(null), [error,setError] = useState(''), [page,setPage] = useState<Page>('studio')
  const [brandId,setBrandId] = useState(localStorage.getItem('motif-brand') || ''), [editing,setEditing] = useState<{item:Content;key:number}|null>(null)
  const [onboardingKey,setOnboardingKey]=useState(0),[weekPlanRequested,setWeekPlanRequested]=useState(false)
  const clearWeekPlan=useCallback(()=>setWeekPlanRequested(false),[])
  const editorKey=useRef(0), refreshEpoch=useRef(0), initialized=useRef(false)
  const editorOpener=useRef<HTMLElement|null>(null)
  const refresh = useCallback(async() => {
    const epoch=++refreshEpoch.current; const snapshot=await api<Snapshot>('state')
    if (epoch!==refreshEpoch.current) return
    setData(snapshot)
    setBrandId(current => snapshot.brands.some(b=>b.id===current) ? current : snapshot.brands[0]?.id || '')
    if (!initialized.current) { initialized.current=true; if (!snapshot.workspace.onboardingCompleted) setPage('onboarding') }
  }, [])
  useEffect(()=>{void refresh().catch(e=>setError(e.message))},[refresh])
  const loaded = data !== null
  useEffect(() => {
    if (!loaded) return
    document.title = `${pageLabels[page]} · Motif`
  }, [loaded, page])
  const brand=data?.brands.find(b=>b.id===brandId)
  const generation=useGeneration(brand?.id,refresh)
  // `prepare` runs only once leaving is confirmed, so a cancelled prompt changes nothing.
  const navigate=(next:Page,prepare?:()=>void)=>{
    if(next!==page&&!confirmLeave())return
    prepare?.()
    setEditing(null)
    if(next!=='studio')setWeekPlanRequested(false)
    if(next!==page) window.scrollTo(0,0)
    setPage(next)
  }
  const selectBrand=(id:string)=>{if(id!==brandId&&!confirmLeave())return;setEditing(null);setBrandId(id);localStorage.setItem('motif-brand',id)}
  const addBrand=()=>navigate('onboarding',()=>{localStorage.removeItem('motif-onboarding');setOnboardingKey(key=>key+1)})
  if(error)return <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6"><h1 className="text-2xl font-semibold">Couldn’t open your workspace</h1><p className="text-sm text-muted-foreground">{error}</p><Button onClick={()=>location.reload()}>Try again</Button></div>
  if(!data)return <div className="grid min-h-screen gap-8 p-4 md:grid-cols-[240px_minmax(0,1fr)] md:p-8"><Skeleton className="hidden h-full md:block"/><div className="space-y-6"><Skeleton className="h-12 w-56 max-w-full"/><Skeleton className="h-64 w-full"/><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0,1,2].map(i=><Skeleton key={i} className="h-64"/>)}</div><span className="sr-only" role="status">Loading workspace</span></div></div>
  const contents=data.contents.filter(c=>c.brandId===brand?.id)
  const pages={studio:Studio,workspace:Workspace,calendar:Calendar,brand:Brand,connections:Connections,chat:Assistant,analytics:Activity,settings:Settings,onboarding:Onboarding}
  const CurrentPage=pages[page]
  function edit(item: Content) {
    editorOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setEditing({ item, key: ++editorKey.current })
  }
  function restoreEditorFocus() {
    const opener = editorOpener.current
    if (opener?.isConnected) opener.focus()
    else document.getElementById('main')?.focus()
  }
  return <WorkspaceContext.Provider value={{data,brand,contents,refresh,generation,page,navigate,selectBrand,edit,addBrand,weekPlanRequested,clearWeekPlan,planWeek:()=>navigate('studio',()=>setWeekPlanRequested(true))}}><TooltipProvider><SidebarProvider><Shell data={data} page={page} brandId={brandId} selectBrand={selectBrand} navigate={navigate} addBrand={addBrand} generationJob={generation.job} draftCount={contents.filter(c=>c.status==='Draft').length}>
    {brand||page==='settings'||page==='onboarding'?<Suspense fallback={<div className="space-y-5" role="status" aria-label="Loading page"><Skeleton className="h-10 w-64 max-w-full"/><Skeleton className="h-80 w-full"/></div>}><CurrentPage key={page==='onboarding'?'onboarding:'+onboardingKey:brandId+page}/></Suspense>:<div className="flex min-h-[65vh] flex-col items-center justify-center gap-4 text-center"><Fingerprint className="size-10 text-muted-foreground"/><h1 className="text-2xl font-semibold">Add your brand to get started</h1><p className="max-w-sm text-sm text-muted-foreground">Add a business name and a short description to make your first draft.</p><Button onClick={addBrand}><Plus/>Add your brand</Button></div>}
  </Shell>{editing&&editing.item.brandId===brand?.id&&<Suspense fallback={<div role="status" className="fixed bottom-5 right-5 rounded-md border bg-background px-4 py-3 text-sm shadow">Opening creation…</div>}><CreativeEditor key={editing.key} item={editing.item} onClose={()=>setEditing(null)} onRestoreFocus={restoreEditorFocus}/></Suspense>}<Toaster richColors closeButton position="bottom-right"/></SidebarProvider></TooltipProvider></WorkspaceContext.Provider>
}

function Shell({ data, page, brandId, selectBrand, navigate, addBrand, generationJob, draftCount, children }: {
  data: Snapshot
  page: Page
  brandId: string
  selectBrand: (id: string) => void
  navigate: (page: Page) => void
  addBrand: () => void
  generationJob?: GenerationJob | null
  draftCount: number
  children: React.ReactNode
}) {
  const { isMobile, open, openMobile, setOpenMobile } = useSidebar()
  const { theme, setTheme } = useTheme()
  const brand = data.brands.find(b => b.id === brandId)
  const go = (next: Page) => { navigate(next); setOpenMobile(false) }
  const startBrand = () => { addBrand(); setOpenMobile(false) }
  const firstRun = page === 'onboarding' && !data.brands.length && !data.workspace.onboardingCompleted
  const navClass = 'h-10 gap-3 px-3 text-[13px] focus-visible:ring-sidebar-ring data-[active=true]:bg-sidebar-accent data-[active=true]:font-semibold'

  return <>
    <a href="#main" className="sr-only fixed left-4 top-4 z-50 rounded-md bg-background p-3 shadow focus:not-sr-only">Skip to content</a>
    {!firstRun && <Sidebar variant="sidebar" inert={!isMobile && !open ? true : undefined}>
      <SidebarHeader className="gap-5 px-4 py-5">
        <Button variant="ghost" onClick={() => go('studio')} className="h-auto w-fit gap-2.5 px-1 py-1 text-xl font-semibold tracking-tight" aria-label="Motif home">
          <span className="grid size-8 place-items-center rounded-lg bg-foreground text-background"><AudioLines className="size-5" strokeWidth={2.5}/></span>
          motif
        </Button>
        <div className="flex min-w-0 items-center gap-2 rounded-lg border bg-background p-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-violet-100 font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200" aria-hidden="true">{brand?.name[0] || 'M'}</span>
          <div className="min-w-0 flex-1">
            <span className="block px-1 text-xs text-muted-foreground">Your brand</span>
            <FieldSelect className="w-full min-w-0 border-0 bg-transparent px-1 py-0 text-xs font-medium data-[size=default]:h-6 dark:bg-transparent" aria-label="Active brand" placeholder="No brand yet" disabled={!data.brands.length} value={brandId} onValueChange={value => { selectBrand(value); setOpenMobile(false) }}>
              {data.brands.map(brand => <FieldSelectItem key={brand.id} value={brand.id}>{brand.name}</FieldSelectItem>)}
            </FieldSelect>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-3">
        <nav aria-label="Workspace navigation">
          <SidebarGroup className="px-0">
            <SidebarGroupLabel className="px-3 text-xs text-muted-foreground">Workspace</SidebarGroupLabel>
            <SidebarMenu className="gap-1">
              {navigation.map(({id, icon: Icon}) => <SidebarMenuItem key={id}>
                <SidebarMenuButton isActive={page===id} aria-current={page===id ? 'page' : undefined} onClick={() => go(id)} className={navClass}>
                  <Icon className="text-muted-foreground"/><span>{pageLabels[id]}</span>
                </SidebarMenuButton>
                {id==='workspace' && draftCount > 0 && <SidebarMenuBadge className="right-3 top-2.5 bg-background text-xs text-muted-foreground" aria-label={`${draftCount} drafts`}>{draftCount}</SidebarMenuBadge>}
              </SidebarMenuItem>)}
            </SidebarMenu>
          </SidebarGroup>
        </nav>
      </SidebarContent>
      <SidebarFooter className="gap-4 px-3 pb-5">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem><SidebarMenuButton isActive={page==='analytics'} aria-current={page==='analytics' ? 'page' : undefined} onClick={() => go('analytics')} className={navClass}><TrendingUp/><span>Activity</span></SidebarMenuButton></SidebarMenuItem>
          <SidebarMenuItem><SidebarMenuButton isActive={page==='settings'} aria-current={page==='settings' ? 'page' : undefined} onClick={() => go('settings')} className={navClass}><SettingsIcon/><span>Settings</span></SidebarMenuButton></SidebarMenuItem>
        </SidebarMenu>
        <Separator/>
        <div className="flex items-center justify-between gap-2 px-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-2"><ShieldCheck className="size-4"/>Saved on this computer</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Workspace actions"><ChevronDown/></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={startBrand}><Plus/>Add brand</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go('settings')}><SettingsIcon/>Settings &amp; backup</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </SidebarFooter>
    </Sidebar>}
    <SidebarInset className="min-w-0">
      {!firstRun && <header className="flex min-h-15 shrink-0 items-center justify-between gap-2 border-b px-4 md:px-8 lg:px-10">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <SidebarTrigger className="-ml-1 size-9 focus-visible:ring-ring" aria-expanded={isMobile ? openMobile : open}/>
          <Separator orientation="vertical" className="hidden h-4 sm:block"/>
          <span className="truncate text-sm font-medium">{pageLabels[page]}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <GenerationIndicator job={generationJob} navigate={go}/>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Theme: ${theme}. Change appearance`}><Sun className="size-4 dark:hidden"/><Moon className="hidden size-4 dark:block"/></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Appearance</DropdownMenuLabel><DropdownMenuSeparator/>
              {(['light','dark','system'] as Theme[]).map(option => <DropdownMenuItem key={option} onSelect={() => setTheme(option)}>{option==='light'?<Sun/>:option==='dark'?<Moon/>:<Monitor/>}{option[0].toUpperCase()+option.slice(1)}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" onClick={startBrand}><Plus className="size-3.5"/><span className="hidden sm:inline">Add brand</span><span className="sm:hidden">Brand</span></Button>
        </div>
      </header>}
      <main id="main" tabIndex={-1} className={firstRun ? 'w-full flex-1 outline-none' : 'mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 outline-none md:px-8 md:py-8 lg:px-10'}>
        {children}
      </main>
    </SidebarInset>
  </>
}
