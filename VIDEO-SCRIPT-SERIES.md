# Option B — "Onboarding Myself" (series pilot)

The submission video framed as **Episode 1 of a serialized build log**. The
series bible below is part of the pitch: it shows the panel a DevRel content
program, not just a demo. Episode 1 goes narrow and deep on the platform's
newest surface — **Workers, syncs, and the ntn CLI** — and the season map
carries the breadth.

Why this framing works for the rubric:
- **Novelty:** the submission isn't a demo, it's a pilot — with a season the
  panel can greenlight. The candidate is already doing the job.
- **Usefulness:** each episode teaches one primitive deeply; episode 1 is the
  tutorial for the exact features announced at Dev Day.
- **Clarity:** narrow scope = real teaching depth. One primitive, fully
  explained, with TRY-IT.md as homework.

---

## Series bible

**Title:** *Onboarding Myself* (working title — alt: *DevQuest Build Log*)

**Premise:** "I'm learning Notion's brand-new developer platform by building
the tool that teaches it — and filming everything, including the parts that
break." Authentic build log, one platform primitive per episode, honest about
friction (each episode files real platform feedback).

**Format conventions (every episode):**
- **< 5 minutes.** Cold-open hook → "The Primitive" (teach one concept) →
  "The Build" (real code, real deploy) → "Gotcha of the Week" (one finding
  from INTERVIEW-NOTES, with the workaround) → "Try It" close (repo +
  TRY-IT.md + what's next episode).
- Real terminal, real workspace, no mockups. Jump-cut waits, name the latency.
- Spoken numbers verified against the repo before each recording.

**Season map** (each episode ships with the matching code in the repo):

| Ep | Title | Platform surface | Repo features |
|---|---|---|---|
| **1** | "Sync the docs" — **the submission** | Workers, syncs, managed DBs, ntn CLI | docs_index, docsKb |
| 2 | "Thirteen rules, no decision tree" | Custom Agents + worker tools | persona tools, system prompt |
| 3 | "The living guide" | Blocks API, pages from tools | guide-page tools |
| 4 | "It knows where you work" | Reading workspace content | company/team context |
| 5 | "Any docs, not just Notion's" | Pacers, multi-source syncs, parsers | doc sources, OpenAPI/sitemap |
| 6 | "The goldmine" | Weekly syncs, pageContentMarkdown | insights digest |
| 7 | "Testing agents for free" | exec --local, CLI-as-agent-surface | simulator, smoke suite |
| 8 | "Fifteen things I'd tell the Workers team" | — | INTERVIEW-NOTES |

Episode 8 is the advocacy finale — the season's collected findings, each with
a proposed fix. (For the panel: this is the series a founding developer
advocate would actually run.)

---

## Episode 1 script — "Sync the docs"

Target: **4:15–4:40. HARD CAP 5:00.**

### 0:00–1:20 — Cold open (Dennis's intro)

[developers.notion.com, slow scroll during the docs lines. Cut to the
choose-your-own-adventure beat with a montage flash: persona DB filling, a
guide page, the insights digest — the "grows with them" line lands over the
guide page shot.]

> "Okay — I did the most stereotypical developer thing possible. I built a
> tool… to learn a tool. Tell me you can't relate. I wanted to learn
> Notion's new developer platform, so I went to the docs. And the docs are
> good — there's even an AI chat, which is great when you have a specific
> problem to solve. But I didn't have a specific problem yet. I didn't know
> where to start. The getting-started guide is one-size-fits-all, and I
> wanted something fitted to me. Which reminded me of those old
> choose-your-own-adventure books — what if the docs worked like that?
> What if I built it — and used building it to learn the platform? So I did.
>
> And somewhere mid-build, it hit me: this is what developer onboarding
> needs, and Notion is the perfect place for it. Your company writes
> instructions once — company-wide, then per team, each with its own stack
> and goals. A new engineer asks a custom agent 'how do I start?' and gets
> a guided path that ends in a working build — and grows as they grow.
> Engineer teed up, manager tracking progress, all inside Notion.
>
> I'm going to show you how I built my Notion app *with* Notion. It's too
> much for one video — so this is a series, one tool from the platform's
> toolbox per episode. And we start at the beginning: the CLI, and Workers."

### 1:20–2:10 — The Primitive: Workers and syncs

[Editor: episode-1-demo/src/index.ts. HOLD on the `worker.database(...)` block
for the "declare the database" line, then scroll to `worker.sync` for the rest.
Whole file is ~85 lines — film from the clean demo project, NOT the full repo.]

> "For the app to work, I need to grab all the docs and categorize them.
> This is where Notion's **Workers** shine. A worker is a small TypeScript
> function you add capabilities to and push to Notion — they host it, run
> it, do all the boring work. And here's the part that got me: I **declare
> the database right here in code** — this block — and Notion creates it,
> owns its schema, even migrates it when I add a column later. I never touch
> a database API. Then a **sync** fills it: my function fetches Notion's docs
> index, returns rows, and the runtime handles the schedule and the
> pagination. Each row gets tagged with a category, a difficulty, and who
> it's for. Let's spin it up."

### 2:10–3:05 — The Build: scaffold → build → deploy

[Terminal, real commands, real output. Film from episode-1-demo/ (deploy name:
episode1-demo). Show ntn workers new on a throwaway in /tmp for the fresh-scaffold
beat, then cut to the finished demo project. See episode-1-demo/README.md.]

> "`ntn workers new` scaffolds the project."

[`ntn workers new` → show the generated files briefly.]

> "My coding agent wrote the first draft — the CLI ships skills for exactly
> that, and the platform assumes agent-written code. Then one command ships
> it."

[`ntn workers deploy` → then `ntn workers sync trigger docs_index` →
`ntn workers sync status` showing healthy + the database link.]

> "Deployed, triggered, healthy — and there's my database link. No YAML, no
> scheduler, no server. That's it. Seriously."

[Open the database in Notion: 160 rows, categories, difficulties.]

> "All the Notion docs, classified, refreshing daily. When Notion ships new
> docs — and they did, twice, while I was building this — the database just
> picks them up."

<!-- The "/sync skill" is real: a fresh `ntn workers new` scaffold ships it in
     .agents/skills/ (with .claude/skills as a symlink). Film from that real
     scaffold (see episode-1-demo/README.md) so the claim is first-hand — open
     .agents/skills/ on camera as proof. Honesty check: if you actually
     hand-wrote the sync, swap the line to "I wrote this one by hand, but the
     scaffold ships a /sync skill so your coding agent can." -->


### 3:05–3:45 — One tool, to close the loop

[Editor: episode-1-demo — show ONLY the worker.tool block, held on the `schema`
lines as the "typed inputs" line is spoken. Do NOT show the execute helper.
Then cut to Notion agent chat.]

> "Syncs get data in; **tools** let agents act on it. A tool is a typed
> TypeScript function your Custom Agent can call — and this little schema is
> doing double duty: it's the TypeScript type for my inputs AND the
> validation the agent's calls run through. Attach the worker to an agent,
> and now a conversation can do this—"

[Agent chat: "I'm new to the API, Python, building an automation" → ranked,
beginner-appropriate doc list appears.]

> "Deterministic ranking, conversational delivery. Notion's team frames
> tools as taking workflows from 'the agent will probably do the right
> thing' to a guarantee — that split is the whole architecture of this
> series."

### 3:45–4:05 — Gotcha of the Week (tightened)

[Terminal: the InvalidToolOutputError, briefly.]

> "Every episode, one real gotcha. This week: tool output schemas are
> enforced strictly — add a field to your return without updating the
> schema, and the whole call 400s. Fair contract, brutal failure mode.
> Filed, with a proposed fix — one of fifteen findings coming this season."

### 4:05–4:40 — Try It + next time

[End card assembling: repo URL, TRY-IT.md, episode 2 title.]

> "Everything's in the repo — including the exact worker you just watched me
> build, and a fifteen-minute guide with every line commented. `ntn workers
> new` and you're where I started. Next episode: how thirteen rules of plain
> English replaced every decision tree I would have written — Custom Agents,
> and the persona system. I built DevQuest to onboard myself to this
> platform. It's working. See you in episode two."

### Timing budget

| Beat | Time | Running |
|---|---|---|
| Cold open (Dennis's intro, absorbs the stakes montage) | 1:20 | 1:20 |
| The Primitive | 0:50 | 2:10 |
| The Build | 0:55 | 3:05 |
| One tool | 0:40 | 3:45 |
| Gotcha of the Week | 0:20 | 4:05 |
| Try It + tease | 0:35 | 4:40 |

Ceiling is 4:40 on paper — rehearse the intro against a stopwatch FIRST;
it's the beat most likely to run long. If it lands over 1:25, reclaim time
there before touching anything else. Then, in order: trim the gotcha, trim
the tool beat's agent-chat moment. Never trim The Primitive or The Build —
they are the episode.

---

## Choosing between Option A and Option B

**Option A** (`VIDEO-SCRIPT.md`, three-act story): breadth — the panel sees
the full product vision including the insights flywheel in one sitting.
Strongest if you think the panel will only ever watch this one video.

**Option B** (this file): depth + program thinking — the panel sees a DevRel
content strategy and a genuinely followable Workers tutorial, with the
product breadth carried by the season map and a 20-second montage. Strongest
on rubric criterion 3, and it positions the interview itself as "episode 2":
they'll want to hear the rest of the season.

Both end at TRY-IT.md; both stay under 5:00; both use only footage the
current build can produce. Decide after rehearsing each once — the one you
can deliver naturally is the right one.
