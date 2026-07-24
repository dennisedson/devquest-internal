# episode-1-demo — an authentic user setup for filming

Goal: film Episode 1 from a project that looks exactly like what a real
developer gets from `ntn workers new` — real template, real agent skills,
real structure — with just our two capabilities (`docsSync` + `recommendDoc`)
dropped in.

**Why we don't ship the template files in this repo:** the genuine template
(with its `.agents/skills/` and the `.claude/skills` symlink) comes from the
CLI. Hand-copying an approximation would put counterfeit "Notion" files in the
repo. So this folder holds only our overlay — `src/index.ts` — plus these
instructions. You generate the authentic scaffold once.

## Build the authentic project (do this before filming)

```bash
# 1. Scaffold the REAL template — this is the "what a user has" moment
ntn workers new episode1-demo
cd episode1-demo

# 2. Overlay our two capabilities: replace the scaffold's example src/index.ts
#    with the one in this folder (episode-1-demo/src/index.ts).
#    Everything else the scaffold generated stays as-is.

# 3. Verify and deploy
npm install
npm run check
ntn workers deploy          # name it: episode1-demo
ntn workers sync trigger docsSync
ntn workers sync status
```

## What the real scaffold contains (so you know what you're filming)

From the template's own `.agents/INSTRUCTIONS.md`:

```
episode1-demo/
├── src/index.ts        # the worker + capabilities  ← we overlay this
├── .agents/
│   ├── INSTRUCTIONS.md # the agent's guide to the whole Workers SDK
│   └── skills/         # ← the /sync skill lives HERE
├── .claude/
│   └── skills/         # compatibility SYMLINK → ../.agents/skills
├── .examples/          # sync, tool, automation, OAuth, webhook samples
├── AGENTS.md           # one-liner pointing at .agents/INSTRUCTIONS.md
├── CLAUDE.md           # same pointer, for Claude Code
├── package.json
├── tsconfig.json
└── workers.json        # CLI config (generated)
```

This confirms the script's claim: **the scaffold ships a `/sync` skill for
your coding agent** — it's in `.agents/skills/`. On camera you can open that
folder to prove it, and if you use the skill to draft the sync, the line "my
coding agent wrote the first draft, the CLI ships a skill for exactly that"
becomes literally true and first-hand.

## Filming beats (maps to VIDEO-SCRIPT-SERIES.md)

- **Fresh-scaffold shot:** `ntn workers new` in the real project — show the
  file tree above, and briefly open `.agents/skills/` to reveal the sync skill.
- **The Primitive beat:** `src/index.ts` open, held on `worker.database(...)`
  then `worker.sync(...)`. ~85 lines — the whole file fits on a screen.
- **The Build beat:** `ntn workers deploy` → `sync trigger docsSync` →
  `sync status` (healthy + DB link) → open the "Docs Index" database.
- **The tool beat:** show ONLY the `worker.tool` block, held on the `schema`.
  Do not show the `fetchDocs` helper — it's plumbing.

## This folder's src/index.ts

It's the runnable overlay: `docsSync` (indexes Notion's docs) + `recommendDoc`
(keyword title search over that database). It has its own package.json and
tsconfig so you can `npm run check` it standalone, but for filming you paste it
into the real scaffold (which brings its own package.json/tsconfig — keep the
scaffold's, just swap the src file).

## Coexistence & credits

- Deploy as `episode1-demo` — it won't collide with the real DevQuest worker
  (different database title: "Docs Index" vs "DevQuest Docs Knowledge Base").
- Workers are free; only Custom Agent *conversations* cost credits. Capture the
  tool-beat agent chat in the same credited session as the intro montage.

## If the scaffold does NOT contain a sync skill

Betas drift. If `ntn workers new` produces no `.agents/skills/` sync skill,
that's a real finding — the README promises one. Note it in INTERVIEW-NOTES and
change the script line to "I wrote this one by hand" (the honesty comment is
already in the script).
