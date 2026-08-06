import type { Pool } from "pg";
import { withServiceRole } from "./db/client.js";

export const DEMO_TENANT_ID = "00000000-0000-0000-0000-000000000001";

export async function setupDemoTenant(pool: Pool): Promise<void> {
	await withServiceRole(pool, (client) =>
		client.query(`INSERT INTO tenants (id, name) VALUES ($1, 'Demo Tenant') ON CONFLICT (id) DO NOTHING`, [
			DEMO_TENANT_ID,
		]),
	);
}
