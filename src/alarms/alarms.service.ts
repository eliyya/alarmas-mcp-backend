import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { Alarm, AlarmSource, Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service.js";
import { PushService } from "../push/push.service.js";

@Injectable()
export class AlarmsService {
  private readonly prisma: PrismaService;
  private readonly push: PushService;

  constructor(
    @Inject(PrismaService) prisma: PrismaService,
    @Inject(PushService) push: PushService
  ) {
    this.prisma = prisma;
    this.push = push;
  }

  list(userId: string) {
    return this.prisma.alarm.findMany({
      where: { userId },
      orderBy: { scheduledAt: "asc" }
    });
  }

  async create(
    userId: string,
    input: {
      id?: string;
      title: string;
      message?: string;
      scheduledAt?: string;
      repeatRule?: string;
      enabled?: boolean;
      source?: AlarmSource;
      urgent?: boolean;
    }
  ) {
    const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : new Date();
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException("scheduledAt must be an ISO date");
    }

    const alarm = await this.prisma.alarm.upsert({
      where: { id: input.id ?? randomUUID() },
      update: {
        title: input.title,
        message: input.message,
        scheduledAt,
        repeatRule: input.repeatRule,
        enabled: input.enabled ?? true,
        source: input.source ?? "server",
        urgent: input.urgent ?? false,
        syncStatus: "synced"
      },
      create: {
        id: input.id,
        userId,
        title: input.title,
        message: input.message,
        scheduledAt,
        repeatRule: input.repeatRule,
        enabled: input.enabled ?? true,
        source: input.source ?? "server",
        urgent: input.urgent ?? false,
        syncStatus: "synced"
      }
    });

    const commands = await this.enqueueForUserDevices(userId, "create_alarm", { alarm: toWireAlarm(alarm) });
    return { alarm: toWireAlarm(alarm), commands };
  }

  async cancel(userId: string, alarmId: string) {
    const alarm = await this.prisma.alarm.deleteMany({ where: { id: alarmId, userId } });
    const commands = await this.enqueueForUserDevices(userId, "cancel_alarm", { alarmId });
    return { alarm, commands };
  }

  async triggerNow(userId: string, input: { title: string; message?: string; source?: AlarmSource; deviceId?: string }) {
    const alarm = await this.prisma.alarm.create({
      data: {
        userId,
        title: input.title,
        message: input.message,
        scheduledAt: new Date(),
        source: input.source ?? "server",
        urgent: true,
        enabled: true,
        syncStatus: "synced"
      }
    });

    const commands = await this.enqueueForUserDevices(userId, "trigger_alarm_now", { alarm: toWireAlarm(alarm) }, input.deviceId);
    return { alarm: toWireAlarm(alarm), commands };
  }

  private async enqueueForUserDevices(
    userId: string,
    type: "create_alarm" | "cancel_alarm" | "trigger_alarm_now",
    payload: Record<string, unknown>,
    deviceId?: string
  ) {
    const devices = await this.prisma.device.findMany({ where: { userId, ...(deviceId ? { id: deviceId } : {}) } });
    const commands = [];

    for (const device of devices) {
      const command = await this.prisma.deviceCommand.create({
        data: {
          userId,
          deviceId: device.id,
          type,
          payload: payload as Prisma.InputJsonValue
        }
      });

      const wireCommand = {
        id: command.id,
        type: command.type,
        createdAt: command.createdAt.toISOString(),
        ...payload
      };
      commands.push(wireCommand);
      void this.push.sendDeviceCommand({
        token: device.fcmToken,
        commandId: command.id,
        type: command.type
      });
    }

    return commands;
  }
}

function toWireAlarm(alarm: Alarm) {
  return {
    id: alarm.id,
    title: alarm.title,
    message: alarm.message ?? undefined,
    scheduledAt: alarm.scheduledAt.toISOString(),
    repeatRule: alarm.repeatRule ?? undefined,
    enabled: alarm.enabled,
    source: alarm.source,
    urgent: alarm.urgent,
    syncStatus: alarm.syncStatus,
    createdAt: alarm.createdAt.toISOString(),
    updatedAt: alarm.updatedAt.toISOString()
  };
}
