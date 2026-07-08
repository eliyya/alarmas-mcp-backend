import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { INestApplication } from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import serverless from "serverless-http";
import { AppModule } from "../src/app.module.js";

let cachedHandler: ReturnType<typeof serverless> | undefined;

async function bootstrap() {
  if (cachedHandler) {
    return cachedHandler;
  }

  const app = await NestFactory.create(AppModule, { logger: ["error", "warn", "log"] });
  configureApp(app);
  await app.init();

  const expressApp = app.getHttpAdapter().getInstance();
  cachedHandler = serverless(expressApp);
  return cachedHandler;
}

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  const server = await bootstrap();
  return server(request, response);
}

function configureApp(app: INestApplication) {
  app.enableCors({
    origin: true,
    credentials: true
  });
}
