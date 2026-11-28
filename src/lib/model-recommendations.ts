import type { ImageProvider, Settings } from './types'

export const qualityLevels = [
  { label: 'Fast', use: 'Explore ideas and make quick drafts.' },
  { label: 'Balanced', use: 'Start here for everyday campaigns.' },
  { label: 'Best quality', use: 'Use for demanding briefs and final artwork.' },
] as const

type ModelGuide = { models: readonly [string, string, string]; note: string; href: string }

const codex: ModelGuide = {
  models: ['gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.2-astra'],
  note: 'Availability depends on your Codex version and plan.',
  href: 'https://developers.openai.com/codex/models/',
}
const claude: ModelGuide = {
  models: ['haiku', 'sonnet', 'opus'],
  note: 'Claude Code resolves these aliases to models available on your account.',
  href: 'https://code.claude.com/docs/en/model-config',
}

export function writingModels(provider: NonNullable<Settings['textProvider']>): ModelGuide {
  if (provider === 'codex') return codex
  if (provider === 'claude') return claude
  if (provider === 'local') return {
    models: ['qwen3.5:4b', 'qwen3.5:9b', 'qwen3.5:27b'],
    note: 'These are Ollama tags. In other local apps, load the same model size and use the ID the app lists. Larger models need more memory.',
    href: 'https://ollama.com/library/qwen3.5',
  }
  return {
    models: ['Claude Haiku', 'Claude Sonnet', 'Claude Opus'],
    note: 'If your connected provider offers these models, choose the exact ID from its model list.',
    href: claude.href,
  }
}

export const artworkModels = [
  { model: 'Z-Image-Turbo', href: 'https://huggingface.co/Tongyi-MAI/Z-Image-Turbo' },
  { model: 'FLUX.2 [klein] 4B', href: 'https://help.bfl.ai/articles/7108141705-can-i-run-or-fine-tune-flux-2-klein-locally' },
  { model: 'Qwen-Image-2512', href: 'https://huggingface.co/Qwen/Qwen-Image-2512' },
] as const

export function imageModelRecommendations(provider: ImageProvider) {
  if (provider !== 'cloudflare') return artworkModels
  return [
    { model: 'FLUX.1 Schnell', href: 'https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/' },
    { ...artworkModels[1], model: artworkModels[1].model + ' (local)' },
    { ...artworkModels[2], model: artworkModels[2].model + ' (local)' },
  ]
}
