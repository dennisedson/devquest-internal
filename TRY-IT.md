# Build your own DevQuest-style Worker in ~15 minutes

You watched the video — here's how to build the same primitives yourself:
a **sync** that fills a Notion database from an external source, and a
**tool** your Custom Agent can call. No prior Notion API experience assumed.

## Prerequisites (5 min)

1. A Notion workspace on **Business or Enterprise** (Workers requirement).
   Workspace owner: Settings → Features → **Workers** → activate.
2. Install the Notion CLI and log in:
   ```bash
   curl -fsSL https://ntn.dev | bash
   ntn login
   ```
3. Node 22+.

## 1. Scaffold a worker (1 min)

```bash
ntn workers new my-first-worker
cd my-first-worker
```

You get a `src/index.ts` that exports one `Worker` instance. Everything you
build registers on it.

## 2. A sync: pull real data into a Notion database (5 min)

A sync is a function that fetches something and returns rows. Notion creates
and manages the database, schedules the runs, and handles pagination state.
This one indexes Notion's own docs (the heart of DevQuest):

```typescript
import { Worker } from "@notionhq/workers";
import * as Builder from "@notionhq/workers/builder";
import * as Schema from "@notionhq/workers/schema";

const worker = new Worker();
export default worker;

const docs = worker.database("docs", {
	type: "managed",
	initialTitle: "Docs Index",
	primaryKeyProperty: "URL",
	schema: {
		properties: {
			Title: Schema.title(),
			URL: Schema.richText(),
			Link: Schema.url(),
		},
	},
});

worker.sync("docsSync", {
	database: docs,
	mode: "replace",
	schedule: "1d",
	execute: async () => {
		const text = await (await fetch("https://developers.notion.com/llms.txt")).text();
		const entries = [...text.matchAll(/^- \[(.+?)\]\((\S+?)\.md\)/gm)]
			.map(([, title, url]) => ({ title, url }));
		return {
			changes: entries.map((e) => ({
				type: "upsert" as const,
				key: e.url,
				properties: {
					Title: Builder.title(e.title),
					URL: Builder.richText(e.url),
					Link: Builder.url(e.url),
				},
			})),
			hasMore: false,
		};
	},
});
```

Deploy and run it:

```bash
ntn workers deploy
ntn workers sync trigger docsSync
ntn workers sync status        # watch it; the DB link appears here
```

Open the database in Notion: ~160 docs pages, refreshed daily, forever.

## 3. A tool: give your Custom Agent a new ability (4 min)

Tools are typed TypeScript functions. The schema builder (`j`) documents the
inputs for the agent AND validates them at runtime:

```typescript
import { j } from "@notionhq/workers/schema-builder";

worker.tool("recommendDoc", {
	title: "Recommend a Doc",
	description: "Suggest a docs page matching a topic keyword.",
	schema: j.object({
		topic: j.string().describe("What the developer wants to learn about."),
	}),
	hints: { readOnlyHint: true },
	execute: async ({ topic }, { notion }) => {
		// context.notion is a preauthenticated Notion API client —
		// query the synced database, filter by the topic, return matches.
		// (See src/index.ts in this repo for the full ranking version.)
		return { suggestion: `Search the Docs Index database for "${topic}"` };
	},
});
```

```bash
ntn workers deploy
ntn workers exec recommendDoc -d '{"topic":"webhooks"}'   # test from the CLI
```

Then in Notion: create a Custom Agent, attach your worker's tools from its
configuration, and write the agent's instructions in plain English. The
pattern that makes this work well: **tools do the deterministic work; the
agent decides when to call them and how to talk about the results.**

## 4. Where to go from here

- This repo is the full-scale version: 13 tools, 2 syncs, persona-ranked
  reading paths, living guide pages, a weekly insights digest. `src/index.ts`
  is heavily commented — steal from it.
- `simulate/LOCAL-TESTING.md` shows how to test everything from the CLI
  without spending agent credits.
- Official docs: developers.notion.com/workers — quickstart, syncs, tools,
  webhooks, OAuth, secrets.

Gotchas we hit so you don't have to: managed sync databases can't be written
by tools (create regular databases via the API for tool state); the runtime
SDK is v5 (`dataSources.query`, `initial_data_source`) even where older doc
examples show 2022-era shapes; and share any manually created pages with your
worker's connection or its searches will quietly return nothing.
