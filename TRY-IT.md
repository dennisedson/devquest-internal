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

const DOCS_TITLE = "Docs Index";
const CATEGORIES = ["Getting Started", "Data APIs", "Workers", "MCP", "Auth", "Webhooks", "Reference"];
const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"];

// Classify each doc page from its URL + title. Simple, deterministic
// heuristics — no LLM. This is what turns a flat list of links into a
// browsable, filterable database.
function classify(url: string, title: string): { category: string; difficulty: string } {
	const h = `${url} ${title}`.toLowerCase();

	let category = "Reference";
	if (h.includes("/workers/") || h.includes("/cli/")) category = "Workers";
	else if (h.includes("/guides/mcp/")) category = "MCP";
	else if (h.includes("webhook")) category = "Webhooks";
	else if (h.includes("auth") || h.includes("token") || h.includes("oauth")) category = "Auth";
	else if (h.includes("/guides/get-started/")) category = "Getting Started";
	else if (h.includes("/guides/data-apis/")) category = "Data APIs";

	let difficulty = "Intermediate";
	if (h.includes("oauth") || h.includes("marketplace") || h.includes("upgrade") || h.includes("versioning")) difficulty = "Advanced";
	else if (h.includes("quick-start") || h.includes("quickstart") || h.includes("overview") || category === "Getting Started") difficulty = "Beginner";

	return { category, difficulty };
}

// worker.database() declares a database that the runtime owns and manages.
// The runtime creates it on first deploy and migrates the schema if you
// add columns later — you never call databases.create() manually.
const docs = worker.database("docs", {
	// "managed" means the sync controls this database's contents.
	// The alternative is "external" (an existing DB you point at by ID).
	type: "managed",

	// The Notion page title that appears in the sidebar.
	initialTitle: DOCS_TITLE,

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

			// Select columns for the classification. Declaring the option list
			// gives you the colored pills + filtering in the Notion UI.
			Category: Schema.select(CATEGORIES.map((name) => ({ name }))),
			Difficulty: Schema.select(DIFFICULTIES.map((name) => ({ name }))),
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
			changes: entries.map((e) => {
				const { category, difficulty } = classify(e.url, e.title);
				return {
					// "upsert" matches on primaryKeyProperty. Also supported:
					// "delete" (remove a row by key). In "replace" mode the runtime
					// deletes anything not returned, so explicit deletes are rare.
					type: "upsert" as const,  // `as const` satisfies the union type

					// Must match the value stored in primaryKeyProperty (URL here).
					key: e.url,

					properties: {
						// Builder functions serialize TS values into Notion's wire
						// format. Builder.title() only for the Schema.title() column;
						// Builder.richText()/select()/url() for the rest.
						Title: Builder.title(e.title),
						URL: Builder.richText(e.url),
						Link: Builder.url(e.url),
						Category: Builder.select(category),
						Difficulty: Builder.select(difficulty),
					},
				};
			}),

			// hasMore: false — this run completes in one batch. For large sources,
			// paginate: return hasMore: true + a nextState cursor and the runtime
			// calls execute() again until you return hasMore: false.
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
	// context.notion is a pre-authenticated Notion client. IMPORTANT: when a
	// Custom Agent calls this tool, that client runs with the AGENT's
	// permissions — so the agent must have access to the Docs Index database
	// (share the page with it), or the search below returns nothing.
	execute: async ({ topic }, { notion }) => {
		const matches = (await fetchDocs(notion))
			.filter((d) => d.title.toLowerCase().includes(topic.toLowerCase()))
			.slice(0, 5);
		return { matches };
	},
});

// Find the synced database by title at runtime (no hardcoded IDs), then
// query its rows. Search finds the data source; dataSources.query reads it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchDocs(notion: any): Promise<Array<{ title: string; link: string }>> {
	const found = await notion.search({
		query: DOCS_TITLE,
		filter: { property: "object", value: "data_source" },
	});
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const ds = found.results.find((r: any) => (r.title?.[0]?.plain_text ?? r.name) === DOCS_TITLE);
	if (!ds) throw new Error(`"${DOCS_TITLE}" not found — is it shared with this agent?`);

	const res = await notion.dataSources.query({ data_source_id: ds.id, page_size: 100 });
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return res.results.map((row: any) => ({
		title: (row.properties?.Title?.title ?? []).map((t: { plain_text?: string }) => t.plain_text ?? "").join(""),
		link: row.properties?.Link?.url ?? "",
	}));
}
```

```bash
ntn workers deploy

# Smoke-test the tool from the CLI before wiring up the agent. -d passes the
# JSON input the agent would normally send. NOTE: exec uses your PERSONAL
# token (set NOTION_API_TOKEN), which sees everything — so it can pass here
# yet still fail when the *agent* calls it if the DB isn't shared with the
# agent. Test both paths.
ntn workers exec recommendDoc -d '{"topic":"databases"}'
```

Then in Notion: create a Custom Agent, attach your worker's tools, and write
the agent's instructions in plain English (tell it to call recommendDoc for
"what should I read about X" questions). **Share the Docs Index database with
the agent** so its tool calls can see it. The pattern that makes this work:
**tools do the deterministic work; the agent decides when to call them and how
to talk about the results.**

## 4. Where to go from here

- **Follow the series:** each episode adds one primitive on its own branch —
  `episode-1` is this code; later branches add persona ranking, a living guide
  page, team context, and a weekly insights digest.
- Official docs: developers.notion.com/workers — quickstart, syncs, tools,
  webhooks, OAuth, secrets.

Gotchas we hit so you don't have to:

- **Share the database with the agent.** A tool called by a Custom Agent runs
  with the *agent's* permissions, not the worker's. Its `search()` (and any
  query) only sees pages shared with the agent — so share the Docs Index page
  with your agent or the tool quietly finds nothing. (`ntn workers exec` uses
  your personal token and hides this, so test the agent path too.)
- **Freshly-created databases lag in search.** Notion's search index takes a
  bit to pick up a just-created managed DB, especially for an agent. If a
  brand-new DB "isn't found," give it a minute — or query by data source ID.
- **Managed databases are created in Private.** The runtime picks the location;
  move it to a teamspace afterward (moving is permanent and doesn't break the
  sync — just don't rename it, since the tool finds it by title).
- **Runtime SDK is v5** (`dataSources.query`, `initial_data_source`) even where
  some older doc examples still show 2022-era shapes.
