import { imageModelLabel, textModelLabel, type Snapshot } from './types.ts'
import type { CreativeSize } from './creative-size.ts'

export interface GenerationRequest {
  kind: string
  mode: string
  brief: string
  count: number
  channel?: string
  size?: CreativeSize
  scheduledDates?: string[]
}

export interface GenerationJob {
  id: string
  status: 'running' | 'completed' | 'failed' | 'cancelled'
  stage: 'plan' | 'design' | 'artwork' | 'render' | 'review' | 'save'
  completed: number
  count: number
  weekly: boolean
  error?: string
}
export function missingCreativeProviders(data: Snapshot, mode: string) {
  if (mode === 'template') return ''
  const textMissing = !textModelLabel(data.settings)
  const imageMissing = mode === 'hybrid' && (!imageModelLabel(data.settings)
    || (data.settings.imageProvider === 'cloudflare' && !data.imageCredentials?.cloudflare))
  if (textMissing && imageMissing) return 'Set up a text provider and an image provider to create drafts.'
  if (textMissing) return 'Set up a text provider to write your drafts.'
  if (imageMissing) return 'Finish setting up your image provider to create artwork.'
  return ''
}

export function creativeError(cause: unknown, fallback: string) {
  const message = (cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : '').trim()
  if (cause instanceof TypeError) return 'Couldn’t reach Motif. Check that it’s running and try again.'
  if (!message || message.length > 280 || /[\r\n]|```|^[{\[<]|^(?:SyntaxError|Error:)|Unexpected token|Unexpected end of (?:JSON|input)/i.test(message)) return fallback
  return message
}
