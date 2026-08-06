import { config } from "dotenv";
config();

import { readFileSync } from "node:fs";
import { loadEnv } from "./config/env.js";
import { createPool } from "./db/client.js";
import { syncGithubRepo } from "./connectors/sync.js";
import { parseAclFixture, applyAclFixture, type AclFixture } from "./connectors/acl-fixture.js";
import { searchDocs } from "./connectors/query.js";
import { DEMO_TENANT_ID, setupDemoTenant } from "./demo-tenant.js";

function parseArgs(args: string[]): { flags: Record<string, string>; positional: string[] } {
	const flags: Record<string, string> = {};
	const positional: string[] = [];
	for (let i = 0; i < args.length; i++) {
		if (args[i].startsWith("--")) {
			flags[args[i].slice(2)] = args[i + 1];
			i++;
		} else {
			positional.push(args[i]);
		}
	}
	return { flags, positional };
}

async function main() {
	const [, , command, ...rest] = process.argv;
	const env = loadEnv();
	const pool = createPool(env.databaseUrl);

	try {
		if (command === "setup-demo-tenant") {
			await setupDemoTenant(pool);
			console.log(`Demo tenant ready: ${DEMO_TENANT_ID}`);
			return;
		}

		if (command === "sync") {
			const { flags } = parseArgs(rest);
			if (!flags.repo) throw new Error("sync requires --repo <owner/name>");
			const [owner, repo] = flags.repo.split("/");
			if (!owner || !repo) throw new Error(`--repo must be in the form owner/name, got "${flags.repo}"`);

			let fixture: AclFixture | undefined;
			if (flags.acl) {
				const yamlText = readFileSync(flags.acl, "utf8");
				fixture = parseAclFixture(yamlText);
			}

			const result = await syncGithubRepo(pool, DEMO_TENANT_ID, owner, repo, {
				pathPrefix: flags["path-prefix"],
			});
			console.log(`Synced ${result.synced} documents from ${flags.repo}`);

			if (fixture) {
				const aclResult = await applyAclFixture(pool, DEMO_TENANT_ID, fixture);
				console.log(`Granted ${aclResult.granted} new ACL entries, revoked ${aclResult.revoked} stale entries`);
				for (const warning of aclResult.warnings) console.warn(`Warning: ${warning}`);
			}
			return;
		}

		if (command === "query") {
			const { flags, positional } = parseArgs(rest);
			if (!flags.user) throw new Error("query requires --user <id>");
			const searchTerms = positional.join(" ");

			const results = await searchDocs(pool, DEMO_TENANT_ID, flags.user, searchTerms);
			if (results.length === 0) {
				console.log("No results.");
			}
			for (const result of results) {
				console.log(`[${result.rank.toFixed(3)}] ${result.title} (${result.path})`);
			}
			return;
		}

		throw new Error(`Unknown command "${command}". Use: setup-demo-tenant | sync | query`);
	} finally {
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});
