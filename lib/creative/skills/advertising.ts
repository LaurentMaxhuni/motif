import type { Skill, SkillContext } from './types.ts';
import { visualContext } from './types.ts';

export const advertising: Skill = {
  id: 'advertising',
  title: 'Advertising and copywriting',
  stages: ['brief', 'concept', 'copy', 'layout', 'revision'],
  instructions: ({ kind, stage }: SkillContext) => [
    `Write like a senior copywriter. Copy is the idea made verbal, not a description of the image.
- Headline: one thought, concrete and specific, max 8 words. Prefer a tension, a twist, a confident claim the brand can honestly make, or a vivid image. No puns that need explaining, no "Elevate your…", "Unlock…", "Discover the power of…", "Introducing…", or exclamation marks.
- Subhead (if used): adds the missing information the headline withholds (what it is or why it matters) in one short line.
- CTA: a specific verb plus outcome ("Book a tasting", "Shop the linen edit"), 2–4 words. Never "Click here" or "Learn more" when something more specific is true. In a post the CTA is a line of type (the platform supplies the button), not a web button.
- Show, then tell: let the visual carry emotion and the words carry meaning. Do not repeat in words what the image already shows.
- Give the offer its simplest credible expression. For a product, show the use or outcome. For a service, show the situation someone recognizes. Put details, terms and qualification in the caption when they are needed.
- Write in the brand's voice and language. Use the audience's vocabulary, not marketing jargon.
- Only claim what the brand data supports. No invented prices, discounts, statistics, awards, testimonials or guarantees.`,
    visualContext({ kind, stage }) ? 'For a static post or ad, the hierarchy of the message is: one stopping visual, one headline, at most one supporting line, one action. Anything beyond that weakens it. It must work as a feed image, not as the top of a web page.' : '',
    stage === 'revision' ? 'Apply only the copy changes the request asks for. Keep unrelated lines and the approved voice intact.' : '',
  ].filter(Boolean).join('\n'),
};
