import type { Skill } from './types.ts';
import { visualContext } from './types.ts';

export const accessibility: Skill = {
  id: 'accessibility',
  title: 'Legibility and accessibility',
  stages: ['layout', 'critique', 'revision'],
  appliesTo: visualContext,
  instructions: `Make the work readable for real eyes, not only on a calibrated monitor.
- Body text needs at least 4.5:1 contrast against its actual background; large text needs at least 3:1. Over photographs, add a solid backing or scrim and target 7:1.
- Never rely on color alone to carry meaning. Add a shape, a label, a position or a weight difference.
- Use the minimum text size specified for the placement. If it only works when zoomed, it is too small.
- Keep line length comfortable: 30 to 40 characters for supporting copy, 2 to 4 words per headline line.
- Avoid long passages in all caps, thin weights at small sizes, and text over busy detail.
- Check the design at thumbnail size. If the hierarchy disappears, increase value contrast or size.
- Keep critical text inside the protected text zones and the safe margin set by the layout skill.`,
};
