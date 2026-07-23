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

// worker.database() declares a database that the runtime owns and manages.
// The runtime creates it on first deploy and migrates the schema if you
// add columns later — you never call databases.create() manually.
const docs = worker.database("docs", {
	// "managed" means the sync controls this database's contents.
	// The alternative is "external" (an existing DB you point at by ID).
	type: "managed",

	// The Notion page title that appears in the sidebar.
	initialTitle: "Docs Index",

	// The property used as the unique key for upserts. Every row you return
	// from execute() is matched against this key — existing rows are updated,
	// new ones are inserted, missing ones are deleted (in "replace" mode).
	// Pick a property that uniquely identifies a record and never changes.
	primaryKeyProperty: "URL",

	schema: {
		properties: {
			// Every database needs exactly one Schema.title() — it's the row name
			// visible in Notion's table view.
			Title: Schema.title(),

			// URL stored as text so it can serve as the primaryKey above.
			// The Link property (type: url) renders as a clickable link in Notion
			// but can't be used as a primary key — hence keeping both.
			URL: Schema.richText(),
			Link: Schema.url(),
		},
	},
});

worker.sync("docsSync", {
	database: docs,

	// "replace" deletes rows that weren't returned in the latest run.
	// Use this when your source is authoritative and you want the database
	// to mirror it exactly. Use "incremental" when you're appending events
	// or records you never want to lose (e.g. an audit log).
	mode: "replace",

	// ISO 8601 duration or shorthand: "1d", "7d", "1h", "PT30M".
	// The runtime picks a random offset within the first period so all
	// workers don't slam external APIs at midnight simultaneously.
	schedule: "1d",

	// execute() receives (state, context). State persists between batches
	// and across runs — use it for pagination cursors or "seen" tracking.
	// context.notion is a pre-authenticated Notion client.
	execute: async () => {
		const text = await (await fetch("https://developers.notion.com/llms.txt")).text();

		// llms.txt lines look like: - [Page Title](https://…/path.md)
		// The regex captures the title (group 1) and URL without the .md
		// extension (group 2). Stripping .md gives the human-readable page URL.
		const entries = [...text.matchAll(/^- \[(.+?)\]\((\S+?)\.md\)/gm)]
			.map(([, title, url]) => ({ title, url }));

		return {
			changes: entries.map((e) => ({
				// "upsert" matches on primaryKeyProperty. Also supported: "delete"
				// (to remove a specific row by key). In "replace" mode the runtime
				// deletes anything not returned, so explicit deletes are rarely needed.
				type: "upsert" as const,  // `as const` needed to satisfy the union type

				// Must match the value you'll store in primaryKeyProperty (URL here).
				key: e.url,

				properties: {
					// Builder functions serialize TypeScript values into Notion's
					// property wire format so you don't hand-craft JSON.
					// Use Builder.title() only for the Schema.title() column;
					// use Builder.richText() for all other text columns.
					Title: Builder.title(e.title),
					URL: Builder.richText(e.url),
					Link: Builder.url(e.url),
				},
			})),

			// hasMore: false signals this run is complete in one batch.
			// For large sources, paginate: return hasMore: true and store your
			// cursor in nextState — the runtime will call execute() again immediately
			// with that state until you return hasMore: false.
			hasMore: false,
		};
	},
});
```

Deploy and run it:

```bash
# Bundles your TypeScript, uploads the worker to Notion's runtime, and
# registers the sync schedule. Re-run this after every code change.
ntn workers deploy

# Kick off an immediate sync run without waiting for the 1d schedule.
# Useful after first deploy to verify everything works before tomorrow.
ntn workers sync trigger docsSync

# Poll until the run finishes. On success it prints the managed database's
# Notion URL — open it to confirm rows were written.
ntn workers sync status        # watch it; the DB link appears here
```

Open the database in Notion: ~160 docs pages, refreshed daily, forever.

## 3. A tool: give your Custom Agent a new ability (4 min)

Tools are typed TypeScript functions. The schema builder (`j`) documents the
inputs for the agent AND validates them at runtime:

```typescript
import { j } from "@notionhq/workers/schema-builder";

worker.tool("recommendDoc", {
	// title and description are what the agent sees when deciding whether to
	// call this tool. Write the description from the agent's perspective:
	// "what does this let me do?" Good descriptions reduce hallucination and
	// unnecessary tool calls.
	title: "Recommend a Doc",
	description: "Suggest a docs page matching a topic keyword.",

	// j is a schema builder. Every field you define here becomes:
	//   1. a TypeScript type for the execute() parameters (compile-time safety)
	//   2. a JSON Schema the runtime uses to validate calls at runtime
	//   3. the structured input description the agent reads to fill arguments
	// .describe() on each field is the agent's per-argument documentation —
	// be specific about units, format, and valid values.
	schema: j.object({
		topic: j.string().describe("What the developer wants to learn about."),
	}),

	// hints tell the agent about side effects so it can decide when it's safe
	// to call this tool. readOnlyHint: true means "no writes happen" — the
	// agent can call it freely without asking for confirmation.
	// Other hints: destructiveHint (permanent deletes), idempotentHint (safe to retry).
	hints: { readOnlyHint: true },

	// execute() receives (validated-inputs, context).
	// context.notion is a pre-authenticated Notion client scoped to the
	// workspace that installed your worker — use it to query your managed
	// databases or any other Notion data the connection has access to.
	// Return any JSON-serializable value; the agent receives it as tool output.
	execute: async ({ topic }, { notion }) => {
		// In a real implementation you'd call notion.dataSources.query() here
		// to filter the Docs Index database by title or summary, then rank
		// and return the best matches. See src/index.ts → query_docs for the
		// full persona-ranked version with multi-field scoring.
		return { suggestion: `Search the Docs Index database for "${topic}"` };
	},
});
```

```bash
ntn workers deploy

# Call the tool directly from the CLI — no agent needed. -d passes the
# JSON input that would normally come from the agent. Great for smoke-testing
# your schema and execute() logic before wiring up the Custom Agent.
ntn workers exec recommendDoc -d '{"topic":"webhooks"}'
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
