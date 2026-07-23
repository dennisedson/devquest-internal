/**
 * Episode 1 demo — the minimal DevQuest.
 *
 * One Worker, two capabilities:
 *   docsSync      — syncs Notion's docs index into a managed database (daily)
 *   recommendDoc  — a tool a Custom Agent can call to search those docs
 *
 * This is the code shown in the video, kept deliberately small. The full
 * product (13 tools, ranking, guide pages, insights) lives in ../src.
 */

import { Worker } from "@notionhq/workers";
import * as Builder from "@notionhq/workers/builder";
import * as Schema from "@notionhq/workers/schema";
import { j } from "@notionhq/workers/schema-builder";

const worker = new Worker();
export default worker;

const DOCS_TITLE = "Docs Index";

// --- Declare a database in code. Notion creates it on deploy, owns its
//     schema, and migrates it if you add columns. You never call a DB API. ---
const docs = worker.database("docs", {
	type: "managed",
	initialTitle: DOCS_TITLE,
	primaryKeyProperty: "URL",
	schema: {
		properties: {
			Title: Schema.title(),
			URL: Schema.richText(),
			Link: Schema.url(),
		},
	},
});

// --- A sync. Fetch data, return rows. Notion schedules and runs it. ---
worker.sync("docsSync", {
	database: docs,
	mode: "replace",
	schedule: "1d",
	execute: async () => {
		const text = await (await fetch("https://developers.notion.com/llms.txt")).text();

		// llms.txt lines look like: - [Page Title](https://…/path.md)
		const entries = [...text.matchAll(/^- \[(.+?)\]\((\S+?)\.md\)/gm)].map(
			([, title, url]) => ({ title, url }),
		);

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

// --- A tool. A typed function the Custom Agent can call. ---
worker.tool("recommendDoc", {
	title: "Recommend a Doc",
	description: "Find Notion docs pages matching a topic the developer wants to learn.",
	schema: j.object({
		topic: j.string().describe("What the developer wants to learn about."),
	}),
	hints: { readOnlyHint: true },
	execute: async ({ topic }, { notion }) => {
		const matches = (await fetchDocs(notion))
			.filter((d) => d.title.toLowerCase().includes(topic.toLowerCase()))
			.slice(0, 5);
		return { matches };
	},
});

// --- Helpers ---

// The tool discovers the synced database by title at runtime (no hardcoded IDs).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchDocs(notion: any): Promise<Array<{ title: string; link: string }>> {
	const found = await notion.search({
		query: DOCS_TITLE,
		filter: { property: "object", value: "data_source" },
	});
	const ds = found.results.find(
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(r: any) => (r.title?.[0]?.plain_text ?? r.name) === DOCS_TITLE,
	);
	if (!ds) throw new Error(`"${DOCS_TITLE}" not found — run the sync first.`);

	const res = await notion.dataSources.query({ data_source_id: ds.id, page_size: 100 });
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return res.results.map((row: any) => ({
		title: (row.properties?.Title?.title ?? []).map((t: { plain_text?: string }) => t.plain_text ?? "").join(""),
		link: row.properties?.Link?.url ?? "",
	}));
}
