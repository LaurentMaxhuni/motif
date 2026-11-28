export interface CreativeSize { width: number; height: number }

export const squareSize = { width: 1080, height: 1080 } as const
export const minCreativeSide = 320
export const maxCreativeSide = 1920
export const maxCreativePixels = 1920 * 1080

export const creativeSizes = {
  square: { label: 'Square feed · 1:1', ...squareSize },
  portrait: { label: 'Portrait feed · 4:5', width: 1080, height: 1350 },
  pin: { label: 'Tall pin · 2:3', width: 1000, height: 1500 },
  vertical: { label: 'Stories / Reels cover · 9:16', width: 1080, height: 1920 },
  landscape: { label: 'Landscape · 16:9', width: 1920, height: 1080 },
  link: { label: 'Wide link ad · 1.91:1', width: 1200, height: 628 },
} as const

export function validCreativeSize(value: unknown): value is CreativeSize {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { width, height } = value as CreativeSize
  return [width, height].every(side => Number.isInteger(side) && side >= minCreativeSide && side <= maxCreativeSide)
    && width * height <= maxCreativePixels
}

export const sizeLabel = ({ width, height }: CreativeSize) => `${width} × ${height}`
