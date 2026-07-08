import { BadRequestException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service.js";

const SESSION_DAYS = 30;

@Injectable()
export class AuthService {
  private readonly prisma: PrismaService;

  constructor(@Inject(PrismaService) prisma: PrismaService) {
    this.prisma = prisma;
  }

  async register(input: { email: string; password: string; name?: string }) {
    const email = normalizeEmail(input.email);
    ensurePassword(input.password);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new BadRequestException("Email already registered");
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        name: input.name,
        passwordHash: hashPassword(input.password)
      }
    });

    return this.createSession(user.id);
  }

  async login(input: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({ where: { email: normalizeEmail(input.email) } });
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      throw new UnauthorizedException("Invalid email or password");
    }

    return this.createSession(user.id);
  }

  async logout(token: string) {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
    return { ok: true };
  }

  async bindSessionToDevice(token: string | undefined, userId: string, deviceId: string) {
    if (!token) {
      return;
    }

    await this.prisma.session.updateMany({
      where: { tokenHash: hashToken(token), userId },
      data: { deviceId }
    });
  }

  async createAgentToken(userId: string, input: { name?: string }) {
    const token = `alarm_agent_${randomBytes(32).toString("hex")}`;
    const agentToken = await this.prisma.agentToken.create({
      data: {
        userId,
        name: normalizeAgentTokenName(input.name),
        tokenHash: hashToken(token)
      }
    });

    return {
      agentToken: {
        id: agentToken.id,
        name: agentToken.name,
        createdAt: agentToken.createdAt.toISOString()
      },
      token
    };
  }

  async listAgentTokens(userId: string) {
    const agentTokens = await this.prisma.agentToken.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" }
    });

    return {
      agentTokens: agentTokens.map((token) => ({
        id: token.id,
        name: token.name,
        createdAt: token.createdAt.toISOString(),
        lastUsedAt: token.lastUsedAt?.toISOString(),
        revokedAt: token.revokedAt?.toISOString()
      }))
    };
  }

  async revokeAgentToken(userId: string, id: string) {
    const result = await this.prisma.agentToken.updateMany({
      where: { id, userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });

    return { ok: true, revoked: result.count };
  }

  async validateToken(token?: string) {
    if (!token) {
      return undefined;
    }

    const tokenHash = hashToken(token);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true }
    });

    if (session && session.expiresAt.getTime() > Date.now()) {
      return {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        authType: "session" as const,
        deviceId: session.deviceId
      };
    }

    const agentToken = await this.prisma.agentToken.findUnique({
      where: { tokenHash },
      include: { user: true }
    });

    if (!agentToken || agentToken.revokedAt) {
      return undefined;
    }

    await this.prisma.agentToken.update({
      where: { id: agentToken.id },
      data: { lastUsedAt: new Date() }
    });

    return {
      id: agentToken.user.id,
      email: agentToken.user.email,
      name: agentToken.user.name,
      authType: "agent" as const,
      agentTokenId: agentToken.id
    };
  }

  private async createSession(userId: string) {
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    const session = await this.prisma.session.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        expiresAt
      },
      include: { user: true }
    });

    return {
      sessionToken: token,
      expiresAt: session.expiresAt.toISOString(),
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name
      }
    };
  }
}

function normalizeEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) {
    throw new BadRequestException("A valid email is required");
  }
  return normalized;
}

function ensurePassword(password: string) {
  if (password.length < 8) {
    throw new BadRequestException("Password must have at least 8 characters");
  }
}

function normalizeAgentTokenName(name?: string) {
  const normalized = name?.trim() || "MCP Agent";
  if (normalized.length > 80) {
    throw new BadRequestException("Agent token name must be 80 characters or less");
  }
  return normalized;
}

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) {
    return false;
  }
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
