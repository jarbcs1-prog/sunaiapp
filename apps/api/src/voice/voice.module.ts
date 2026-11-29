import { Module } from "@nestjs/common";
import { GoogleModule } from "../google/google.module";
import { DatabaseModule } from "../database/database.module";
import { VoiceController } from "./voice.controller";
import { VoiceService } from "./voice.service";
import { DemoController } from "./demo.controller";
import { DemoService } from "./demo.service";
import { DemoStreamService } from "./demo-stream.service";

@Module({
	imports: [DatabaseModule, GoogleModule],
	controllers: [VoiceController, DemoController],
	providers: [VoiceService, DemoService, DemoStreamService],
})
export class VoiceModule {}

void DemoController;
void DemoService;
void DemoStreamService;
