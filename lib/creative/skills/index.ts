import type { Skill, SkillContext, SkillStage } from './types.ts';
import { agentPrompt } from '../agents.ts';
import { creativeDirection } from './creative-direction.ts';
import { advertising } from './advertising.ts';
import { graphicDesign } from './graphic-design.ts';
import { layoutAndSpace } from './layout-and-space.ts';
import { typography } from './typography.ts';
import { colorAndLight } from './color-and-light.ts';
import { brandConsistency } from './brand-consistency.ts';
import { imageGeneration } from './image-generation.ts';
import { channelFormats } from './channel-formats.ts';
import { accessibility } from './accessibility.ts';
import { humanVoice } from './human-voice.ts';
import { visualCritique } from './visual-critique.ts';
import { hallmark } from './hallmark.ts';
import { tasteV2 } from './taste-v2.ts';
import { placementInstructions } from '../placement.ts';

export type { Skill, SkillContext, SkillStage } from './types.ts';
export { compositionArchetypes } from './graphic-design.ts';

/** Order matters: broad direction first, craft details next, quality control last. */
export const skills: readonly Skill[] = [
  creativeDirection,
  advertising,
  hallmark,
  tasteV2,
  graphicDesign,
  layoutAndSpace,
  typography,
  colorAndLight,
  brandConsistency,
  imageGeneration,
  channelFormats,
  accessibility,
  humanVoice,
  visualCritique,
];

export function skillsFor(stage: SkillStage, context: SkillContext = {}) {
  const scoped = { ...context, stage };
  return skills.filter(skill => skill.stages.includes(stage) && (skill.appliesTo?.(scoped) ?? true));
}

/**
 * Build the system prompt for one workflow stage: the stage agent's full
 * designer prompt plus the specialist skills that apply to this context.
 * Output contracts are appended by callers and always take precedence.
 */
export function skillPrompt(stage: SkillStage, context: SkillContext = {}) {
  const scoped = { ...context, stage };
  const applicable = skillsFor(stage, scoped);
  const sections = applicable.map(skill => {
    const body = typeof skill.instructions === 'function' ? skill.instructions(scoped) : skill.instructions;
    return `## ${skill.title}\n${body.trim()}`;
  });
  if (applicable.includes(graphicDesign)) sections.push(`## Placement and safe area\n${placementInstructions(context.size)}`);
  return `${agentPrompt(stage)}

# Specialist skills
These are craft standards, not output formats. Apply them with judgment.

${sections.join('\n\n')}

# Precedence
The output contract follows. It defines the only valid response. If any instruction above conflicts with the contract, the contract wins. Return only the required JSON object, with no commentary before or after it.`;
}
