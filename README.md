# Alarmas MCP Backend

API NestJS separada para Alarmas MCP Android. Esta version no usa WebSocket ni Socket.IO; entrega comandos por cola REST en Postgres y despierta al telefono con Firebase Cloud Messaging cuando hay token FCM.

## Stack

- NestJS HTTP API
- Prisma + PostgreSQL
- Firebase Admin para FCM
- Vercel serverless mediante `api/index.ts`

## Desarrollo local

```bash
pnpm install
pnpm prisma:generate
pnpm prisma:migrate
pnpm dev
```

La API local escucha en:

```text
http://localhost:4000
```

## Variables de entorno

```env
DATABASE_URL=postgresql://.../alarmas_mcp
PORT=4000
FIREBASE_PROJECT_ID=alarma-mcp
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
```

Tambien se soportan `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`, o Application Default Credentials para desarrollo local.

## Vercel

El proyecto incluye `vercel.json` y `api/index.ts`. En Vercel configura al menos:

- `DATABASE_URL`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON` o `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`

Build:

```bash
pnpm vercel-build
```

## Endpoints

- `GET /health`
- `GET /download/android`
- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/logout`
- `POST /devices/register`
- `GET /devices`
- `PATCH /devices/:deviceId`
- `DELETE /devices/:deviceId`
- `GET /devices/:deviceId/commands`
- `POST /devices/:deviceId/commands/:commandId/ack`
- `POST /alarms`
- `DELETE /alarms/:id`
- `POST /alarms/trigger-now`
- `GET /alarms`
