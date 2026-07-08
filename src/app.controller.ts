import { Controller, Get, Header, NotFoundException, Res } from "@nestjs/common";
import type { Response } from "express";
import { createReadStream, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const androidApkPath = fileURLToPath(new URL("../public/android/alarmas-mcp-debug.apk", import.meta.url));

@Controller()
export class AppController {
  @Get("health")
  health() {
    return { ok: true };
  }

  @Get("download/android")
  @Header("Content-Type", "application/vnd.android.package-archive")
  downloadAndroidApk(@Res() response: Response) {
    if (!existsSync(androidApkPath)) {
      throw new NotFoundException("Android APK has not been published on this API yet.");
    }

    const stats = statSync(androidApkPath);
    response.setHeader("Content-Length", stats.size);
    response.setHeader("Content-Disposition", 'attachment; filename="alarmas-mcp-debug.apk"');

    return createReadStream(androidApkPath).pipe(response);
  }
}
