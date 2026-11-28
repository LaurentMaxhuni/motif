import { ArrowUpRight, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { useWorkspace } from '@/lib/workspace'
import { imageModelLabel, kinds, textModelLabel } from '@/lib/types'

export default function Activity() {
  const { contents, data, edit, navigate, planWeek } = useWorkspace()
  const recent = [...contents].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 8)
  const hasCreativeAI = Boolean(textModelLabel(data.settings) && imageModelLabel(data.settings)
    && (data.settings.imageProvider !== 'cloudflare' || data.imageCredentials?.cloudflare))
  const counts = [
    ['Total creations', contents.length],
    ['Ready to share', contents.filter(item => ['Approved', 'Ready'].includes(item.status)).length],
    ['Local AI creations', contents.filter(item => item.source.startsWith('Local AI')).length],
    ['Workspace brands', data.brands.length],
  ]

  return <div className="space-y-6">
    <header>
      <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
      <p className="mt-2 text-muted-foreground">Review what you’ve made for this brand.</p>
    </header>
    {recent.length === 0 && <Card>
      <CardHeader><CardTitle><h2>No creations yet</h2></CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{hasCreativeAI ? 'Your work will appear here after you make a campaign.'
          : 'Start with a week of drafts. Select Design templates in the planner to work without AI.'}</p>
        <Button onClick={hasCreativeAI ? () => navigate('studio') : planWeek}>
          <Plus />{hasCreativeAI ? 'Create your first campaign' : 'Plan with templates'}
        </Button>
      </CardContent>
    </Card>}
    <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {counts.map(([label, count]) => <Card key={label} className="min-w-0 py-4">
        <CardContent className="px-3 sm:px-5">
          <dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-2 text-2xl font-semibold tabular-nums">{count}</dd>
        </CardContent>
      </Card>)}
    </dl>
    {recent.length > 0 && <div className="grid gap-5 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader><CardTitle><h2>Content mix</h2></CardTitle></CardHeader>
        <CardContent className="space-y-4">{kinds.map(kind => {
          const count = contents.filter(item => item.kind === kind).length
          return <div key={kind} className="space-y-2">
            <div className="flex justify-between gap-3 text-sm"><span>{kind}</span><span>{count}</span></div>
            <Progress aria-label={kind} value={count / contents.length * 100} />
          </div>
        })}</CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader><CardTitle><h2>Recent work</h2></CardTitle></CardHeader>
        <CardContent>{recent.map(item => <Button key={item.id} variant="ghost" onClick={() => edit(item)}
          className="h-auto w-full justify-between gap-3 border-b px-2 py-3 text-left whitespace-normal">
          <span className="min-w-0 flex-1">
            <span className="block wrap-anywhere">{item.title}</span>
            <span className="mt-1 block text-xs font-normal text-muted-foreground">{item.channel} · {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : 'Date unavailable'}</span>
          </span>
          <Badge variant="secondary" className="shrink-0">{item.status}</Badge><ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
        </Button>)}</CardContent>
      </Card>
    </div>}
  </div>
}
