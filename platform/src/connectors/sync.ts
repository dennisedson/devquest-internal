import type { Pool } from "pg";
import { withServiceRole } from "../db/client.js";
import { fetchRepoDocs, type FetchRepoDocsOptions } from "./github.js";

function extractTitle(content: string, fallbackPath: string): string {
	const headingMatch = content.match(/^#\s+(.+)$/m);
	if (headingMatch) {
		return headingMatch[1].trim();
	}
	return fallbackPath;
}

export async function syncGithubRepo(
	pool: Pool,
	tenantId: string,
	owner: string,
	repo: string,
	options: FetchRepoDocsOptions = {},
): Promise<{ synced: number }> {
	const docs = await fetchRepoDocs(owner, repo, options);

	await withServiceRole(pool, async (client) => {
		for (const doc of docs) {
			const externalId = `${owner}/${repo}:${doc.path}`;
			const title = extractTitle(doc.content, doc.path);
			await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content, url)
				 VALUES ($1, 'github', $2, $3, $4, $5)
				 ON CONFLICT (tenant_id, source, external_id)
				 DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content, url = EXCLUDED.url, updated_at = now()`,
				[tenantId, externalId, title, doc.content, doc.url],
			);
		}
	});

	return { synced: docs.length };
}
