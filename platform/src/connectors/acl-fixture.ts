import { load } from "js-yaml";
import type { Pool } from "pg";
import { withServiceRole } from "../db/client.js";

export interface AclGrant {
	repo: string;
	path: string;
	team: string;
}

export interface AclFixture {
	teams: Record<string, string[]>;
	grants: AclGrant[];
}

export function matchesGlob(pattern: string, path: string): boolean {
	const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
	const regexSource = escaped.replace(/\*\*|\*/g, (match) => (match === "**" ? ".*" : "[^/]*"));
	return new RegExp(`^${regexSource}$`).test(path);
}

export function parseAclFixture(yamlText: string): AclFixture {
	const parsed = load(yamlText) as AclFixture;

	for (const grant of parsed.grants) {
		if (!(grant.team in parsed.teams)) {
			throw new Error(`ACL fixture references unknown team "${grant.team}" in grant for ${grant.repo}:${grant.path}`);
		}
	}

	return parsed;
}

export async function applyAclFixture(
	pool: Pool,
	tenantId: string,
	fixture: AclFixture,
): Promise<{ granted: number; warnings: string[] }> {
	const warnings: string[] = [];
	let granted = 0;

	await withServiceRole(pool, async (client) => {
		for (const grant of fixture.grants) {
			const prefix = `${grant.repo}:`;
			const docsResult = await client.query<{ id: string; external_id: string }>(
				`SELECT id, external_id FROM documents WHERE tenant_id = $1 AND source = 'github' AND external_id LIKE $2`,
				[tenantId, `${prefix}%`],
			);

			const matchedDocs = docsResult.rows.filter((row) => matchesGlob(grant.path, row.external_id.slice(prefix.length)));

			if (matchedDocs.length === 0) {
				warnings.push(`Grant for ${grant.repo}:${grant.path} (team "${grant.team}") matched no synced documents`);
				continue;
			}

			const users = fixture.teams[grant.team];
			for (const doc of matchedDocs) {
				for (const user of users) {
					const existing = await client.query(
						`SELECT 1 FROM acl_entries WHERE tenant_id = $1 AND document_id = $2 AND principal_type = 'user' AND principal_id = $3`,
						[tenantId, doc.id, user],
					);
					if (existing.rows.length === 0) {
						await client.query(
							`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id) VALUES ($1, $2, 'user', $3)`,
							[tenantId, doc.id, user],
						);
						granted++;
					}
				}
			}
		}
	});

	return { granted, warnings };
}
