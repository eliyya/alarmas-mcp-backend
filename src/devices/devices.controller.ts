import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard.js";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import { DevicesService } from "./devices.service.js";

@UseGuards(AuthGuard)
@Controller("devices")
export class DevicesController {
  private readonly devices: DevicesService;

  constructor(@Inject(DevicesService) devices: DevicesService) {
    this.devices = devices;
  }

  @Post("register")
  async register(
    @Req() request: AuthenticatedRequest,
    @Body() body: { id: string; name?: string; platform?: string; fcmToken?: string }
  ) {
    const device = await this.devices.register(request.user.id, body, request.sessionToken);
    return { device };
  }

  @Get()
  async list(@Req() request: AuthenticatedRequest) {
    return { currentDeviceId: request.user.deviceId ?? null, devices: await this.devices.list(request.user.id) };
  }

  @Patch(":deviceId")
  async rename(
    @Req() request: AuthenticatedRequest,
    @Param("deviceId") deviceId: string,
    @Body() body: { name?: string }
  ) {
    return this.devices.rename(request.user.id, deviceId, body);
  }

  @Delete(":deviceId")
  async remove(@Req() request: AuthenticatedRequest, @Param("deviceId") deviceId: string) {
    return this.devices.remove(request.user.id, deviceId);
  }

  @Get(":deviceId/commands")
  async commands(@Req() request: AuthenticatedRequest, @Param("deviceId") deviceId: string) {
    return { commands: await this.devices.listCommands(request.user.id, deviceId) };
  }

  @Post("location/current")
  async currentLocation(
    @Req() request: AuthenticatedRequest,
    @Body() body: { deviceId?: string; timeoutMs?: number }
  ) {
    return this.devices.requestCurrentLocation(request.user.id, body);
  }

  @Post(":deviceId/commands/:commandId/ack")
  async ack(
    @Req() request: AuthenticatedRequest,
    @Param("deviceId") deviceId: string,
    @Param("commandId") commandId: string,
    @Body() body: { result?: unknown }
  ) {
    return this.devices.ackCommand(request.user.id, deviceId, commandId, body);
  }
}
