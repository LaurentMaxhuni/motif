import { useMemo, useState } from 'react'
import { Clock3, Plus } from 'lucide-react'
import { format, isSameDay } from 'date-fns'
import type { DayButton } from 'react-day-picker'
import { Calendar as DateCalendar, CalendarDayButton } from '@/components/ui/calendar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { FieldSelect, FieldSelectItem } from '@/components/field-select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useWorkspace } from '@/lib/workspace'
import { statuses } from '@/lib/types'

export default function Calendar() {
  const { contents, edit, navigate, planWeek } = useWorkspace()
  const [selected, setSelected] = useState(new Date())
  const [month, setMonth] = useState(selected)
  const [filter, setFilter] = useState('All')
  const dated = useMemo(() => contents.filter(item => item.scheduledAt && (filter === 'All' || item.status === filter))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)), [contents, filter])
  const entries = dated.filter(item => isSameDay(new Date(item.scheduledAt), selected))
  const components = useMemo(() => ({
    DayButton: function ScheduledDay(props: React.ComponentProps<typeof DayButton>) {
      const count = dated.filter(item => isSameDay(new Date(item.scheduledAt), props.day.date)).length
      return <CalendarDayButton {...props} className="h-10 w-full min-w-0 aspect-auto sm:h-12"
        aria-label={count ? `${props['aria-label']}, ${count} ${count === 1 ? 'creation' : 'creations'}` : props['aria-label']}>
        <span>{props.day.date.getDate()}</span>
        {count > 0 && <span aria-hidden="true" className="flex items-center gap-1 text-[10px]">
          <span className="size-1.5 rounded-full bg-current" />{count}
        </span>}
      </CalendarDayButton>
    },
  }), [dated])

  function empty(agenda: boolean) {
    const filtered = filter !== 'All'
    const title = filtered ? `No ${filter.toLowerCase()} creations ${agenda ? 'with dates' : 'on this day'}.`
      : agenda ? 'No creations with dates yet.' : 'Nothing planned on this day.'
    return <div className="space-y-3 py-4">
      <p className="text-sm font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{filtered ? 'Show all statuses to see the rest of your plan.'
        : contents.length ? 'Open a creation in Workspace and give it a calendar date.'
          : 'Plan a week of drafts to fill your calendar. Choose Design templates to work without AI.'}</p>
      <Button variant="outline" size="sm" onClick={filtered ? () => setFilter('All') : contents.length ? () => navigate('workspace') : planWeek}>
        {filtered ? 'Show all statuses' : contents.length ? 'Open workspace' : 'Plan a week of drafts'}
      </Button>
    </div>
  }

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Content calendar</h1>
        <p className="mt-2 text-sm text-muted-foreground">Plan dates for your drafts and approved creations.</p>
      </div>
      <Button onClick={planWeek}><Plus />Plan my week</Button>
    </header>
    <Tabs defaultValue="month">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <TabsList aria-label="Calendar view"><TabsTrigger value="month">Month</TabsTrigger><TabsTrigger value="agenda">Agenda</TabsTrigger></TabsList>
        <FieldSelect aria-label="Calendar status" value={filter} onValueChange={setFilter}>
          <FieldSelectItem>All</FieldSelectItem>{statuses.map(status => <FieldSelectItem key={status}>{status}</FieldSelectItem>)}
        </FieldSelect>
      </div>
      <TabsContent value="month">
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
          <Card className="min-w-0 py-2 shadow-none"><CardContent className="p-2 sm:p-5">
            <DateCalendar mode="single" selected={selected} onSelect={value => value && setSelected(value)} month={month} onMonthChange={setMonth}
              weekStartsOn={1} className="w-full p-0 [--cell-size:clamp(1.75rem,5vw,3rem)]"
              classNames={{ root: 'w-full', month_grid: 'w-full border-collapse', week: 'mt-1 flex w-full',
                day: 'group/day relative min-w-0 flex-1 p-0 text-center' }} components={components} />
          </CardContent></Card>
          <Card className="min-w-0 shadow-none">
            <CardHeader>
              <CardTitle><h2>{format(selected, 'EEEE, MMMM d')}</h2></CardTitle>
              <CardDescription aria-live="polite">{entries.length} {entries.length === 1 ? 'creation' : 'creations'} planned</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">{entries.length ? entries.map(item => <Button key={item.id} variant="outline"
              onClick={() => edit(item)} className="h-auto w-full items-start justify-start gap-3 whitespace-normal p-3 text-left">
              {(item.rendered || item.image) && <img src={item.rendered || item.image} alt="" className="size-12 shrink-0 rounded-md object-cover" />}
              <span className="min-w-0 flex-1">
                <span className="mb-1 flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground">
                  <span>{item.channel}</span><span>{format(new Date(item.scheduledAt), 'HH:mm')}</span>
                </span>
                <span className="block text-sm font-medium wrap-anywhere">{item.title}</span>
                <Badge variant="secondary" className="mt-2">{item.status}</Badge>
              </span>
            </Button>) : empty(false)}</CardContent>
          </Card>
        </div>
      </TabsContent>
      <TabsContent value="agenda">
        <Card className="shadow-none">
          <CardHeader><CardTitle><h2>Planned creations</h2></CardTitle></CardHeader>
          <CardContent className="space-y-2">{dated.length ? dated.map(item => <Button key={item.id} variant="ghost"
            className="h-auto w-full justify-between gap-3 border-b py-3 text-left whitespace-normal" onClick={() => edit(item)}>
            <span className="flex min-w-0 items-center gap-3">
              <Clock3 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">{format(new Date(item.scheduledAt), 'MMM d, yyyy · HH:mm')} · {item.channel}</span>
                <span className="block pt-1 text-sm wrap-anywhere">{item.title}</span>
              </span>
            </span>
            <Badge variant="secondary" className="shrink-0">{item.status}</Badge>
          </Button>) : empty(true)}</CardContent>
        </Card>
      </TabsContent>
    </Tabs>
    <p className="text-sm text-muted-foreground">Calendar dates are local reminders. Use Connections to schedule a post on a platform.</p>
  </div>
}
