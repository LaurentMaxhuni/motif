import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { skillPrompt, skills, skillsFor } from '../lib/creative/skills/index.ts';
import { agentPrompt, agents } from '../lib/creative/agents.ts';
import { buildImagePrompt, colorName } from '../lib/creative/image-prompt.ts';
import { assessComposition, needsRefinement } from '../lib/creative/audit.ts';
import type { CompositionMeasure, TextMeasure } from '../lib/creative/audit.ts';
import { finalizeCreative, planConcepts } from '../lib/creative/workflow.ts';
import { renderDesign } from '../lib/render.ts';
import { fixtureDesign, fixturePNG } from './fixtures.ts';

const image = `data:image/png;base64,${fixturePNG().toString('base64')}`;
const brand = { name: 'Aster', website: '', description: 'Ceramics studio', audience: 'Home cooks', voice: 'Warm', product: 'Stoneware', colors: ['#d95279', '#243c32'], image: '', source: 'Manual' };
// Deliberately broken: headline off canvas and pale, subhead collides with the CTA, brand tiny at the edge.
const brokenDesign = {
  imagePrompt: fixtureDesign.imagePrompt,
  html: '<main class="ad"><img data-asset="artwork"><h1>{{headline}}</h1><p class="sub">{{subhead}}</p><strong>{{cta}}</strong><small>{{brand}}</small></main>',
  css: '.ad{width:1080px;height:1080px;position:relative;background:#fff;font-family:Arial}.ad img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}h1{position:absolute;left:900px;top:100px;font-size:40px;color:#eee;margin:0;white-space:nowrap}.sub{position:absolute;left:40px;top:500px;font-size:38px;color:#e0b0a0;margin:0}strong{position:absolute;left:40px;top:505px;font-size:30px;color:#222}small{position:absolute;left:10px;bottom:10px;font-size:12px}',
};

