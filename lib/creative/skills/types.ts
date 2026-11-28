import type { CreativeSize } from '../../../src/lib/creative-size.ts';

/**
 * A skill is a focused block of professional craft knowledge that Motif injects
 * into model instructions for the workflow stages where it matters. Skills never
 * define output formats; each stage owns its own contract.
 */
export type SkillStage =
  | 'brief'     // turning a rough idea into a creative brief
  | 'concept'   // creative direction: choosing what to say and how it should look
  | 'copy'      // writing headlines, body and CTAs
  | 'layout'    // building the HTML/CSS composition and its artwork brief
  | 'critique'  // fixing measured visual problems in a rendered design
  | 'revision'; // applying a person's change request to a finished design

export interface SkillContext {
  /** Set by `skillsFor` and `skillPrompt`, so a skill can behave differently in critique or revision. */
  stage?: SkillStage;
  kind?: string;
  channel?: string;
  size?: CreativeSize;
}

export interface Skill {
  id: string;
  title: string;
  stages: readonly SkillStage[];
  /** Restrict a skill to some content kinds, e.g. only visual formats. */
  appliesTo?: (context: SkillContext) => boolean;
  instructions: string | ((context: SkillContext) => string);
}

export const visualKinds = new Set(['Social post', 'Ad creative']);

const designStages = new Set<SkillStage>(['layout', 'critique', 'revision']);

/**
 * Visual craft applies to visual content kinds and to every stage that edits a
 * rendered creative. Email or blog copy stays verbal, but a hybrid Email design
 * still gets the visual rules it needs.
 */
export const visualContext = ({ stage, kind }: SkillContext) =>
  !kind || visualKinds.has(kind) || (stage ? designStages.has(stage) : false);
