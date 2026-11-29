import {
	Global,
	Logger,
	Module,
	type OnApplicationShutdown,
	type OnModuleInit,
} from "@nestjs/common";
import { type Db, db } from "@sunai/db";
import { DATABASE, InjectDatabase } from "./database.constants";

const SLOW_QUERY_THRESHOLD_MS = 100;

@Global()
@Module({
	providers: [{ provide: DATABASE, useValue: db }],
	exports: [DATABASE],
})
export class DatabaseModule implements OnModuleInit, OnApplicationShutdown {
	private readonly logger = new Logger(DatabaseModule.name);

	constructor(@InjectDatabase() private readonly db: Db) {}

	async onModuleInit(): Promise<void> {
		const logger = this.logger;
		this.db.$extends({
			query: {
				async $allOperations({ operation, model, args, query }) {
					const start = performance.now();
					const result = await query(args);
					const duration = performance.now() - start;
					if (duration > SLOW_QUERY_THRESHOLD_MS) {
						logger.warn({
							message: "Slow query detected",
							operation,
							model,
							durationMs: Math.round(duration),
							args: JSON.stringify(args),
						});
					}
					return result;
				},
			},
		});

		try {
			await this.db.$connect();
			this.logger.log({ message: "Database connected" });
		} catch (error) {
			this.logger.fatal(
				{ message: "Database connection failed" },
				error instanceof Error ? error.stack : String(error),
			);
			throw error;
		}
	}

	async onApplicationShutdown(signal?: string): Promise<void> {
		await this.db.$disconnect();
		this.logger.log({ message: "Database disconnected", signal });
	}
}
