import type { Skill } from './types.ts';
import { visualContext } from './types.ts';

export const colorAndLight: Skill = {
  id: 'color-and-light',
  title: 'Color and light',
  stages: ['concept', 'layout', 'critique', 'revision'],
  appliesTo: visualContext,
  instructions: `Use color in roles, not as decoration.
- Assign every color a job: ground or field, dominant brand color, accent, text, and one neutral. Several roles can share one color. If a color has no job, remove it.
- Keep the design to three core colors besides the artwork, plus tints, shades and one neutral. A composition with five equal colors has no color story.
- Let one color dominate. The dominant color should own most of the field; accents stay small.
- Start from the brand palette. Derive tints, shades and one neutral from it; do not introduce unrelated saturated colors.
- Protect contrast first. Text must separate from what is behind it at thumbnail size, not only at full size.
- Match temperature to the brand: warm and tactile for food and craft, cool and precise for technology and services, muted and spacious for premium and wellness.
- Use saturation with intent: one vivid accent is stronger than a field of competing brights.
- Match the palette to the art direction you specified. If the image will be warm and directional, do not fight it with a cold flat background.
- Check the design in grayscale. If the hierarchy collapses, color is doing work that value should do.
- Avoid decorative gradients, glows and neon unless they are part of the brand's actual visual language. A subtle gradient scrim for text legibility is allowed.`,
};
