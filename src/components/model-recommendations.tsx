import { qualityLevels } from '@/lib/model-recommendations'

export function ModelRecommendations({ models, note }: {
  models: readonly { model: string; href: string }[]
  note: string
}) {
  return <details className="rounded-lg border px-3 py-2 text-sm">
    <summary className="cursor-pointer font-medium">Recommended models by quality level</summary>
    <ul className="mt-2 space-y-2">
      {qualityLevels.map(({ label, use }, index) => <li key={label}>
        <span className="font-medium">{label}</span>
        {' · '}
        <a className="wrap-anywhere underline underline-offset-4" href={models[index].href} target="_blank" rel="noreferrer">{models[index].model}</a>
        <p className="text-xs text-muted-foreground">{use}</p>
      </li>)}
    </ul>
    <p className="mt-3 text-xs text-muted-foreground">{note}</p>
  </details>
}
