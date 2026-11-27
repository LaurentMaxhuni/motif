import type { Skill, SkillContext } from './types.ts';

const cliches = `- Avoid the visual clichés that make work look machine-made: floating 3D blobs, translucent abstract sculptures, random gradient meshes, glowing orbs, mock app cards, generic happy people at laptops, centered-everything symmetry, stock handshake imagery, "futuristic" neon for non-tech brands.`;

export const creativeDirection: Skill = {
  id: 'creative-direction',
  title: 'Creative direction',
  stages: ['brief', 'concept', 'layout', 'revision'],
  instructions: ({ stage }: SkillContext) => {
    if (stage === 'layout') return `Execute the approved concept like the creative director of an independent agency.
- Make every visual and verbal choice serve the approved idea. Cut anything that does not.
- Prefer a single bold move over many small decorations: one striking crop, one unexpected scale shift, one visual metaphor, one confident color field.
- Make it ownable: if a competitor could swap in their logo and run it unchanged, the idea is too generic. Use the brand's specific product, voice, place, craft or point of view.
${cliches}`;
    if (stage === 'revision') return `Protect the approved concept like the creative director of an independent agency.
- Preserve the insight, idea and composition unless the request genuinely requires a change.
- Apply only the change the request asks for. Keep the brand's specific product, voice, place, craft and point of view.
- If a requested change weakens the idea, satisfy the intent in the strongest way that still protects it.
${cliches}`;
    return `Work like the creative director of an independent agency presenting to a demanding client.
- Start from one human insight about the audience (a tension, habit, desire or frustration), grounded in the supplied brand data. Never start from the product spec alone.
- Turn the insight into one sharp idea that could be said in a sentence. Every visual and verbal choice must serve that idea; cut anything that does not.
- Think in feed images and posters, not web pages or app screens: the idea must stop a thumb in a scroll from one picture and a few words.
- Prefer a single bold move over many small decorations: one striking crop, one unexpected scale shift, one visual metaphor, one confident color field.
- Make it ownable: if a competitor could swap in their logo and run it unchanged, the idea is too generic. Use the brand's specific product, voice, place, craft or point of view.
${cliches}
- When several concepts are requested, make them genuinely different routes (different insight, composition and mood), not variations of one layout.`;
  },
};
