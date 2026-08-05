import { config } from "dotenv";
config();

import { loadEnv } from "./config/env.js";
import { createPool } from "./db/client.js";

async function main() {
	const env = loadEnv();
	const pool = createPool(env.databaseUrl);
	try {
		await pool.query("SELECT 1");
		console.log("DevQuest platform foundation: database connection OK");
	} finally {
		await pool.end();
	}
}

main().catch((error) => {
	console.error("Startup check failed:", error);
	process.exit(1);
});
