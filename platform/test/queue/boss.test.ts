import { describe, it, expect } from "vitest";
import { createBoss, PING_QUEUE, type PingJob } from "../../src/queue/boss.js";

describe("pg-boss queue", () => {
	it(
		"processes a queued job",
		async () => {
			const boss = await createBoss(process.env.DATABASE_URL!);
			try {
				const received: PingJob[] = [];
				await boss.createQueue(PING_QUEUE);
				await boss.work<PingJob>(PING_QUEUE, async ([job]) => {
					received.push(job.data);
				});
				await boss.send(PING_QUEUE, { sentAt: "1970-01-01T00:00:00.000Z" });

				await new Promise<void>((resolve, reject) => {
					const timeout = setTimeout(() => reject(new Error("job did not process in time")), 10000);
					const interval = setInterval(() => {
						if (received.length > 0) {
							clearTimeout(timeout);
							clearInterval(interval);
							resolve();
						}
					}, 200);
				});

				expect(received).toEqual([{ sentAt: "1970-01-01T00:00:00.000Z" }]);
			} finally {
				await boss.stop({ graceful: false });
			}
		},
		15000,
	);
});
