import { Module } from "@nestjs/common";
import { AlarmsModule } from "./alarms/alarms.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { DevicesModule } from "./devices/devices.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { PushModule } from "./push/push.module.js";
import { AppController } from "./app.controller.js";

@Module({
  imports: [PrismaModule, AuthModule, PushModule, DevicesModule, AlarmsModule],
  controllers: [AppController]
})
export class AppModule {}
