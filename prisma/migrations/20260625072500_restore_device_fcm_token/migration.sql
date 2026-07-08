ALTER TABLE "Device" ADD COLUMN "fcmToken" TEXT;

CREATE INDEX "Device_fcmToken_idx" ON "Device"("fcmToken");
