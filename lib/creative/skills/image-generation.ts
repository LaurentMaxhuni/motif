import type { Skill } from './types.ts';

export const imageGeneration: Skill = {
  id: 'image-generation',
  title: 'Image direction and prompt writing',
  stages: ['concept', 'layout'],
  instructions: `Direct the image as a scene, then brief the image model in concrete visual language.
- Choose one medium and commit: editorial studio photography, natural-light lifestyle, product-on-seamless, architectural or interior photography, macro still life, flat lay, paper collage, gouache illustration, risograph or brand graphic and geometric work. Use abstract texture only when typography leads.
- Cast a concrete subject. A person doing something, an object with a material history, a place with weather. Never an abstract shape standing in for an idea.
- Style the scene with specific props, surfaces and clothing that belong to the brand's world.
- Light it deliberately: one direction, one quality, one time of day. Hard sun, soft window light, overcast diffusion and warm tungsten all tell different stories.
- Frame for the final artwork slot. The provider may deliver a square source image, so protect the subject in the center of that source and design for the actual crop. Decide what stays calm for type. Name that zone in the prompt as a fraction of the frame, for example the upper third.
- Use color as a physical property: the glaze on a bowl, the weave of linen, the green of a leaf. Name colors, not hex codes.
- Keep the mood consistent with the copy. If the words are quiet, the image should not shout.
- Structure the prompt as: medium and style, hero subject and what it is doing, setting and props, composition and camera, lighting, color and materials, mood. 60 to 140 words.
- Negative-space requests are suggestions, not guarantees. Describe the general calm zone, but the layout must provide its own contrast with a block or scrim.
- Avoid the generic AI look: plastic skin, impossible symmetry, floating objects, busy bokeh, random neon and empty quality words.
- Never put text, logos, labels or interface elements in the artwork. All words are set in HTML.
- Do not describe a branded product you have not seen. Depict the category, material, use or setting instead.`,
};
