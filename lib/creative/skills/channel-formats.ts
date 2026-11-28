import type { Skill, SkillContext } from './types.ts';

const notes: Record<string, string> = {
  Instagram: 'Instagram: feed images need a thumbnail-readable hook; full-screen stills need a deliberate crop and room for overlay UI. Use the caption for detail.',
  Facebook: 'Facebook feed: broad audience, clear concrete benefit, uncluttered composition. Assume the viewer does not know the brand.',
  LinkedIn: 'LinkedIn feed: professional context. Lead with a specific point of view or useful idea; clarity and credibility beat hype.',
  Pinterest: 'Pinterest: show the outcome or useful detail someone would save. Put the subject and headline early in the reading order.',
  TikTok: 'TikTok: native, human and immediate. If the asset supports a video script, make the first frame a hook, not a title card.',
  Twitter: 'X: make the focal subject recognizable in a compressed feed preview. Start with one specific claim or observation.',
  Threads: 'Threads: build around an approachable observation or discovery. Keep the image readable without the thread.',
  Bluesky: 'Bluesky: one clear visual statement that stays intelligible in a compact card.',
  Email: 'Email: if the piece has a visual, it is a standalone promotional image that may sit inside an email. It must work without the subject line and must not repeat the body copy word for word.',
  Blog: 'Blog: if the piece has a visual, it is a standalone promotional image for the article. It should signal the useful idea, not attempt to contain the article.',
};

export const channelFormats: Skill = {
  id: 'channel-formats',
  title: 'Channel formats',
  stages: ['brief', 'concept', 'copy', 'layout', 'critique', 'revision'],
  instructions: ({ channel, stage }: SkillContext) => {
    const note = channel && Object.hasOwn(notes, channel)
      ? notes[channel]
      : 'When the channel is unknown, design for a feed: one idea, one focal point, readable at thumbnail size.';
    return [
      'Design and write for the surface where the work will be seen. Build to the chosen canvas and its protected reading area.',
      `- ${note}`,
      stage === 'copy' ? '- Let the channel set the copy length and rhythm. The visual notes describe how the finished piece will be seen.' : '',
      '- Keep platform controls, handles, hashtags and swipe cues out of the artwork. Channel conventions can shape the separate caption or script.',
    ].filter(Boolean).join('\n');
  },
};
