import {
	Injectable,
	Logger,
	OnModuleDestroy,
	OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpAdapterHost } from "@nestjs/core";
import type { Server } from "node:http";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import WebSocket, { WebSocketServer } from "ws";
import { DemoService } from "./demo.service";

const TARGET_BUFFER_BYTES = 3840 * 8; // ~640ms of 24kHz/16bit mono audio
const QUOTA_BYTES_PER_TICK = 3840;
const UPSTREAM_URL = "wss://agent.deepgram.com/v1/agent/converse";

@Injectable()
export class DemoStreamService implements OnModuleInit, OnModuleDestroy {
	private readonly logger = new Logger(DemoStreamService.name);
	private wss: WebSocketServer | null = null;
	private server: Server | null = null;

	constructor(
		private readonly adapterHost: HttpAdapterHost,
		private readonly demo: DemoService,
		private readonly config: ConfigService,
	) {}

	onModuleInit() {
		const httpServer = this.adapterHost?.httpAdapter?.getHttpServer?.() as
			| Server
			| undefined;
		if (!httpServer) {
			this.logger.warn("HTTP server not available; demo stream relay disabled");
			return;
		}
		this.server = httpServer;
		this.wss = new WebSocketServer({ noServer: true });

		const wss = this.wss;
		const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
			const url = new URL(req.url ?? "/", "http://localhost");
			if (!url.pathname.startsWith("/inbound/voice/demo/stream")) {
				return;
			}
			wss.handleUpgrade(req, socket, head, (client) => {
				wss.emit("connection", client, req);
			});
		};
		this.server.on("upgrade", onUpgrade);
		this.upgradeHandler = onUpgrade;

		this.wss.on("connection", (client: WebSocket, req: IncomingMessage) => {
			void this.handleConnection(client, req);
		});

		this.logger.log("Demo stream relay attached at /inbound/voice/demo/stream");
	}

	private upgradeHandler: ((req: IncomingMessage, socket: Duplex, head: Buffer) => void) | null = null;

	private async handleConnection(client: WebSocket, req: IncomingMessage) {
		const url = new URL(req.url ?? "/", "http://localhost");
		const sessionId = url.searchParams.get("session");
		const token = url.searchParams.get("token");
		if (!sessionId || !token || !this.demo.isValidSession(sessionId)) {
			client.close(4001, "invalid session");
			return;
		}
		if (!this.config.get<string>("DEEPGRAM_API_KEY")) {
			client.close(1011, "voice relay not configured");
			return;
		}

		const upstream = new WebSocket(UPSTREAM_URL, ["bearer", token]);

		let audioBuffer: Buffer[] = [];
		let bufferedBytes = 0;
		let draining = false;
		let drainStart = 0;
		let releasedBytes = 0;

		const BYTES_PER_MS = 48; // 24000 Hz * 2 bytes

		const drainTimer = setInterval(() => {
			if (!draining || client.readyState !== WebSocket.OPEN) return;
			if (drainStart === 0) {
				drainStart = Date.now();
				releasedBytes = 0;
			}
			const target = Math.floor((Date.now() - drainStart) * BYTES_PER_MS);
			let quota = Math.max(0, target - releasedBytes);
			if (bufferedBytes > TARGET_BUFFER_BYTES * 2) {
				quota += QUOTA_BYTES_PER_TICK * 2; // catch up aggressively if far behind
			}
			while (quota > 0 && audioBuffer.length > 0) {
				const chunk = audioBuffer[0] as Buffer;
				if (chunk.length <= quota) {
					client.send(chunk);
					quota -= chunk.length;
					bufferedBytes -= chunk.length;
					releasedBytes += chunk.length;
					audioBuffer.shift();
				} else {
					client.send(chunk.subarray(0, quota));
					audioBuffer[0] = chunk.subarray(quota);
					bufferedBytes -= quota;
					releasedBytes += quota;
					quota = 0;
				}
			}
			if (audioBuffer.length === 0 && releasedBytes < target) {
				releasedBytes = target; // resync: don't chase stale budget after an underrun
			}
		}, 20);

		upstream.on("message", (data: WebSocket.RawData, isBinary: boolean) => {
			if (isBinary) {
				const buf = Buffer.isBuffer(data)
					? data
					: Buffer.from(data as ArrayBuffer);
				audioBuffer.push(buf);
				bufferedBytes += buf.length;
				if (bufferedBytes >= TARGET_BUFFER_BYTES && !draining) {
					draining = true;
				}
				return;
			}
			if (client.readyState === WebSocket.OPEN) {
				const text = data.toString();
				try {
					const parsed = JSON.parse(text) as { type?: string };
					if (parsed.type === "AgentAudioDone") {
						draining = true;
					}
				} catch {}
				client.send(text);
			}
		});

		client.on("message", (data: WebSocket.RawData, isBinary: boolean) => {
			if (upstream.readyState !== WebSocket.OPEN) return;
			if (isBinary) {
				upstream.send(data as Buffer);
			} else {
				upstream.send(data.toString());
			}
		});

		const cleanup = () => {
			clearInterval(drainTimer);
			try {
				upstream.close();
			} catch {}
			try {
				client.close();
			} catch {}
		};
		upstream.on("close", cleanup);
		upstream.on("error", (err) => {
			this.logger.warn(`Demo relay upstream error: ${String(err)}`);
			cleanup();
		});
		client.on("close", cleanup);
		client.on("error", cleanup);
	}

	onModuleDestroy() {
		if (this.server && this.upgradeHandler) {
			this.server.off("upgrade", this.upgradeHandler);
		}
		this.wss?.close();
	}
}
