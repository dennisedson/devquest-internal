# episode-1-demo — the clean project you film

This is a self-contained minimal worker: exactly the code shown in Episode 1
(`docsSync` + `recommendDoc`), with none of the full product's other 12 tools
on screen. Film scaffolding and deploying from here so nothing off-topic is
visible.

It's the runnable twin of `../TRY-IT.md` (which has the same code, annotated
line by line for viewers).

## Before recording

```bash
cd episode-1-demo
npm install
npm run check          # tsc --noEmit — should pass clean
```

Deploy it as its OWN worker so it never collides with the real DevQuest worker:

```bash
ntn workers deploy     # when prompted for a name, use: episode1-demo
ntn workers sync trigger docsSync
ntn workers sync status            # prints the "Docs Index" database link
```

Then test the tool from the CLI, and once in a Custom Agent:

```bash
ntn workers exec recommendDoc -d '{"topic":"webhooks"}'
```

## Filming notes (maps to VIDEO-SCRIPT-SERIES.md)

- **The Primitive beat:** have `src/index.ts` open, scrolled to `worker.sync`.
  ~60 lines total — the whole file fits in a couple of screens, which is the
  point ("this is all of it").
- **The Build beat:** the real terminal sequence is exactly
  `ntn workers new` (show the FRESH scaffold on a throwaway, then cut to this
  finished project) → `ntn workers deploy` → `sync trigger` → `sync status`.
  Tip: pre-run `npm install` off-camera so `deploy` isn't waiting on it.
- **The tool beat:** show ONLY the `worker.tool` block — specifically the
  `schema` (the typed input) — then cut to the agent chat calling it. Do not
  show the `fetchDocs` helper on camera; it's plumbing.
- **Fresh-scaffold shot:** to show `ntn workers new` producing an empty
  project without leaving clutter, run it in `/tmp` and delete after — you
  only need 3 seconds of the generated file tree.

## Honesty note

If you hand-write the sync on camera rather than having a coding agent draft
it, adjust the narration accordingly (see the comment in the script). This
file is here so the ON-SCREEN code is clean and real — not to misrepresent how
it was built.

## Two workers now exist in your workspace

- **DevQuest** (the real one, deployed from `../`)
- **episode1-demo** (this one)

They share nothing. The demo's database is titled "Docs Index"; the real one
is "DevQuest Docs Knowledge Base". Delete the demo worker after filming with
`ntn workers` teardown if you want a clean workspace for the live-agent takes.
