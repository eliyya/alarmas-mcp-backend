import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { PushModule } from "../push/push.module.js";
import { AlarmsController } from "./alarms.controller.js";
import { AlarmsService } from "./alarms.service.js";

@Module({
  imports: [AuthModule, PushModule],
  controllers: [AlarmsController],
  providers: [AlarmsService]
})
export class AlarmsModule {}
