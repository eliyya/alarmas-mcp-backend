import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

try {
  process.loadEnvFile();
} catch {
  // Local development can also provide env vars through the shell.
}

const port = Number(process.env.PORT ?? 4000);
const app = await NestFactory.create(AppModule);

app.enableCors({
  origin: true,
  credentials: true
});

await app.listen(port);
console.log(`Alarm API listening on http://localhost:${port}`);
