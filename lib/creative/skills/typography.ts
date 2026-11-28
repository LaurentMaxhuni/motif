import type { Skill } from './types.ts';
import { visualContext } from './types.ts';

export const typography: Skill = {
  id: 'typography',
  title: 'Typography',
  stages: ['layout', 'critique', 'revision'],
  appliesTo: visualContext,
  instructions: `Set type like a typographer; type is the main design material of an ad.
- Only locally available fonts may be used. Build stacks from widely installed families: serif display "Georgia, 'Times New Roman', serif"; grotesk "'Helvetica Neue', Helvetica, Arial, sans-serif"; humanist "'Segoe UI', 'Trebuchet MS', Verdana, sans-serif"; condensed "Impact, 'Arial Narrow', sans-serif"; mono "'Courier New', monospace". Pick the stack that fits the brand voice: editorial serif for heritage, craft and luxury; tight grotesk for modern and tech; condensed for loud retail; humanist for friendly services.
- Size the display headline by word count, scaling these 1080px short-edge values to the chosen canvas: 1 to 3 words 140 to 160px; 4 to 6 words 96 to 120px; 7 to 8 words 72 to 90px. Never let it run past four lines. Use line-height 0.9 to 1.05 and negative letter-spacing (-0.02em to -0.05em) at large sizes. Break lines by meaning, not by accident; keep 2 to 4 words per line. Use sentence case (or all caps for a short shout), never Title Case Like A Web Heading.
- Supporting text: 26 to 36px on a 1080px short edge, line-height 1.3 to 1.5, 30 to 40 characters per line. Brand signature: 24 to 28px, quiet. No eyebrow labels, kickers or section labels; they make a post read like a website.
- Pair at most two families, or use one family with strong weight contrast. Never use more than four sizes.
- Compose type into the protected zones you defined. Do not assume the generated artwork will provide a calm area, a horizon or a subject to wrap around.
- Use the placement minimum text size; never set paragraphs in all caps; avoid widows (single words on the last line of a headline).
- Use typographic details that signal care: proper quotes and dashes in copy, consistent cap height alignment, optical spacing around the CTA.`,
};
