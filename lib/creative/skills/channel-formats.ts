import type { Skill, SkillContext } from './types.ts';

const notes: Record<string, string> = {
  Instagram: 'Instagram feed: the image is a thumbnail in a fast scroll. One idea, one focal point, readable in under a second; the caption can carry detail the image leaves out.',
  Facebook: 'Facebook feed: broad audience, clear concrete benefit, uncluttered composition. Assume the viewer does not know the brand.',
  LinkedIn: 'LinkedIn feed: professional context. Lead with a specific point of view or useful idea; clarity and credibility beat hype.',
  Pinterest: 'Pinterest: aspirational and saveable. Show the outcome or the useful idea, with a composition that still works at small size.',
  TikTok: 'TikTok: native, human and immediate. If the asset supports a video script, make the first frame a hook, not a title card.',
  Email: 'Email: if the piece is rendered as a square, it is a standalone promotional image that may sit inside an email. It must work without the subject line and must not repeat the body copy word for word.',
  Blog: 'Blog: if the piece is rendered as a square, it is a standalone promotional image for the article. It should signal the useful idea, not attempt to contain the article.',
};

export const channelFormats: Skill = {
  id: 'channel-formats',
  title: 'Channel formats',
  stages: ['brief', 'concept', 'copy', 'layout', 'critique', 'revision'],
  instructions: ({ channel, stage }: SkillContext) => {
    const note = channel && notes[channel]
      ? notes[channel]
      : 'When the channel is unknown, design for a feed: one idea, one focal point, readable at thumbnail size.';
    return [
      'Design and write for the surface where the work will be seen. When Motif renders a design, it is always a 1080x1080 square, so translate the channel\'s reading behavior into the square rather than copying another format\'s dimensions.',
      `- ${note}`,
      stage === 'copy' ? '- Let the channel set the copy length and rhythm. The visual notes describe how the finished piece will be seen.' : '',
      '- Do not add platform UI, buttons, handles, hashtags, swipe cues or safe-zone furniture. The platform supplies its own interface.',
    ].filter(Boolean).join('\n');
  },
};
