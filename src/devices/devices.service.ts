import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { AuthService } from "../auth/auth.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { PushService } from "../push/push.service.js";

@Injectable()
export class DevicesService {
  private readonly prisma: PrismaService;
  private readonly auth: AuthService;
  private readonly push: PushService;

  constructor(
    @Inject(PrismaService) prisma: PrismaService,
    @Inject(AuthService) auth: AuthService,
    @Inject(PushService) push: PushService
  ) {
    this.prisma = prisma;
    this.auth = auth;
    this.push = push;
  }

  async register(
    userId: string,
    input: { id: string; name?: string; platform?: string; fcmToken?: string },
    sessionToken?: string
  ) {
    const device = await this.prisma.device.upsert({
      where: { id: input.id },
      update: {
        userId,
        name: input.name,
        platform: input.platform ?? "android",
        fcmToken: input.fcmToken,
        lastSeenAt: new Date()
      },
      create: {
        id: input.id,
        userId,
        name: input.name,
        platform: input.platform ?? "android",
        fcmToken: input.fcmToken
      }
    });
    await this.auth.bindSessionToDevice(sessionToken, userId, input.id);
    return device;
  }

  async list(userId: string) {
    const devices = await this.prisma.device.findMany({
      where: { userId },
      orderBy: { lastSeenAt: "desc" }
    });

    return devices.map((device) => ({
      id: device.id,
      name: device.name,
      platform: device.platform,
      hasFcmToken: Boolean(device.fcmToken),
      registeredAt: device.registeredAt.toISOString(),
      lastSeenAt: device.lastSeenAt.toISOString()
    }));
  }

  rename(userId: string, deviceId: string, input: { name?: string }) {
    return this.prisma.device.updateMany({
      where: { id: deviceId, userId },
      data: { name: normalizeDeviceName(input.name) }
    });
  }

  async remove(userId: string, deviceId: string) {
    await this.prisma.deviceCommand.deleteMany({ where: { userId, deviceId } });
    const sessions = await this.prisma.session.deleteMany({ where: { userId, deviceId } });
    const device = await this.prisma.device.deleteMany({ where: { id: deviceId, userId } });
    return { ok: true, removedDevices: device.count, revokedSessions: sessions.count };
  }

  async listCommands(userId: string, deviceId: string) {
    await this.prisma.device.updateMany({
      where: { id: deviceId, userId },
      data: { lastSeenAt: new Date() }
    });

    const commands = await this.prisma.deviceCommand.findMany({
      where: { userId, deviceId, ackedAt: null },
      orderBy: { createdAt: "asc" }
    });

    return commands.map((command) => {
      const payload = typeof command.payload === "object" && command.payload !== null ? command.payload : {};
      return {
        id: command.id,
        type: command.type,
        createdAt: command.createdAt.toISOString(),
        ...payload
      };
    });
  }

  async requestCurrentLocation(userId: string, input: { deviceId?: string; timeoutMs?: number }) {
    const timeoutMs = normalizeTimeout(input.timeoutMs);
    const device = await this.prisma.device.findFirst({
      where: { userId, ...(input.deviceId ? { id: input.deviceId } : {}) },
      orderBy: { lastSeenAt: "desc" }
    });

    if (!device) {
      throw new NotFoundException(input.deviceId ? "device not found" : "no registered device found");
    }

    const command = await this.prisma.deviceCommand.create({
      data: {
        userId,
        deviceId: device.id,
        type: "get_current_location",
        payload: {}
      }
    });

    void this.push.sendDeviceCommand({
      token: device.fcmToken,
      commandId: command.id,
      type: command.type
    });

    const completed = await this.waitForCommandResult(userId, device.id, command.id, timeoutMs);

    return {
      command: {
        id: command.id,
        type: command.type,
        deviceId: device.id,
        createdAt: command.createdAt.toISOString(),
        ackedAt: completed?.ackedAt?.toISOString() ?? null
      },
      result: completed?.result ?? null,
      timedOut: !completed?.ackedAt
    };
  }

  ackCommand(userId: string, deviceId: string, commandId: string, input?: { result?: unknown }) {
    return this.prisma.deviceCommand.updateMany({
      where: { id: commandId, userId, deviceId },
      data: {
        ackedAt: new Date(),
        ...(input && "result" in input ? { result: toJson(input.result) } : {})
      }
    });
  }

  private async waitForCommandResult(userId: string, deviceId: string, commandId: string, timeoutMs: number) {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      const command = await this.prisma.deviceCommand.findFirst({
        where: { id: commandId, userId, deviceId }
      });

      if (command?.ackedAt) {
        return command;
      }

      await sleep(1000);
    }

    return this.prisma.deviceCommand.findFirst({
      where: { id: commandId, userId, deviceId }
    });
  }
}

function normalizeDeviceName(name?: string) {
  const normalized = name?.trim() || "Android alarm device";
  return normalized.slice(0, 80);
}

function normalizeTimeout(timeoutMs?: number) {
  if (timeoutMs === undefined) {
    return 30_000;
  }

  if (!Number.isFinite(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 120_000) {
    throw new BadRequestException("timeoutMs must be between 1000 and 120000");
  }

  return Math.floor(timeoutMs);
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return value === undefined ? {} : (value as Prisma.InputJsonValue);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
