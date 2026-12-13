# Orbit · Keep your squad in orbit

Phase 2 adds LiveKit voice and video calls to Squad conversations. Arena, Copilot and Worlds remain roadmap previews.

## Run locally

Use Node.js 24, pnpm 11.25.0 and Docker Compose v2. From the repository root run

```sh
pnpm install && docker compose up -d && pnpm dev
```

Open [localhost:3000](http://localhost:3000) using that exact origin. Try a fictional number such as `+12025550123`. Select **Get test code**, then enter the six digits shown below the verification field. The test code expires after five minutes. Wait one minute between requests for the same number. No text is sent in development. Refresh the page to check session restoration.

The browser calls the Next.js proxy at `/api`. Fastify binds to loopback on port 4000. Check [readiness](http://localhost:3000/api/health) if the gateway appears offline. Docker provides Postgres with pgvector on 5432, Redis on 6379, LiveKit on 7880–7882 and MinIO on 9000–9001. The local stack uses a digest-pinned Chainguard build of MinIO for private attachments. Use a supported S3-compatible service in production. LiveKit provides the media server for local calls. Stop the dev process with Ctrl+C and run `docker compose down` to keep named volumes.

## Try Comms with a friend

1. Open two separate browser profiles. Sign in with different test numbers and select **Comms** in each.
2. Open **Squad** using the person-plus button. Pick an avatar and a display name. Share **My code** with the other account.
3. Enter the code in the second profile and send an invite. Accept it in the first profile. The arrow beside a friend opens a direct thread.
4. Choose **New group**, enter a name, select friends and create it. Groups support 32 people. Members added later can see the existing history. The owner can rename the group or change membership. Leaving transfers ownership to a remaining member.
5. Use Enter to send and Shift+Enter for a newline. Open the three-dot menu to reply, react or edit and delete your own messages. One tick means sent. Double ticks indicate delivery to at least one recipient and turn cyan when read. Hover to see counts.
6. Attach one file up to 10 MiB or record a voice note up to two minutes. Localhost or HTTPS and microphone permission are required for recording.

The conversation search filters titles, member names and latest previews. History loads in 50-message pages with virtualized rendering. Pending messages are kept in per-account session storage until acknowledged or discarded. Keep the tab open during outages. Uploads require a connection. Signing out clears the local queue.

The Socket.IO endpoint uses WebSocket upgrades at `/api/live` without a trailing slash. Forward upgrades as well as HTTP through your proxy. Commands and notifications are defined in `packages/shared-types/comms.ts`. The gateway checks the current session and conversation membership and broadcasts invalidations through Redis. PostgreSQL holds message history and retry keys. Files are served through authenticated requests to `/api/media`. Deleting a message disables downloads. Physical cleanup of unreferenced objects needs a retention job before production.

## Call your Squad

1. Use the two signed-in browser profiles above. Open a direct thread or group. Choose the phone for microphone only or the camera for video and audio. You can also start a call from the Calls tab.
2. In the other profile, choose **Answer** or **Decline**. The visual ringing prompt uses vibration where supported. Calls need an open, connected Orbit tab. Allow microphone and camera permissions when prompted. In development, use different physical devices for capture if your OS limits simultaneous access.
3. Try Grid, Spotlight and Bubbles. Pin a participant or share a screen with the browser picker. Screen sharing sends video only. Picture-in-picture is available for playing videos where the browser supports it. Raise a hand or send a reaction over the LiveKit data channel.
4. Low data pauses cameras and keeps audio and shared screens. Poor connection quality enables it automatically. After turning it off, restart your camera manually. LiveKit attempts to reconnect after interruptions. Use **Rejoin** in Calls to return to a still-active session after a reload.
5. Ending a direct call disconnects both participants. A group continues while at least two people remain connected. Invitations expire after 45 seconds if unanswered. Sessions with no heartbeat expire after 90 seconds. The Calls tab lists up to 100 invitations, showing the outcome and elapsed time from answer to end.

The Compose media server is for same-computer testing. Its development keys and loopback addresses must stay local. For remote users, configure a reachable LiveKit deployment with WSS, ICE connectivity and TURN as needed, and serve Orbit over HTTPS. Use a dedicated LiveKit project. Grant tokens are valid for 60 seconds and scoped to one room. The server requests media removal on departure. Previously issued tokens on self-hosted LiveKit can remain valid until expiry. Do not rely on this configuration for sensitive production calls. Calls are not recorded.

## Configuration and boundaries

Local defaults work without an env file. Copy `.env.example` to `.env` at the repository root for overrides. Keep local credentials, test codes and the development databases isolated from public deployments.

| Variable                                                 | Purpose                                                                                                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET         | Public LiveKit WebSocket endpoint and server-only signing credentials. Local defaults work in development. Use wss:// and private credentials in production. |
| AUTH_MODE                                                | Use development only on your machine. Set production for real providers. NODE_ENV=production also disables test codes.                                       |
| APP_ORIGIN                                               | Exact browser origin without a trailing slash. Production requires HTTPS.                                                                                    |
| DATABASE_URL, REDIS_URL                                  | Database and cache connections. Use dedicated services in production.                                                                                        |
| JWT_SECRET                                               | Stable random secret of at least 32 characters. Development generates a new key on restart if omitted.                                                       |
| TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID | Twilio Verify SMS credentials required outside development.                                                                                                  |
| TURNSTILE_SITE_KEY, TURNSTILE_SECRET                     | Challenge widget and verification credentials required outside development. Register the app hostname.                                                       |
| GOOGLE_CLIENT_ID                                         | Optional Google web client ID. Register the exact JavaScript origin to enable the Google button.                                                             |
| S3_ENDPOINT, S3_REGION, S3_BUCKET                        | S3-compatible storage. The local server initializes orbit-media. Pre-create a private bucket for production.                                                 |
| MINIO_ROOT_USER, MINIO_ROOT_PASSWORD                     | Compose credentials for local development. For external storage supply a scoped access key and secret through these variables.                               |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT       | Optional Web Push key pair and contact URI. Generate keys with the web-push CLI. Restart the server after configuration.                                     |

Select **Enable alerts** in Squad to opt in. Without VAPID keys, alerts work only in a connected background tab. With credentials, supported browsers can receive generic notifications while offline from Comms. Delivery depends on browser permissions and push service availability. No message text is included.

Phone and Google identities remain separate. The API issues ten-minute access tokens and rotates a hashed refresh credential on each refresh. A device session ends after 30 days or logout. The browser uses an HttpOnly cookie and keeps profile state in memory. Appearance settings persist locally. The standalone web manifest includes an offline fallback page. Private responses are never stored by the service worker.

Before public deployment, configure TLS and proxy-aware rate limits, verify real provider flows and plan key rotation and database backups. The local proxy shares one backend IP across clients. No availability or latency targets have been measured.

## Workspace

- `apps/web` contains Next.js App Router, Tailwind, Motion, Zustand and TanStack Query.
- `apps/server` contains Fastify, Drizzle, PostgreSQL and Redis. The API applies eleven ordered SQL migrations on startup with an advisory lock and checksums. Append new migrations instead of editing applied files.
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

Vitest checks the migrations, auth boundaries and Comms commands. Playwright covers account access, mobile layout, two-user chat, group controls, attachment permissions, voice recording with a simulated browser microphone, offline replay and unauthorized actions. GitHub Actions starts Postgres, Redis, MinIO and LiveKit. The call test uses separate Chromium sessions with simulated devices to check media delivery, controls and hang-up. Run pnpm e2e with all Compose services running.

## Next milestone

Phase 3 adds Arena, starting with the server-authoritative game engine and Tic-Tac-Toe.
