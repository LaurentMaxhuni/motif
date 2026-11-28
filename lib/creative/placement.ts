import { squareSize, type CreativeSize } from '../../src/lib/creative-size.ts';

export function placement(size: CreativeSize = squareSize) {
  const { width, height } = size;
  const scale = Math.min(width, height) / 1080;
  const margin = Math.round(64 * scale);
  // Conservative working insets for full-screen social UI, which varies by app and placement.
  const fullScreen = height / width >= 1.65;
  const safe = {
    left: margin,
    right: fullScreen ? Math.round(width * 0.14) : margin,
    top: fullScreen ? Math.round(height * 0.14) : margin,
    bottom: fullScreen ? Math.round(height * 0.25) : margin,
  };
  return { safe, scale, fullScreen };
}

export function placementInstructions(size: CreativeSize = squareSize) {
  const { width, height } = size;
  const { safe, scale, fullScreen } = placement(size);
  const composition = fullScreen
    ? 'Full-screen vertical still: put the hook and recognizable subject high in the usable middle, keep the CTA above the bottom overlay and leave the right rail quiet.'
    : height > width
      ? 'Portrait: build a vertical reading order, giving the hero breathing room above or below the headline.'
      : width > height
        ? 'Landscape: build a horizontal reading path across one scene. Keep the offer in a compact block of up to two lines and give the subject room beside it.'
        : 'Square feed: give one subject or headline the strongest mass and make the hook readable in a small thumbnail.';
  return `Canvas: ${width}x${height}px. ${composition}
Keep all text at least ${safe.left}px from the left, ${safe.right}px from the right, ${safe.top}px from the top and ${safe.bottom}px from the bottom. Aim for a ${Math.round(72 * scale)}–${Math.round(160 * scale)}px headline and supporting text of at least ${Math.round(24 * scale)}px. Use the canvas dimensions as given and compose directly for them.`;
}
