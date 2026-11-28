import { visualContext, type Skill } from './types.ts';

export const tasteV2: Skill = {
  id: 'taste-v2',
  title: 'Taste Skill v2 · restraint and finish',
  stages: ['concept', 'layout', 'critique', 'revision'],
  appliesTo: visualContext,
  instructions: `Match visual energy, density and type voice to the audience, product and placement. Use one consistent system of color and spacing; declare recurring values as CSS custom properties.
- Give each layer a job. The focal subject earns the largest shape or strongest contrast. Secondary copy and brand signature share deliberate alignments. Use a meaningful crop, a quiet region, and clear separation between reading levels.
- Avoid default tech gradients, glass panels, decorative blobs, sticker clutter, fake product UI and stock-photo metaphors. Use effects only when they communicate the product or setting.
- Preview at feed-thumbnail scale in your judgment. The subject, hook and action should read in that order or in the order the concept specifies. Cut unsupported ornament before shrinking text. During critique or revision, preserve the composition choices that already work.`,
};
