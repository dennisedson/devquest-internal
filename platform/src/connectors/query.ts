import type { Pool } from "pg";
import { withUserContext } from "../db/client.js";

export interface SearchResult {
	id: string;
	title: string;
	path: string;
	rank: number;
}

export async function searchDocs(
	pool: Pool,
	tenantId: string,
	userId: string,
	searchTerms: string,
): Promise<SearchResult[]> {
	const rows = await withUserContext(pool, { tenantId, userId }, (client) =>
		client
			.query<{ id: string; title: string; external_id: string; rank: number }>(
				`SELECT id, title, external_id, ts_rank(search_vector, plainto_tsquery('english', $1)) AS rank
				 FROM documents
				 WHERE search_vector @@ plainto_tsquery('english', $1)
				 ORDER BY rank DESC`,
				[searchTerms],
			)
			.then((r) => r.rows),
	);

	return rows.map((row) => ({
		id: row.id,
		title: row.title,
		path: row.external_id.includes(":") ? row.external_id.split(":").slice(1).join(":") : row.external_id,
		rank: row.rank,
	}));
}
