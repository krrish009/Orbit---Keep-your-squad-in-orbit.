# Orbit · Keep your squad in orbit

Phase 0 is a working account gateway and responsive launchpad. You can sign in, restore a session, switch modes, enable Lite mode and sign out. The roadmap previews Comms, Calls, Arena, Copilot and Worlds. Those services are planned for later phases.

## Run locally

Use Node.js 24, pnpm 11.25.0 and Docker Compose v2. From the repository root run

```sh
pnpm install && docker compose up -d && pnpm dev
```

Open [localhost:3000](http://localhost:3000) using that exact origin. Try a fictional number such as `+12025550123`. Select **Get test code**, then enter the six digits shown below the verification field. The test code expires after five minutes. Wait one minute between requests for the same number. No text is sent in development. Refresh the page to check session restoration.

The browser calls the Next.js proxy at `/api`. Fastify binds to loopback on port 4000. Check [readiness](http://localhost:3000/api/health) if the gateway appears offline. Docker provides Postgres with pgvector on 5432, Redis on 6379, LiveKit on 7880–7882 and MinIO on 9000–9001. LiveKit and MinIO are reserved for later phases. Stop the dev process with Ctrl+C and run `docker compose down` to keep named volumes.

## Configuration and boundaries

Local defaults work without an env file. Copy `.env.example` to `.env` at the repository root for overrides. Keep local credentials, test codes and the development databases isolated from public deployments.

| Variable                                                 | Purpose                                                                                                                |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| AUTH_MODE                                                | Use development only on your machine. Set production for real providers. NODE_ENV=production also disables test codes. |
| APP_ORIGIN                                               | Exact browser origin without a trailing slash. Production requires HTTPS.                                              |
| DATABASE_URL, REDIS_URL                                  | Database and cache connections. Use dedicated services in production.                                                  |
| JWT_SECRET                                               | Stable random secret of at least 32 characters. Development generates a new key on restart if omitted.                 |
| TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID | Twilio Verify SMS credentials required outside development.                                                            |
| TURNSTILE_SITE_KEY, TURNSTILE_SECRET                     | Challenge widget and verification credentials required outside development. Register the app hostname.                 |
| GOOGLE_CLIENT_ID                                         | Optional Google web client ID. Register the exact JavaScript origin to enable the Google button.                       |

Phone and Google identities remain separate. The API issues ten-minute access tokens and rotates a hashed refresh credential on each refresh. A device session ends after 30 days or logout. The browser uses an HttpOnly cookie and keeps profile state in memory. Appearance settings persist locally. The standalone web manifest includes an offline fallback page. Private responses are never stored by the service worker.

Before public deployment, configure TLS and proxy-aware rate limits, verify real provider flows and plan key rotation and database backups. The local proxy shares one backend IP across clients. No availability or latency targets have been measured.

## Workspace

- `apps/web` contains Next.js App Router, Tailwind, Motion, Zustand and TanStack Query.
- `apps/server` contains Fastify, Drizzle, PostgreSQL and Redis. The API applies five ordered SQL migrations on startup with an advisory lock and checksums. Append new migrations instead of editing applied files.
- `packages/shared-types` contains runtime Zod contracts. `packages/ui` contains shared interface components. `packages/game-engine` defines the plugin contract for Phase 3.
- `e2e` exercises the real HTTP proxy, cookies and browser UI. Only run these tests against a local development database. They create test accounts.

## Verify

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
# With pnpm dev running in another terminal
pnpm e2e
```

Vitest applies the schema in an embedded PostgreSQL instance with pgvector. Playwright covers phone login, reload, logout, layout, settings, origin rejection and replay. GitHub Actions uses the Compose database and cache for integration tests.

## Next milestone

Phase 1 adds direct and group messages, presence, typing, receipts, attachments, voice messages and notifications. The current schema reserves storage for these features.
