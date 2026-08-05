import PgBoss from "pg-boss";

export const PING_QUEUE = "ping";

export interface PingJob {
	sentAt: string;
}

export async function createBoss(connectionString: string): Promise<PgBoss> {
	const boss = new PgBoss(connectionString);
	boss.on("error", (error) => console.error("pg-boss error:", error));
	await boss.start();
	return boss;
}
