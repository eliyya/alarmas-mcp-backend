import { Injectable, Logger } from "@nestjs/common";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

type DeviceCommandPush = {
  token?: string | null;
  commandId: string;
  type: string;
};

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly app: App | undefined;

  constructor() {
    this.app = this.initFirebase();
  }

  async sendDeviceCommand(input: DeviceCommandPush) {
    if (!input.token || !this.app) {
      return { sent: false, reason: input.token ? "firebase_not_configured" : "missing_fcm_token" };
    }

    try {
      const messageId = await getMessaging(this.app).send({
        token: input.token,
        android: {
          priority: "high"
        },
        data: {
          kind: "device_command",
          commandId: input.commandId,
          type: input.type
        }
      });
      return { sent: true, messageId };
    } catch (error) {
      this.logger.warn(`FCM send failed for command ${input.commandId}: ${errorMessage(error)}`);
      return { sent: false, reason: "send_failed" };
    }
  }

  private initFirebase() {
    if (getApps().length > 0) {
      return getApps()[0];
    }

    const projectId = process.env.FIREBASE_PROJECT_ID ?? "alarma-mcp";
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

    try {
      if (serviceAccountJson) {
        return initializeApp({
          credential: cert(JSON.parse(serviceAccountJson) as Parameters<typeof cert>[0]),
          projectId
        });
      }

      if (clientEmail && privateKey) {
        return initializeApp({
          credential: cert({ projectId, clientEmail, privateKey }),
          projectId
        });
      }

      if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_ENABLE_PUSH === "true") {
        return initializeApp({
          credential: applicationDefault(),
          projectId
        });
      }
    } catch (error) {
      this.logger.warn(`Firebase Admin init failed: ${errorMessage(error)}`);
    }

    this.logger.warn("Firebase Admin credentials not configured; commands will rely on polling until FCM is enabled.");
    return undefined;
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