test('skills are composed per workflow stage and content kind', () => {
  assert.equal(new Set(skills.map(skill => skill.id)).size, skills.length);
  const ids = (stage: Parameters<typeof skillsFor>[0], kind = 'Ad creative') => skillsFor(stage, { kind }).map(skill => skill.id);
  assert.deepEqual(ids('concept'), ['creative-direction', 'advertising', 'hallmark', 'taste-v2', 'graphic-design', 'color-and-light', 'brand-consistency', 'image-generation', 'channel-formats', 'human-voice']);
  assert.deepEqual(ids('brief'), ['creative-direction', 'advertising', 'hallmark', 'brand-consistency', 'channel-formats', 'human-voice']);
  assert.deepEqual(ids('copy', 'Email'), ['advertising', 'brand-consistency', 'channel-formats', 'human-voice']);
  assert.deepEqual(ids('layout'), ['creative-direction', 'advertising', 'hallmark', 'taste-v2', 'graphic-design', 'layout-and-space', 'typography', 'color-and-light', 'brand-consistency', 'image-generation', 'channel-formats', 'accessibility', 'human-voice']);
  assert.deepEqual(ids('layout', 'Email'), ids('layout'));
  assert.deepEqual(ids('critique'), ['taste-v2', 'graphic-design', 'layout-and-space', 'typography', 'color-and-light', 'brand-consistency', 'channel-formats', 'accessibility', 'visual-critique']);
  assert.deepEqual(ids('revision'), ['creative-direction', 'advertising', 'taste-v2', 'graphic-design', 'layout-and-space', 'typography', 'color-and-light', 'brand-consistency', 'channel-formats', 'accessibility', 'human-voice']);
  assert.ok(!skills.some(skill => skill.id === 'art-direction'));
  assert.ok(ids('copy', 'Email').includes('human-voice'));
  assert.match(skillPrompt('copy', { kind: 'Email' }), /no em dashes/);
  assert.doesNotMatch(skills.map(skill => typeof skill.instructions === 'string' ? skill.instructions : skill.instructions({ kind: 'Ad creative', channel: 'Instagram' })).join(''), /—/);
  assert.ok(ids('critique').includes('visual-critique') && !ids('critique').includes('advertising'));
  assert.ok(!ids('layout').includes('visual-critique'));
  // Copy stays verbal, but a hybrid Email design still needs the visual rules.
  assert.ok(!ids('copy', 'Email').includes('typography'));
  assert.ok(!ids('brief', 'Email').includes('layout-and-space'));
  assert.ok(ids('layout', 'Email').includes('layout-and-space'));
  const prompt = skillPrompt('copy', { kind: 'Social post', channel: 'LinkedIn' });
  assert.match(prompt, /^You are a senior copywriter/);
  assert.match(prompt, /LinkedIn feed: professional context/);
  assert.match(prompt, /# Precedence/);
  assert.match(prompt, /the contract wins/);
});

test('every stage has a detailed designer system prompt', () => {
  const stages = Object.keys(agents).sort();
  assert.deepEqual(stages, ['brief', 'concept', 'copy', 'critique', 'layout', 'revision']);
  for (const stage of stages) {
    const prompt = agentPrompt(stage as keyof typeof agents);
    assert.match(prompt, /^You are /, stage);
    assert.ok(prompt.length >= 900, `${stage} prompt is only ${prompt.length} characters`);
    assert.doesNotMatch(prompt, /—/, `${stage} prompt contains an em dash`);
    assert.ok(skillsFor(stage as keyof typeof agents, { kind: 'Ad creative' }).length > 0, `${stage} has no skills`);
  }
  const layout = skillPrompt('layout', { kind: 'Ad creative', channel: 'Instagram' });
  assert.match(layout, /^You are the senior art director and designer/);
  assert.match(layout, /# Specialist skills/);
  assert.match(layout, /Size the display headline by word count/);
  assert.match(layout, /guarantee separation with a solid brand-color block/);
  assert.match(layout, /# Precedence/);
  assert.match(layout, /the contract wins/);
  assert.match(layout, /Return only the required JSON object/);
  assert.ok(layout.length < 18000, `layout prompt grew to ${layout.length} characters`);
});

test('image prompts are art directed, provider bounded and never ask for text', () => {
  assert.equal(colorName('#243c32'), 'deep green');
  assert.equal(colorName('#d95279'), 'pink');
  assert.equal(colorName('#f7f7f5'), 'off-white');
  assert.equal(colorName('bad'), '');
  const prompt = buildImagePrompt({ prompt: 'Editorial still life of a stoneware bowl', artDirection: 'Soft window light from the left', brandColors: brand.colors, provider: 'local' });
  assert.match(prompt, /^Editorial still life of a stoneware bowl\. Art direction: Soft window light/);
  assert.match(prompt, /pink, deep green/);
  assert.match(prompt, /no text, letters, numbers, logos/);
  const long = buildImagePrompt({ prompt: 'A detailed scene. '.repeat(300), artDirection: 'x'.repeat(500), brandColors: brand.colors, provider: 'cloudflare', size: { width: 1080, height: 1920 } });
  assert.ok(long.length <= 2048);
  assert.match(long, /1080x1920 ad.*room to crop the sides/);
  assert.match(long, /no text, letters, numbers, logos/);
});

const text = (patch: Partial<TextMeasure>): TextMeasure => ({ role: 'text', label: 'p', text: 'Words', fontSize: 28, fontWeight: 400, fontFamily: 'arial', color: [20, 20, 20, 1], rects: [{ x: 80, y: 600, w: 400, h: 36 }], hidden: false, clipped: false, aided: false, ...patch });
const measure = (texts: TextMeasure[]): CompositionMeasure => ({ width: 1080, height: 1080, texts, artworkCoverage: 0.5 });

test('audit scoring rewards clean hierarchy and flags measurable defects', () => {
  const clean = measure([
    text({ role: 'headline', label: 'h1', text: 'Slow mornings', fontSize: 120, fontWeight: 700, rects: [{ x: 80, y: 120, w: 760, h: 130 }] }),
    text({ role: 'cta', label: 'strong', text: 'Shop the cups', rects: [{ x: 80, y: 900, w: 220, h: 36 }] }),
  ]);
  const light = clean.texts.map(() => Array(40).fill(0.95));
  assert.deepEqual(assessComposition(clean, light), { score: 100, issues: [] });

  const weak = measure([
    text({ role: 'headline', label: 'h1', fontSize: 40, rects: [{ x: 80, y: 120, w: 600, h: 50 }] }),
    text({ role: 'cta', label: 'strong', rects: [{ x: 80, y: 130, w: 300, h: 40 }] }),
  ]);
  const audit = assessComposition(weak, weak.texts.map(() => Array(40).fill(0.02)));
  const codes = audit.issues.map(issue => issue.code);
  assert.ok(codes.includes('overlap') && codes.includes('contrast') && codes.includes('hierarchy'), codes.join());
  assert.equal(audit.issues[0].severity, 'critical');
  assert.ok(needsRefinement(audit));
  assert.ok(assessComposition(measure([text({ role: 'headline', fontSize: 120 })])).issues.some(issue => issue.code === 'missing-cta'));
});

test('audit enforces the skill minimums for type size and safe margins', () => {
  const small = assessComposition(measure([
    text({ role: 'headline', fontSize: 120, rects: [{ x: 80, y: 120, w: 760, h: 130 }] }),
    text({ role: 'cta', label: 'strong', fontSize: 20, rects: [{ x: 80, y: 900, w: 220, h: 30 }] }),
  ]));
  assert.ok(small.issues.some(issue => issue.code === 'tiny-text'));
  const edge = assessComposition(measure([
    text({ role: 'headline', fontSize: 120, rects: [{ x: 40, y: 120, w: 760, h: 130 }] }),
    text({ role: 'cta', label: 'strong', rects: [{ x: 80, y: 900, w: 220, h: 36 }] }),
  ]));
  assert.ok(edge.issues.some(issue => issue.code === 'edge'));

  const vertical = assessComposition({ ...measure([
    text({ role: 'headline', fontSize: 120, rects: [{ x: 80, y: 320, w: 760, h: 130 }] }),
    text({ role: 'cta', rects: [{ x: 80, y: 1500, w: 220, h: 36 }] }),
  ]), height: 1920 });
  assert.deepEqual(vertical.issues.map(issue => issue.code), ['overlay-margin']);
  assert.ok(needsRefinement(vertical));
});

test('rendering audits real pixels: clean fixtures pass, broken layouts are diagnosed', async () => {
  const good = await renderDesign({ title: 'Good', design: fixtureDesign, headline: 'Slow mornings', cta: 'Explore', subhead: 'Made with intention', image }, brand);
  assert.equal(good.audit?.score, 100, JSON.stringify(good.audit));
  const bad = await renderDesign({ title: 'Bad', design: brokenDesign, headline: 'Slow mornings', cta: 'Explore', subhead: 'Made with intention', image }, brand);
  const codes = new Set(bad.audit!.issues.map(issue => issue.code));
  for (const code of ['off-canvas', 'contrast', 'overlap', 'tiny-text', 'hierarchy']) assert.ok(codes.has(code), code);
  assert.ok(needsRefinement(bad.audit!));
});

test('website-hero layouts are diagnosed as web grammar and sent to refinement', async () => {
  // Mirrors a real generated "post": nav row, eyebrow, text column beside the artwork, button, UI cards, footer links.
  const hero = {
    imagePrompt: fixtureDesign.imagePrompt,
    html: '<main class="ad"><header><b>{{brand}}</b><span class="nav">Ideas, in progress</span></header><section class="copy"><small>A little direction goes a long way</small><h1>{{headline}}</h1><p>{{subhead}}</p><strong>{{cta}}</strong></section><div class="art"><img data-asset="artwork"><div class="card one">Who for</div><div class="card two">What next</div></div><footer>Choose a direction → Make it yours</footer></main>',
    css: '.ad{width:1080px;height:1080px;position:relative;background:#fff6e5;color:#0d2c45;font-family:Arial}header b{position:absolute;left:72px;top:68px;font-size:24px}.nav{position:absolute;right:72px;top:72px;font-size:16px;letter-spacing:2px}.copy{position:absolute;left:72px;top:260px;width:430px}.copy small{font-size:16px;color:#c2410c}.copy h1{font-size:80px;line-height:1;margin:20px 0}.copy p{font-size:24px}.copy strong{display:inline-block;background:#0d2c45;color:#fff;padding:20px 28px;font-size:20px}.art{position:absolute;left:560px;top:190px;width:450px;height:640px}.art img{width:100%;height:100%;object-fit:cover}.card{position:absolute;background:#fff;padding:20px;font-size:18px}.one{left:0;top:150px}.two{right:0;top:420px}footer{position:absolute;left:72px;bottom:46px;font-size:16px}',
  };
  const result = await renderDesign({ title: 'Hero', design: hero, headline: 'Start with a better question', cta: 'Try the idea lab', subhead: 'Three starting ideas.', image }, brand);
  const web = result.audit!.issues.filter(issue => issue.code === 'web-layout').map(issue => issue.message).join(' ');
  assert.match(web, /navigation bar/);
  assert.match(web, /website hero/);
  assert.match(web, /separate text blocks/);
  assert.ok(needsRefinement(result.audit!));
});

async function modelServer(respond: (input: any, system: string) => unknown) {
  const calls: any[] = [];
  const server = http.createServer(async (req, res) => {
    let raw = ''; for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw); calls.push(body);
    const content = respond(JSON.parse(body.messages.at(-1).content), body.messages[0].content);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] }));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const settings = { textEndpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, textModel: 'fixture', imageEndpoint: 'http://127.0.0.1:9/v1', imageModel: 'fixture' };
  return { calls, settings, close: () => new Promise(resolve => server.close(resolve)) };
}

