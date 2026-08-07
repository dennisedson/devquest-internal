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
	const parsed = load(yamlText) as unknown;

	if (typeof parsed !== "object" || parsed === null) {
		throw new Error("ACL fixture must be a YAML object with 'teams' and 'grants' keys");
	}
	const { teams, grants } = parsed as { teams?: unknown; grants?: unknown };

	if (typeof teams !== "object" || teams === null || Array.isArray(teams)) {
		throw new Error("ACL fixture 'teams' must be an object mapping team names to arrays of user ids");
	}
	for (const [teamName, users] of Object.entries(teams as Record<string, unknown>)) {
		if (!Array.isArray(users) || !users.every((u) => typeof u === "string")) {
			throw new Error(`ACL fixture team "${teamName}" must be an array of user id strings`);
		}
	}

	if (!Array.isArray(grants)) {
		throw new Error("ACL fixture 'grants' must be an array");
	}
	for (const [index, grant] of grants.entries()) {
		if (
			typeof grant !== "object" ||
			grant === null ||
			typeof (grant as Record<string, unknown>).repo !== "string" ||
			typeof (grant as Record<string, unknown>).path !== "string" ||
			typeof (grant as Record<string, unknown>).team !== "string"
		) {
			throw new Error(`ACL fixture grants[${index}] must have string "repo", "path", and "team" fields`);
		}
	}

	const fixture = { teams, grants } as AclFixture;

	for (const grant of fixture.grants) {
		if (!(grant.team in fixture.teams)) {
			throw new Error(`ACL fixture references unknown team "${grant.team}" in grant for ${grant.repo}:${grant.path}`);
		}
	}

	return fixture;
}

export async function applyAclFixture(
	pool: Pool,
	tenantId: string,
	fixture: AclFixture,
): Promise<{ granted: number; revoked: number; warnings: string[] }> {
	const warnings: string[] = [];
	let granted = 0;
	let revoked = 0;

	await withServiceRole(pool, async (client) => {
		const grantsByRepo = new Map<string, AclGrant[]>();
		for (const grant of fixture.grants) {
			const list = grantsByRepo.get(grant.repo) ?? [];
			list.push(grant);
			grantsByRepo.set(grant.repo, list);
		}

		// Reconcile every repo that either (a) appears in the new fixture's grants, or
		// (b) currently has ACL entries from a prior apply — otherwise a repo dropped
		// entirely from the fixture (e.g. grants: []) would never get its stale grants
		// revoked, since it would never be visited below.
		const repos = new Set<string>(grantsByRepo.keys());
		const existingRepoRows = await client.query<{ external_id: string }>(
			`SELECT DISTINCT d.external_id FROM acl_entries a
			 JOIN documents d ON d.id = a.document_id AND d.tenant_id = a.tenant_id
			 WHERE a.tenant_id = $1 AND a.principal_type = 'user' AND d.source = 'github'`,
			[tenantId],
		);
		for (const row of existingRepoRows.rows) {
			const separatorIndex = row.external_id.indexOf(":");
			if (separatorIndex > -1) repos.add(row.external_id.slice(0, separatorIndex));
		}

		for (const repo of repos) {
			const repoGrants = grantsByRepo.get(repo) ?? [];
			const prefix = `${repo}:`;
			const docsResult = await client.query<{ id: string; external_id: string }>(
				`SELECT id, external_id FROM documents WHERE tenant_id = $1 AND source = 'github' AND external_id LIKE $2`,
				[tenantId, `${prefix}%`],
			);

			const desired = new Set<string>();
			for (const grant of repoGrants) {
				const matchedDocs = docsResult.rows.filter((row) =>
					matchesGlob(grant.path, row.external_id.slice(prefix.length)),
				);
				if (matchedDocs.length === 0) {
					warnings.push(`Grant for ${grant.repo}:${grant.path} (team "${grant.team}") matched no synced documents`);
					continue;
				}
				const users = fixture.teams[grant.team];
				for (const doc of matchedDocs) {
					for (const user of users) {
						desired.add(`${doc.id}:${user}`);
					}
				}
			}

			const existingResult = await client.query<{ document_id: string; principal_id: string }>(
				`SELECT document_id, principal_id FROM acl_entries
				 WHERE tenant_id = $1 AND principal_type = 'user'
				   AND document_id IN (SELECT id FROM documents WHERE tenant_id = $1 AND source = 'github' AND external_id LIKE $2)`,
				[tenantId, `${prefix}%`],
			);
			const existing = new Set(existingResult.rows.map((row) => `${row.document_id}:${row.principal_id}`));

			for (const key of existing) {
				if (!desired.has(key)) {
					const documentId = key.slice(0, 36);
					const principalId = key.slice(37);
					await client.query(
						`DELETE FROM acl_entries WHERE tenant_id = $1 AND document_id = $2 AND principal_type = 'user' AND principal_id = $3`,
						[tenantId, documentId, principalId],
					);
					revoked++;
				}
			}

			for (const key of desired) {
				if (!existing.has(key)) {
					const documentId = key.slice(0, 36);
					const principalId = key.slice(37);
					await client.query(
						`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id) VALUES ($1, $2, 'user', $3)`,
						[tenantId, documentId, principalId],
					);
					granted++;
				}
			}
		}
	});

	return { granted, revoked, warnings };
}
