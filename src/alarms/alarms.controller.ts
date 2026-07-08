import { Body, Controller, Delete, Get, Inject, Param, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard.js";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import { AlarmsService } from "./alarms.service.js";

@UseGuards(AuthGuard)
@Controller("alarms")
export class AlarmsController {
  private readonly alarms: AlarmsService;

  constructor(@Inject(AlarmsService) alarms: AlarmsService) {
    this.alarms = alarms;
  }

  @Get()
  async list(@Req() request: AuthenticatedRequest) {
    return { alarms: await this.alarms.list(request.user.id) };
  }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() body: Parameters<AlarmsService["create"]>[1]) {
    return this.alarms.create(request.user.id, body);
  }

  @Delete(":id")
  cancel(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return this.alarms.cancel(request.user.id, id);
  }

  @Post("trigger-now")
  triggerNow(@Req() request: AuthenticatedRequest, @Body() body: { title: string; message?: string; deviceId?: string }) {
    return this.alarms.triggerNow(request.user.id, {
      title: body.title ?? "Alarma urgente",
      message: body.message,
      deviceId: body.deviceId,
      source: "mcp"
    });
  }
}
