import type { Skill, SkillContext } from './types.ts';
import { visualContext } from './types.ts';

export const layoutAndSpace: Skill = {
  id: 'layout-and-space',
  title: 'Layout, grid and negative space',
  stages: ['layout', 'critique', 'revision'],
  appliesTo: visualContext,
  instructions: ({ stage }: SkillContext) => `Build on a square grid, then break it with intent.
- ${stage === 'critique' || stage === 'revision' ? 'Keep the existing grid and alignment system. Fix what is broken; do not start a new layout.' : 'Start with a 3x3 or 4x4 grid, a 64px outer margin and a spacing scale of 8, 16, 24, 32, 48, 64, 96 and 128px. Reuse those values instead of inventing new gaps.'}
- Align every element to at least one other edge. A composition feels designed when the eye can trace a few strong alignments.
- The artwork is generated after your HTML. You cannot see it. Never place text directly over an unverified busy area. For every text zone, guarantee separation with a solid brand-color block, a full-width band, or a subtle scrim. A scrim may use a gradient.
- Treat negative space as a material, not leftover emptiness. Give the headline room to breathe and let one area stay quiet.
- Keep one dominant mass. If two elements compete for first attention, reduce the smaller one's weight or move it away.
- Type may overlap the image's edge inside the canvas, but never the canvas edge. Keep at least 64px between text and the canvas edge.
- Place the CTA and brand signature together on a shared baseline in a bottom corner, unless the concept gives them a stronger deliberate position.
- Create depth with scale, overlap and crop, not with drop shadows or bevels.
- Avoid centered-everything layouts unless the symmetry is the idea.`,
};
