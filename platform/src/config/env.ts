export interface AppEnv {
	databaseUrl: string;
	workosApiKey: string;
	workosClientId: string;
}

function required(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`);
	}
	return value;
}

export function loadEnv(): AppEnv {
	return {
		databaseUrl: required("DATABASE_URL"),
		workosApiKey: required("WORKOS_API_KEY"),
		workosClientId: required("WORKOS_CLIENT_ID"),
	};
}
