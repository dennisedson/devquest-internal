import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withUserContext, withServiceRole } from "../../src/db/client.js";

const pool = createPool(process.env.DATABASE_URL!);

describe("row-level security", () => {
	const tenantId = randomUUID();
	const otherTenantId = randomUUID();
	const authorizedUserId = "user-a";
	const unauthorizedUserId = "user-b";
	let visibleDocId: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant A'), ($2, 'Tenant B')", [
				tenantId,
				otherTenantId,
			]);

			const visible = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-visible', 'Visible Doc', 'content') RETURNING id`,
				[tenantId],
			);
			visibleDocId = visible.rows[0].id;

			await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'doc-hidden', 'Hidden Doc', 'content')`,
				[tenantId],
			);

			await client.query(
				`INSERT INTO acl_entries (tenant_id, document_id, principal_type, principal_id)
				 VALUES ($1, $2, 'user', $3)`,
				[tenantId, visibleDocId, authorizedUserId],
			);
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id IN ($1, $2)", [tenantId, otherTenantId]);
		});
		await pool.end();
	});

	it("returns only documents the user has an ACL entry for", async () => {
		const rows = await withUserContext(pool, { tenantId, userId: authorizedUserId }, (client) =>
			client.query("SELECT id FROM documents").then((r) => r.rows),
		);
		expect(rows.map((r) => r.id)).toEqual([visibleDocId]);
	});

	it("hides all documents from a user with no ACL entry", async () => {
		const rows = await withUserContext(pool, { tenantId, userId: unauthorizedUserId }, (client) =>
			client.query("SELECT id FROM documents").then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});

	it("never leaks another tenant's documents, even with a matching principal_id", async () => {
		const rows = await withUserContext(pool, { tenantId: otherTenantId, userId: authorizedUserId }, (client) =>
			client.query("SELECT id FROM documents").then((r) => r.rows),
		);
		expect(rows).toHaveLength(0);
	});

	it("devquest_service bypasses RLS for ingestion writes", async () => {
		const rows = await withServiceRole(pool, (client) =>
			client.query("SELECT id FROM documents WHERE tenant_id = $1", [tenantId]).then((r) => r.rows),
		);
		expect(rows).toHaveLength(2);
	});
});
