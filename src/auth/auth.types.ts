import type { Request } from "express";

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  authType?: "session" | "agent";
  agentTokenId?: string;
  deviceId?: string | null;
}

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
  sessionToken?: string;
}
