ALTER TYPE "CommandType" ADD VALUE 'get_current_location';

ALTER TABLE "DeviceCommand" ADD COLUMN "result" JSONB;
