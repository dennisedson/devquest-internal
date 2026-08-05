import { WorkOS } from "@workos-inc/node";
import { loadEnv } from "../config/env.js";

export function createWorkOSClient(): WorkOS {
	const env = loadEnv();
	return new WorkOS(env.workosApiKey, { clientId: env.workosClientId });
}
