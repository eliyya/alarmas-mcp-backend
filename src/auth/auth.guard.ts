import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service.js";

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly auth: AuthService;

  constructor(@Inject(AuthService) auth: AuthService) {
    this.auth = auth;
  }

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const header = String(request.headers.authorization ?? "");
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : undefined;
    const user = await this.auth.validateToken(token);

    if (!user) {
      throw new UnauthorizedException("Missing or invalid session token");
    }

    request.user = user;
    request.sessionToken = token;
    return true;
  }
}