test('review refines failing designs once, keeps copy, and only accepts improvements', async t => {
  const model = await modelServer((input, system) => {
    assert.equal(input.task, 'design-refinement');
    assert.match(system, /## Visual critique/);
    assert.ok(input.findings.some((finding: string) => finding.startsWith('[critical]')));
    // Attempt to rewrite the copy as well; the workflow must ignore it.
    return { headline: 'Changed copy', design: { ...fixtureDesign, imagePrompt: 'ignored' } };
  });
  t.after(model.close);
  const item = { kind: 'Ad creative', channel: 'Instagram', title: 'Broken', headline: 'Slow mornings', cta: 'Explore', subhead: 'Made with intention', image, design: brokenDesign };
  const stages: string[] = [];
  const result = await finalizeCreative(item, { settings: model.settings, brand, concept: 'Route 1: Quiet rituals', onStage: stage => stages.push(stage) });
  assert.deepEqual(stages, ['render', 'review']);
  assert.equal(model.calls.length, 1);
  assert.equal(result.headline, 'Slow mornings');
  assert.equal(result.design.css, fixtureDesign.css);
  assert.equal(result.design.imagePrompt, brokenDesign.imagePrompt);
  assert.equal(result.review?.score, 100);
  assert.equal(result.review?.concept, 'Route 1: Quiet rituals');
  assert.ok(result.rendered?.startsWith('data:image/png;base64,'));

  // A refinement that is no better (or unreadable) is discarded; the original stays.
  const worse = await modelServer(() => 'not json');
  t.after(worse.close);
  const kept = await finalizeCreative(item, { settings: worse.settings, brand });
  assert.equal(kept.design.css, brokenDesign.css);
  assert.ok(kept.review!.score! < 70 && kept.review!.issues.length > 0);
});

test('concept planning returns one distinct route per draft and degrades gracefully', async t => {
  const model = await modelServer((input, system) => {
    assert.equal(input.task, 'creative-plan');
    assert.match(system, /## Creative direction/);
    assert.match(system, /exactly 2 concepts, each a genuinely different route/);
    return { concepts: [{ name: 'A', idea: 'One', artDirection: 'Light', extra: 'dropped' }, { name: 'B', idea: 'Two' }, { name: 'C', idea: 'Three' }] };
  });
  t.after(model.close);
  const concepts = await planConcepts(model.settings, brand, { kind: 'Ad creative', count: 2, brief: '' });
  assert.deepEqual(concepts?.map(concept => concept.name), ['A', 'B']);
  assert.equal(concepts?.[0].artDirection, 'Light');
  assert.ok(!('extra' in concepts![0]));
  const broken = await modelServer(() => 'no plan here');
  t.after(broken.close);
  assert.equal(await planConcepts(broken.settings, brand, { kind: 'Ad creative', count: 1, brief: '' }), undefined);
});
