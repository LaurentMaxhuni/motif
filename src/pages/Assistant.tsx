import { useEffect, useRef, useState } from 'react'
import { MessageSquare, Send, Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useWorkspace } from '@/lib/workspace'
import { api } from '@/lib/api'
import { textModelLabel } from '@/lib/types'
import { creativeError } from '@/lib/generation'

type Message = { role: 'user' | 'assistant'; content: string }
const suggestions = ['Suggest 5 content ideas for my brand', 'Help me plan a product launch', 'Review my brand positioning']

export default function Assistant() {
  const { brand, data, navigate } = useWorkspace()
  const model = textModelLabel(data.settings)
  const [messages, setMessages] = useState<Message[]>([])
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const alive = useRef(true), input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  async function send(event: React.FormEvent) {
    event.preventDefault()
    if (!brand || !model || busy || !prompt.trim()) return
    const message: Message = { role: 'user', content: prompt.trim() }
    const next = [...messages, message].slice(-19)
    setBusy(true)
    setError('')
    try {
      const { answer } = await api<{ answer: string }>('chat', 'POST', { brandId: brand.id, messages: next })
      if (!alive.current) return
      setMessages([...next, { role: 'assistant' as const, content: answer }].slice(-20))
      setPrompt('')
    } catch (cause) {
      // Keep short, readable reasons from the server; fall back for raw or technical errors.
      if (alive.current) setError(creativeError(cause, 'The writing app didn’t reply. Check its connection in Settings and try sending again.'))
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  return <div className="mx-auto max-w-4xl space-y-6">
    <header>
      <h1 className="text-2xl font-semibold tracking-tight">Brand assistant</h1>
      <p className="mt-2 text-muted-foreground">Brainstorm and plan campaigns using your Brand DNA.</p>
    </header>
    {!model ? <Card>
      <CardHeader>
        <CardTitle><h2>Connect a writing app</h2></CardTitle>
        <CardDescription>The assistant uses your writing provider to answer questions about your brand.</CardDescription>
      </CardHeader>
      <CardContent><Button onClick={() => navigate('settings')}><Settings2 />Set up AI</Button></CardContent>
    </Card> : <Card>
      <CardContent className="space-y-5">
        {messages.length === 0 && <div className="space-y-3 rounded-lg bg-muted/40 p-4">
          <h2 className="flex items-center gap-2 text-base font-medium"><MessageSquare aria-hidden="true" className="size-4" />Try a question</h2>
          <div className="flex flex-wrap gap-2">{suggestions.map(text => <Button key={text} variant="outline"
            className="h-auto min-h-9 max-w-full justify-start text-left whitespace-normal" aria-disabled={busy}
            onClick={() => { if (!busy) { setPrompt(text); setError(''); input.current?.focus() } }}>{text}</Button>)}</div>
        </div>}
        <div role="log" aria-label="Conversation" className="space-y-4 empty:hidden">{messages.map((message, index) => <div key={index}
          className={message.role === 'user' ? 'ml-3 rounded-lg bg-muted p-4 sm:ml-8' : 'mr-3 rounded-lg border p-4 sm:mr-8'}>
          <p className="mb-2 text-xs font-medium text-muted-foreground">{message.role === 'user' ? 'You' : 'Motif'}</p>
          <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{message.content}</p>
        </div>)}</div>
        <form onSubmit={send} className="space-y-3">
          <Label htmlFor="assistant-message">Message to brand assistant</Label>
          <Textarea ref={input} id="assistant-message" value={prompt} onChange={event => { setPrompt(event.target.value); setError('') }}
            required maxLength={8000} rows={3} readOnly={busy} placeholder="Ask about your brand…" />
          {error && <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => navigate('settings')}>Open Settings</Button>
          </div>}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1 text-xs text-muted-foreground">
              <p className="wrap-anywhere">Writing provider · {model}</p>
              <p>Motif keeps the last 20 messages until you leave this page.</p>
            </div>
            <Button aria-disabled={busy || !brand || !prompt.trim()} className="aria-disabled:opacity-50">
              <Send />{busy ? 'Sending…' : 'Send'}
            </Button>
          </div>
          {busy && <p role="status" className="text-sm text-muted-foreground">Waiting for your writing app to reply…</p>}
        </form>
      </CardContent>
    </Card>}
  </div>
}
