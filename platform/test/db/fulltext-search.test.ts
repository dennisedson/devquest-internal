import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { createPool, withServiceRole } from "../../src/db/client.js";

const pool = createPool(process.env.DATABASE_URL!);

describe("full-text search", () => {
	const tenantId = randomUUID();
	let deployDocId: string;
	let unrelatedDocId: string;

	beforeAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("INSERT INTO tenants (id, name) VALUES ($1, 'Tenant Search')", [tenantId]);

			const deployDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'test', 'doc-deploy', 'Deploy Guide', 'How to deploy the service to production') RETURNING id`,
				[tenantId],
			);
			deployDocId = deployDoc.rows[0].id;

			const unrelatedDoc = await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'test', 'doc-unrelated', 'FAQ', 'Frequently asked questions about billing') RETURNING id`,
				[tenantId],
			);
			unrelatedDocId = unrelatedDoc.rows[0].id;
		});
	});

	afterAll(async () => {
		await withServiceRole(pool, async (client) => {
			await client.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
		});
		await pool.end();
	});

	it("matches a document whose content contains the search term", async () => {
		const rows = await withServiceRole(pool, (client) =>
			client
				.query(
					`SELECT id FROM documents WHERE tenant_id = $1 AND search_vector @@ plainto_tsquery('english', $2)`,
					[tenantId, "deploy"],
				)
				.then((r) => r.rows),
		);
		expect(rows.map((r) => r.id)).toEqual([deployDocId]);
	});

	it("does not match a document with no relevant terms", async () => {
		const rows = await withServiceRole(pool, (client) =>
			client
				.query(
					`SELECT id FROM documents WHERE tenant_id = $1 AND search_vector @@ plainto_tsquery('english', $2)`,
					[tenantId, "deploy"],
				)
				.then((r) => r.rows),
		);
		expect(rows.map((r) => r.id)).not.toContain(unrelatedDocId);
	});
});
