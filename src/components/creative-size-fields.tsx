import { FieldSelect, FieldSelectItem } from '@/components/field-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { creativeSizes, maxCreativePixels, maxCreativeSide, minCreativeSide, sizeLabel, squareSize, validCreativeSize, type CreativeSize } from '@/lib/creative-size'

type SizePreset = keyof typeof creativeSizes
export interface SizeSelection { preset: SizePreset | 'custom'; custom: CreativeSize }
export const defaultSizeSelection: SizeSelection = { preset: 'square', custom: squareSize }

export function selectedSize({ preset, custom }: SizeSelection): CreativeSize {
  if (preset === 'custom') return custom
  const { width, height } = creativeSizes[preset]
  return { width, height }
}

export function CreativeSizeFields({ id, value, onChange, disabled }: {
  id: string; value: SizeSelection; onChange: (size: SizeSelection) => void; disabled: boolean
}) {
  const invalid = !validCreativeSize(selectedSize(value))
  return <div className="space-y-2">
    <Label htmlFor={id}>Canvas format</Label>
    <FieldSelect id={id} className="w-full" value={value.preset} disabled={disabled} onValueChange={preset => {
      if (preset === 'custom' || Object.hasOwn(creativeSizes, preset)) onChange({ ...value, preset: preset as SizeSelection['preset'] })
    }}>
      {Object.entries(creativeSizes).map(([preset, size]) => <FieldSelectItem key={preset} value={preset}>{size.label} ({sizeLabel(size)})</FieldSelectItem>)}
      <FieldSelectItem value="custom">Custom size</FieldSelectItem>
    </FieldSelect>
    {value.preset === 'custom' && <>
      <div className="grid grid-cols-2 gap-3">
        {(['width', 'height'] as const).map(axis => <div key={axis} className="space-y-2">
          <Label htmlFor={`${id}-${axis}`}>{axis === 'width' ? 'Width (px)' : 'Height (px)'}</Label>
          <Input id={`${id}-${axis}`} type="number" inputMode="numeric" required disabled={disabled}
            min={minCreativeSide} max={maxCreativeSide} step={1} value={value.custom[axis] || ''}
            aria-describedby={`${id}-limits`} aria-invalid={invalid}
            onChange={event => onChange({ ...value, custom: { ...value.custom, [axis]: Number(event.target.value) } })}/>
        </div>)}
      </div>
      <p id={`${id}-limits`} className={`text-xs ${invalid ? 'text-destructive' : 'text-muted-foreground'}`}>
        {minCreativeSide}–{maxCreativeSide} px per side, up to {maxCreativePixels.toLocaleString('en-US')} pixels total.
      </p>
    </>}
  </div>
}
