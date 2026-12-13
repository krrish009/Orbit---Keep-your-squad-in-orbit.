# Orbit · Keep your squad in orbit

Phase 1 adds real-time Comms to the account gateway and responsive launchpad. Calls, Arena, Copilot and Worlds remain roadmap previews.

## Run locally

Use Node.js 24, pnpm 11.25.0 and Docker Compose v2. From the repository root run

```sh
pnpm install && docker compose up -d && pnpm dev
```

Open [localhost:3000](http://localhost:3000) using that exact origin. Try a fictional number such as `+12025550123`. Select **Get test code**, then enter the six digits shown below the verification field. The test code expires after five minutes. Wait one minute between requests for the same number. No text is sent in development. Refresh the page to check session restoration.

The browser calls the Next.js proxy at `/api`. Fastify binds to loopback on port 4000. Check [readiness](http://localhost:3000/api/health) if the gateway appears offline. Docker provides Postgres with pgvector on 5432, Redis on 6379, LiveKit on 7880–7882 and MinIO on 9000–9001. The local stack uses a digest-pinned Chainguard build of MinIO for private attachments. Use a supported S3-compatible service in production. LiveKit is reserved for calls. Stop the dev process with Ctrl+C and run `docker compose down` to keep named volumes.

## Try Comms with a friend

1. Open two separate browser profiles. Sign in with different test numbers and select **Comms** in each.
2. Open **Squad** using the person-plus button. Pick an avatar and a display name. Share **My code** with the other account.
3. Enter the code in the second profile and send an invite. Accept it in the first profile. The arrow beside a friend opens a direct thread.
4. Choose **New group**, enter a name, select friends and create it. Groups support 32 people. Members added later can see the existing history. The owner can rename the group or change membership. Leaving transfers ownership to a remaining member.
5. Use Enter to send and Shift+Enter for a newline. Open the three-dot menu to reply, react or edit and delete your own messages. One tick means sent. Double ticks indicate delivery to at least one recipient and turn cyan when read. Hover to see counts.
6. Attach one file up to 10 MiB or record a voice note up to two minutes. Localhost or HTTPS and microphone permission are required for recording.

The conversation search filters titles, member names and latest previews. History loads in 50-message pages with virtualized rendering. Pending messages are kept in per-account session storage until acknowledged or discarded. Keep the tab open during outages. Uploads require a connection. Signing out clears the local queue.

The Socket.IO endpoint uses WebSocket upgrades at `/api/live` without a trailing slash. Forward upgrades as well as HTTP through your proxy. Commands and notifications are defined in `packages/shared-types/comms.ts`. The gateway checks the current session and conversation membership and broadcasts invalidations through Redis. PostgreSQL holds message history and retry keys. Files are served through authenticated requests to `/api/media`. Deleting a message disables downloads. Physical cleanup of unreferenced objects needs a retention job before production.

## Configuration and boundaries

Local defaults work without an env file. Copy `.env.example` to `.env` at the repository root for overrides. Keep local credentials, test codes and the development databases isolated from public deployments.

| Variable                                                 | Purpose                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| AUTH_MODE                                                | Use development only on your machine. Set production for real providers. NODE_ENV=production also disables test codes.         |
| APP_ORIGIN                                               | Exact browser origin without a trailing slash. Production requires HTTPS.                                                      |
| DATABASE_URL, REDIS_URL                                  | Database and cache connections. Use dedicated services in production.                                                          |
| JWT_SECRET                                               | Stable random secret of at least 32 characters. Development generates a new key on restart if omitted.                         |
| TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID | Twilio Verify SMS credentials required outside development.                                                                    |
| TURNSTILE_SITE_KEY, TURNSTILE_SECRET                     | Challenge widget and verification credentials required outside development. Register the app hostname.                         |
| GOOGLE_CLIENT_ID                                         | Optional Google web client ID. Register the exact JavaScript origin to enable the Google button.                               |
| S3_ENDPOINT, S3_REGION, S3_BUCKET                        | S3-compatible storage. The local server initializes orbit-media. Pre-create a private bucket for production.                   |
| MINIO_ROOT_USER, MINIO_ROOT_PASSWORD                     | Compose credentials for local development. For external storage supply a scoped access key and secret through these variables. |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT       | Optional Web Push key pair and contact URI. Generate keys with the web-push CLI. Restart the server after configuration.       |

Select **Enable alerts** in Squad to opt in. Without VAPID keys, alerts work only in a connected background tab. With credentials, supported browsers can receive generic notifications while offline from Comms. Delivery depends on browser permissions and push service availability. No message text is included.

Phone and Google identities remain separate. The API issues ten-minute access tokens and rotates a hashed refresh credential on each refresh. A device session ends after 30 days or logout. The browser uses an HttpOnly cookie and keeps profile state in memory. Appearance settings persist locally. The standalone web manifest includes an offline fallback page. Private responses are never stored by the service worker.

Before public deployment, configure TLS and proxy-aware rate limits, verify real provider flows and plan key rotation and database backups. The local proxy shares one backend IP across clients. No availability or latency targets have been measured.

## Workspace

- `apps/web` contains Next.js App Router, Tailwind, Motion, Zustand and TanStack Query.
- `apps/server` contains Fastify, Drizzle, PostgreSQL and Redis. The API applies ten ordered SQL migrations on startup with an advisory lock and checksums. Append new migrations instead of editing applied files.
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

Vitest checks the migrations, auth boundaries and Comms commands. Playwright covers account access, mobile layout, two-user chat, group controls, attachment permissions, voice recording with a simulated browser microphone, offline replay and unauthorized actions. GitHub Actions starts Postgres, Redis and MinIO for these tests.

## Next milestone

Phase 2 adds LiveKit voice and video calls, invitations, screen sharing, adaptive layouts, reactions and reconnect handling.
