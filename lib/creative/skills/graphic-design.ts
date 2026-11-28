import type { Skill, SkillContext } from './types.ts';
import { visualContext } from './types.ts';

/** Post-native composition routes the concept stage can pick from and the layout stage can execute. */
export const compositionArchetypes = [
  'full-bleed photograph with the headline on a solid band, block or scrim at a calm edge',
  'type and subject share the frame: the headline sits in a protected zone beside the subject, never covering the face or product',
  'tight crop of one object on a saturated brand-color field, with one oversized line of type',
  'magazine-cover treatment: full-bleed image, masthead-scale headline on a protected band, one small line of supporting copy',
  'typographic poster: one huge statement filling most of the canvas, artwork as texture behind a scrim or solid field',
  'unexpected scale: a tiny subject in a vast field, or a detail so large it becomes abstract, with one short line',
] as const;

export const graphicDesign: Skill = {
  id: 'graphic-design',
  title: 'Graphic design and composition',
  stages: ['concept', 'layout', 'critique', 'revision'],
  appliesTo: visualContext,
  instructions: ({ stage }: SkillContext) => `Compose like an art director making a social post or print ad: a single image people see in a feed, not a web page.
- It is a post, not a website. No navigation, eyebrow, hero split, button, card, chip, badge, footer, breadcrumb or link row.
- Image-led: the artwork is the stage, usually full bleed or at least most of the canvas. Type is integrated with the image, not parked in a separate column beside it.
- ${stage === 'critique' || stage === 'revision' ? 'Repair the existing composition route. Do not choose a new route unless the current one is the measured problem.' : `Choose one composition route and commit to it. Routes: ${compositionArchetypes.join('; ')}.`}
- Few elements: headline, at most one supporting line, the CTA and a small brand signature. Four text blocks at most; fewer is better.
- Hierarchy: the eye goes to one thing first (the image or the headline), then the other, then the CTA and brand. Make the first element unmistakably dominant through scale, contrast or isolation.
- Restraint: at most three colors besides the artwork and two typefaces. No decorative shapes unless they carry the idea.
- Keep every text element inside the safe area. The layout skill owns exact margins, spacing and text-zone protection.
- When text sits over artwork, use a guaranteed text zone. Do not rely on the image model to leave a precise hole.`,
};
