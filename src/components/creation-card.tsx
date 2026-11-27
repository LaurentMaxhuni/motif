import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useWorkspace } from '@/lib/workspace'
import type { Content } from '@/lib/types'
import { CreativePreview } from './creative-preview'

const statusColors: Record<Content['status'], string> = {
  Draft: 'bg-muted text-foreground',
  Approved: 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-200',
  Scheduled: 'bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-200',
  Ready: 'bg-violet-100 text-violet-950 dark:bg-violet-950 dark:text-violet-200',
}

export function CreationStatusBadge({ status }: { status: Content['status'] }) {
  return <Badge variant="secondary" className={statusColors[status]}>{status}</Badge>
}

export function CreationCard({item}:{item:Content}) {
  const {brand,edit}=useWorkspace()
  return <Card className="content-card min-w-0 gap-0 py-0 shadow-none" data-testid="content-card">
    <Button
      variant="ghost"
      className="preview-button group h-full w-full flex-col items-stretch justify-start gap-0 rounded-xl p-0 has-[>svg]:px-0 text-left whitespace-normal focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      onClick={()=>edit(item)}
      aria-label={`Edit ${item.title}`}
    >
      <span className="block overflow-hidden rounded-t-[inherit]"><CreativePreview item={item} brand={brand}/></span>
      <span className="flex flex-1 flex-col gap-2 p-4">
        <span className="flex flex-wrap items-center justify-between gap-2 text-xs font-normal text-muted-foreground">
          <span>{item.channel === item.kind ? item.kind : `${item.channel} · ${item.kind}`}</span><CreationStatusBadge status={item.status}/>
        </span>
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">{item.title}</span>
          <ArrowUpRight className="mt-0.5 size-4 text-muted-foreground group-hover:text-foreground" aria-hidden="true"/>
        </span>
        <span className="mt-auto text-xs font-normal text-muted-foreground">{item.source?.startsWith('Local AI')?'Local AI':item.source}</span>
      </span>
    </Button>
  </Card>
}
export default CreationCard
