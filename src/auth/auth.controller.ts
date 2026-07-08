import { Body, Controller, Delete, ForbiddenException, Get, Inject, Param, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import type { AuthenticatedRequest } from "./auth.types.js";

@Controller("auth")
export class AuthController {
  private readonly auth: AuthService;

  constructor(@Inject(AuthService) auth: AuthService) {
    this.auth = auth;
  }

  @Post("register")
  register(@Body() body: { email: string; password: string; name?: string }) {
    return this.auth.register(body);
  }

  @Post("login")
  login(@Body() body: { email: string; password: string }) {
    return this.auth.login(body);
  }

  @UseGuards(AuthGuard)
  @Get("me")
  me(@Req() request: AuthenticatedRequest) {
    return { user: request.user };
  }

  @UseGuards(AuthGuard)
  @Post("logout")
  logout(@Req() request: AuthenticatedRequest) {
    return this.auth.logout(request.sessionToken ?? "");
  }

  @UseGuards(AuthGuard)
  @Post("agent-tokens")
  createAgentToken(@Req() request: AuthenticatedRequest, @Body() body: { name?: string }) {
    ensureSessionAuth(request);
    return this.auth.createAgentToken(request.user.id, body);
  }

  @UseGuards(AuthGuard)
  @Get("agent-tokens")
  listAgentTokens(@Req() request: AuthenticatedRequest) {
    ensureSessionAuth(request);
    return this.auth.listAgentTokens(request.user.id);
  }

  @UseGuards(AuthGuard)
  @Delete("agent-tokens/:id")
  revokeAgentToken(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    ensureSessionAuth(request);
    return this.auth.revokeAgentToken(request.user.id, id);
  }
}

function ensureSessionAuth(request: AuthenticatedRequest) {
  if (request.user.authType !== "session") {
    throw new ForbiddenException("Agent tokens cannot manage agent tokens");
  }
}
