import { describe, it, expect, afterAll } from "vitest";
import { createPool } from "../../src/db/client.js";

describe("initial schema", () => {
	const pool = createPool(process.env.DATABASE_URL!);

	afterAll(async () => {
		await pool.end();
	});

	it("creates the expected tables", async () => {
		const result = await pool.query<{ table_name: string }>(
			`SELECT table_name FROM information_schema.tables
			 WHERE table_schema = 'public' AND table_name IN ('tenants', 'documents', 'embeddings', 'acl_entries')
			 ORDER BY table_name`,
		);
		expect(result.rows.map((r) => r.table_name)).toEqual(["acl_entries", "documents", "embeddings", "tenants"]);
	});

	it("enforces the tenant/source/external_id uniqueness constraint", async () => {
		const client = await pool.connect();
		try {
			const tenant = await client.query("INSERT INTO tenants (name) VALUES ('Constraint Test Tenant') RETURNING id");
			const tenantId = tenant.rows[0].id;
			await client.query(
				`INSERT INTO documents (tenant_id, source, external_id, title, content)
				 VALUES ($1, 'github', 'dup', 'First', 'content')`,
				[tenantId],
			);
			await expect(
				client.query(
					`INSERT INTO documents (tenant_id, source, external_id, title, content)
					 VALUES ($1, 'github', 'dup', 'Second', 'content')`,
					[tenantId],
				),
			).rejects.toThrow(/duplicate key/);
			await client.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
		} finally {
			client.release();
		}
	});
});
