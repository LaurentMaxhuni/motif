# AI creative workflow — first milestone

Describe an ad or social poster, receive a complete AI design, request changes in plain language, save, and export PNG. No layout picker, color picker, design code, or manual composition controls in the creative editor. Existing creations remain readable and revisable.

Use the existing local text model, artwork model, validated HTML/CSS renderer, SQLite storage, and version checks. The original implementation used local models; text generation now also supports explicit CLI-provider selection as described in [CLI providers](cli-providers.md). Artwork also supports [Cloudflare and local image providers](image-providers.md). Compare AI-generated compositions plus artwork (chosen: existing renderer keeps text readable) with a single generated bitmap (requires a different editing contract and less reliable lettering).

Revision returns an unsaved preview. Save is explicit. Preserve artwork by default; offer an explicit option to generate new artwork. Invalid model output, unavailable models, stale versions, and closed/reopened editors must not overwrite saved work or another editor. Changed designs return to Draft and clear scheduled dates so old approval does not cover new content. Calendar expansion and publishing remain later milestones.

Acceptance: complete AI creation is the studio default, prompt-based revision changes the preview, save survives reload, PNG downloads at the selected dimensions, errors preserve the previous preview and request, mobile works, and existing workflows retain coverage. Fixture success proves integration contracts; actual model quality requires a running text/image engine and is reported separately.

## Agency workflow and creative skills

HTML/CSS + image generation runs as an agency-style pipeline (`lib/creative/workflow.ts`):

1. **Concept** — one text-model call develops a distinct creative route per draft: audience insight, single idea, composition route, hierarchy, typography, color strategy and art direction. If a model cannot return a usable plan, design continues without one.
2. **Copy and layout** — the design call executes concept *N* for draft *N* and writes the HTML/CSS composition plus an artwork brief.
3. **Artwork** — `buildImagePrompt` turns the brief into a provider-ready prompt: art direction from the concept, brand colors as named colors (image models ignore hex), framing and crop guidance for square source artwork and a non-negotiable no-text rule, bounded to the provider's limit (2,048 characters for Cloudflare, 4,000 otherwise).
4. **Render and audit** — the existing sandboxed renderer screenshots the design, then measures it in the same browser (`lib/creative/audit.ts`): text outside the canvas, clipped or overlapping text, contrast sampled from the actual pixels behind each text element (text hidden, WCAG thresholds), headline dominance, placement margins, tiny text, typeface/size count, copy load and artwork presence. Scores start at 100 (critical −30, major −12, minor −4).
5. **Refine** — when there is a critical issue, a web-style layout finding, an overlay margin finding or a score below 70, one design-only refinement call receives the measured findings. Copy and artwork never change in this pass, and the refined version is kept only if it scores higher.

The concept and quality check are stored as `review` on the creation and shown in the editor. AI revisions run the same render → audit → refine steps; saving a manually edited design refreshes the score.

### Agents

Each workflow stage is a named agent with a full system prompt in `lib/creative/agents.ts`: strategist (brief), creative director (concept), senior copywriter (copy), senior art director and designer (layout), design lead (critique) and senior art director for revisions (revision). A prompt defines the agent's identity, responsibilities, working order and quality bar rather than a one-line role. `skillPrompt(stage, { kind, channel, size })` combines that prompt with the specialist skills for the stage and context, then closes with a precedence block: the output contract that follows is the only valid response, and skills never override it.

### Skills

Craft knowledge lives in small, provider-independent modules under `lib/creative/skills/`. The current library covers:

- creative direction
- advertising and copywriting
- Hallmark material and concept
- Taste Skill v2 restraint and finish
- graphic design and composition
- layout, grid and negative space
- typography
- color and light
- brand consistency
- image direction and prompt writing
- channel formats
- legibility and accessibility
- human voice (no AI tells)
- visual critique

Each skill declares the workflow stages it serves (`brief`, `concept`, `copy`, `layout`, `critique`, `revision`) and optionally the content kinds it applies to. Visual craft applies to visual kinds and to every stage that edits a rendered canvas, so an Email design still gets layout and typography while Email copy does not. `skillPrompt` composes the stage agent prompt and the applicable skills in registry order: broad direction first, craft details next, quality control last. Output contracts stay with the calling code and always win over both agents and skills.

To add an agent, add its full prompt to `agents.ts`; the `Record<SkillStage, Agent>` type makes a missing stage a compile error. To add a skill, create a module exporting a `Skill` and add it to the registry in `skills/index.ts`. Keep skills focused on craft standards and leave output formats to the stage contracts. Each rule has one owner: placement defines dimensions, insets and minimum sizes, layout protects the text zones, typography defines the type hierarchy, and channel formats guides how the work reads on each platform. The layout prompt is the longest at roughly 17,000 characters because it combines composition, typography, color, accessibility, channel and image-direction guidance; models with small context windows may need a larger context setting.

Every step uses the configured text provider (local endpoint or CLI) and image provider, so no stage depends on a specific model. Fixture tests verify the contracts and the audit against rendered pixels; real model quality still depends on the models you run.

### Human voice and the brief builder

The `human-voice` skill applies to every stage that writes words (brief, concept, copy, layout, revision). It bans the most recognisable AI writing tells: words such as "elevate", "unlock", "seamless" and "delve", "not just X, it's Y" reversals, rhythmic triplets, rhetorical-question openers, em dashes, exclamation marks and Title Case headlines, and asks for concrete details from the brand data instead.

**Help me write a brief** in the studio calls `POST /api/brief` (`{brandId, kind, idea?, audience?, details?, current?}`). With a writing AI connected, the `brief` stage turns a rough idea, or nothing, into a labelled brief (goal, audience, message, proof, call to action, visual direction, tone) grounded in the Brand DNA, which the person can edit before using. Without a model, the dialog assembles the brief from the fields.

### Choosing models

Settings lists models for the selected writing AI automatically: Codex from its local model cache, Claude Code's aliases, OpenCode (`opencode models`), Pi (`pi --list-models`), OMP (`omp models`) and a local Ollama or LM Studio server from its `/models` endpoint. Listing never sends a prompt. Any model can still be typed by name. Each provider shows setup steps and Fast, Balanced and Best quality model recommendations. The recommendations are starting points. Choose an available model in your provider’s list or enter its exact ID.
