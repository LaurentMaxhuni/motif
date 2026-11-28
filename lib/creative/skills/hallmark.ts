import { visualContext, type Skill } from './types.ts';

export const hallmark: Skill = {
  id: 'hallmark',
  title: 'Hallmark · material and concept',
  stages: ['brief', 'concept', 'layout'],
  appliesTo: visualContext,
  instructions: `Choose a signature visual from the strongest supported product detail, use case, benefit or offer. Connect one audience need, one memorable image or line and one action. If swapping in a competitor's name still works, make the idea more specific.
- Start from the available brand evidence. When exact product imagery is unavailable, depict the use, setting or category without inventing packaging, labels, interfaces or features.
- Derive the layout from what the audience should notice first. Use the product in action, an expressive crop, a sharply lit material study, a type-led statement or a scene with a payoff. Choose a route that fits this brief.
- For variations, change the hook or demonstration and the composition. Keep the same brand and offer. Palette swaps alone do not count.`,
};
