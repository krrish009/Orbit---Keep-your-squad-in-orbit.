# Orbit · Keep your squad in orbit

Orbit combines Comms, calls, 15 Arena games, shared Worlds, a collaborative Workbench and optional Copilot tools. See Collaboration and safety below for the latest features.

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

The Compose media server is for same-computer testing. Its development keys and loopback addresses must stay local. For remote users, configure a reachable LiveKit deployment with WSS, ICE connectivity and TURN as needed, and serve Orbit over HTTPS. Use a dedicated LiveKit project. Grant tokens are valid for 60 seconds and scoped to one room. The server requests media removal on departure. Previously issued tokens on self-hosted LiveKit can remain valid until expiry. Do not rely on this configuration for sensitive production calls. Audio is not retained by Orbit. Opted-in speech recognition saves text transcripts.

## Play in Arena

Sign in and open **Arena**. If you have no conversations, **Solo practice** opens automatically. Pick a game and press **Play bot**. You can also select Solo practice from the conversation list at any time outside a call. Solo matches are private. For multiplayer, start a conversation in Comms and select it in Arena. Choose **Invite to play** for Squad members or **Play bot** for practice. Invitations and results are visible to the conversation, including bot matches. A member can open a card in Comms to join, resume or watch. During a call, the Arena button places the game next to a participant filmstrip.

| Game             | Seats | How to play                                                                                                                                                                                                                              |
| ---------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tic-Tac-Toe      | 2     | X goes first. Complete a line of three. The hard bot uses minimax.                                                                                                                                                                       |
| Ludo             | 2–4   | Roll six to launch. Each six or capture gives an extra turn. Stars and starting squares are safe. The last step needs an exact roll. Lite mode uses a flat die.                                                                          |
| Chess            | 2     | White goes first. Select a piece to show legal squares. Each side has five minutes without increment. The bar shows material balance. Hard mode runs Stockfish.js 17.1 Lite at depth seven, with a legal capture-first fallback if busy. |
| Prism Relay      | 2–4   | Match colour or number. A number match keeps the turn. Draw one and pass if stuck. Empty your hand first. Spectators see hand sizes only.                                                                                                |
| Teen Patti       | 2     | One three-card showdown. Each player starts with 100 virtual coins and antes one. Show or raise by four. The opponent can match or fold. Coins reset each hand.                                                                          |
| Pocket Rummy     | 2     | Draw one, discard one. Make two three-card melds with at least one suited run. No jokers. The round draws after 50 discards or an empty stock.                                                                                           |
| Call Break       | 2–4   | One 13-trick contract round. Spades trump. Follow suit and beat the current card when possible. Missing a contract costs the bid.                                                                                                        |
| Carrom           | 2     | Aim from the fixed baseline and strike seven shared coins. Pocketing scores another shot. Striker fouls cost a point. Highest score at 20 shots or an empty board wins.                                                                  |
| Snakes & Ladders | 2     | Reach 100 exactly. A six earns another roll.                                                                                                                                                                                             |
| Gravity Four     | 2     | Drop a disc to make a horizontal, vertical or diagonal line of four.                                                                                                                                                                     |
| Pixel Sketch     | 2     | Draw a secret prompt on a 12 × 12 grid. Your partner guesses once. Squad only.                                                                                                                                                           |
| Five Signals     | 2     | Alternate guesses from a shared word list. Match five letters within ten turns.                                                                                                                                                          |
| Trivia           | 2     | Four alternating questions. Optional Claude generation uses the creator’s budget and a random seed. Generated questions can contain mistakes. The default deck works offline from the AI provider.                                       |
| Truth or Dare    | 2–4   | Answer in a call or in person. Pass freely. Two rounds, Squad only.                                                                                                                                                                      |
| Would You Rather | 2–4   | Compare choices after everyone votes. Three rounds, Squad only.                                                                                                                                                                          |

Bot practice uses two seats. Human wins add 25 XP and one win to the conversation leaderboard. Bot victories by human players add 5 XP. Rematch opens another invitation. Resigning a two-seat game awards the other player the win. In larger groups it closes the match.

Orbit uses the existing authenticated Socket.IO gateway with its own rules engine. PostgreSQL serializes seat changes and moves, records the seed and ordered events, and stores a snapshot in the same transaction as results. Redis caches versioned snapshots for 30 minutes. Reopen the match after reconnecting. The server checks elapsed chess time on state reads and moves, so a timeout in an unattended game appears on the next fetch. The browser renders the server's die value with a Three.js bounce animation. There are no monetary rewards.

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
- `apps/server` contains Fastify, Drizzle, PostgreSQL and Redis. The API applies twenty ordered SQL migrations on startup with an advisory lock and checksums. Append new migrations instead of editing applied files.
- `packages/shared-types` contains runtime Zod contracts. `packages/ui` contains shared interface components. `packages/game-engine` contains deterministic rules and player-specific views for all 15 games.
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

Vitest checks the migrations, auth boundaries, Comms commands, game rules, seeded replays and the Stockfish worker. Playwright covers account access, mobile layout, two-user chat, group controls, attachment permissions, voice recording with a simulated browser microphone, offline replay and unauthorized actions. GitHub Actions starts Postgres, Redis, MinIO and LiveKit. The call test uses separate Chromium sessions with simulated devices to check media delivery, controls and hang-up. Run pnpm e2e with all Compose services running.

## Copilot

Type `@AI` followed by a question in Comms or select the sparkle button to open a private request. Confirm what you want to share. Use the result as a draft and review it before sending. Search is limited to the selected conversation. It uses pgvector with 1,536-dimensional hashed word features. Claude expands queries with related concepts and generates cited answers when configured. Offline search is lexical. Old messages are indexed in batches of 100 per search. The local tone check is a basic filter. It does not block messages.

Set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` in the root .env to enable Claude. Set `DEEPGRAM_API_KEY` for voice notes and captions. Never expose keys to the browser. Restart the server after changes. The default `AI_DAILY_TOKENS` is 50000 per user. The server reserves capacity before generation, logs token usage and audio byte counts, and caches matching text responses per user for five minutes in Redis. Speech is separately rate limited. Provider billing applies.

Use the CC button during calls. Each speaker must enable their own microphone transcription. Only audio from consenting unmuted microphones is sent in five-second clips. Saved transcripts can be searched by room members and shared with Claude. Notes are opt-in, include the latest 100 caption segments and are posted to Comms after the call. Stopping captions prevents new capture. Already saved transcripts remain. Check your retention requirements before using this with personal data. Tests use provider fixtures without spending API credits.

## Call Studio

The development server automatically prepares background and face effects. Run `pnpm vision` from the root to retry or prepare assets before a production build. The setup script copies the installed MediaPipe runtime and verifies two Google-hosted model downloads by SHA-256. These generated assets stay out of Git. Standard calling, Mono and voice effects work without the downloads.

1. In Calls, select **Host stage** to invite listeners. They can raise a hand and vote. The host can grant publishing access or return speakers to the audience. Invited speakers unmute themselves.
2. In **Studio**, hosts choose the shared palette and start or close polls. Each member can change their vote until the poll closes. Screen shares have a temporary pen, laser pointer and eraser. Annotations and throws reach currently connected participants only.
3. Enable **Hear soundboard** to play and receive sound effects. Voice filters require an active microphone. Poor connection quality turns on Low data, which pauses camera video. Turn Low data off and enable your camera again to resume.
4. Start your camera, then choose **Blur**, **Orbit**, **Glasses**, **Mono** or **Avatar**. The Web Worker processes 640 × 360 frames locally. Avatar follows head position, blinking, smiling and jaw movement. Use a current Chromium browser with WebGL, OffscreenCanvas and canvas stream capture. Your original video is visible before the effect is applied. Effects are cosmetic and can miss faces or background areas.

## Worlds

Open **Worlds** and choose a conversation. Each conversation owns one persistent space. Anyone in it can change the scene, sketch, vote on titles or control the shared playhead. The sky follows each viewer’s local time. Click the floor or use the arrow keys to walk. Join proximity voice to publish your microphone to nearby members. Distance controls subscriptions in the client. Anyone in the conversation can move close enough to listen.

The TV and jukebox sync metadata and a server clock. Each viewer needs a permitted local copy with the same filename and size. Use **Enable playback** if the browser blocks autoplay. No media file is uploaded or streamed by Orbit.

Open **Capsules** to schedule text in Comms for up to one year. The server releases due messages every three seconds while running and catches up after restarts. Current conversation members see released messages. Removing the sender from the conversation cancels pending capsules. Visits award 10 XP once per UTC day. Consecutive days build your streak. Every 50 XP advances a level. Choose an unlocked avatar glow in **Trails**.

## Collaboration and safety

- **Worlds → Workbench** opens the selected conversation’s versioned board. Shared notes, freehand strokes and saved code sync every two seconds. Tap a note to remove it. Local cleanup turns lines and closed shapes into straight lines and boxes. AI diagram sends sampled coordinates and note labels to Claude after confirmation. Review the result before applying. Board code is plain text and never executes.
- **My tasks & squad calls** keeps tasks private. Voice draft sends up to 25 seconds to Deepgram with permission. Review the transcript or use Extract task with Claude and select a deadline before saving. Squad call entries are shared. Links select the conversation and event. Members choose to start or join a call. No one is dialed automatically.
- **Recap video** exports up to eight reviewed text slides, three seconds each. Use it on the board or with Copilot summaries. Keep the tab visible. Recording uses the browser’s supported video container with no microphone, music or camera. For offline MP4 conversion, install FFmpeg and run `node scripts/recap.mjs input.webm output.mp4`. Conversion never overwrites an existing file.
- **Copilot** includes Study coach, Interview coach, Icebreaker, Game master and Mediator. A local keyword check offers private draft review. Call participants can enable translation in the CC dialog. It sends new shared caption batches to Claude. Speech playback uses a locally installed voice on the listener's device. Translation is delayed by recording, polling and provider processing. There is no dubbed LiveKit track.
- **Comms → Polls and temporary chat** supports polls, changed votes, a random choice and a one-hour discussion. Redis retains the last 60 posts until one hour after the first. The optional anonymous label conceals the display name from peers only. Flagged posts require explicit permission for external review and stay blocked if review is unavailable. Temporary posts stay outside message history. Other members may save copies.
- **Private text room** inside Workbench uses Web Crypto AES-256-GCM with a fresh 96-bit nonce per message. The room and sender IDs are authenticated. Generate and copy a key before unlocking. Exchange it with trusted members using an independent secure channel. No key recovery is available. Closing the panel clears its key from application state. Refreshing the page requires re-entry. The server retains ciphertext and metadata. The last 50 entries are displayed. Use Delete encrypted message to remove your entry. Ordinary chat, tasks, calls, attachments, board content and recaps have separate privacy boundaries. No Signal ratchet, independent device identity verification or forward secrecy is provided. Anyone with the shared key and ciphertext can decrypt it. Rotate keys manually after membership changes.
- **Shield button** opens account protection. Safe mode is voluntary. It limits Arena play by distinct active UTC minutes, filters flagged outgoing text, blocks Teen Patti and external AI requests for that user, and blurs visual attachments and incoming call video until revealed. Blurring is a display control. It does not analyze pixels or prevent capture. The feature cannot verify age or replace supervision. Use Comms → Squad to block direct contacts. Group membership remains unchanged.
- **Message actions → Report** submits a regular message for review. Set `MODERATOR_IDS` in the root .env to a comma-separated list of trusted user UUIDs and restart the API. Only those accounts can read or resolve the queue in Safety. Decisions record the moderator, action and report ID. Keep development OTP mode off anywhere accessible publicly.

## Verification and release

Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. Use a separate development database for browser and load tests. With the local stack running and k6 on PATH, `node load/local.mjs` creates two development accounts and a conversation. Two authenticated Socket.IO sessions each send 20 messages. The test measures send to peer history retrieval and checks the 300 ms p95 threshold. This is a local smoke test. Measure availability, call latency, TURN reachability and capacity separately in the target infrastructure.

Use `node scripts/package-pwa.mjs http://localhost:3000` to verify and copy the web manifest and PNG icons into dist/orbit-pwa. Serve a production build over HTTPS for installation. The production service worker has an offline navigation fallback. Authenticated APIs still require connectivity. For Android, install the Bubblewrap CLI and Android toolchain, then use `node scripts/package-pwa.mjs https://your-deployed-host --android` with your real origin. Review application identifiers and signing options. Keep signing keys outside Git and configure Digital Asset Links on your domain. Publishing and iOS distribution require separate release steps.

## Vercel and Render

1. Import this repository on Vercel as Next.js with root directory `apps/web`, Node 24, and access to workspace packages outside the root. Reserve a stable production domain. Until the backend is configured, Vercel builds omit the API proxy and sign-in stays unavailable.
2. On Render, create a Blueprint from `render.yaml`. Review the free plans in Singapore and their limits before using real data. The template provisions a gateway, Postgres and Key Value. Set `APP_ORIGIN` to the exact Vercel HTTPS origin without a trailing slash. Register that hostname in Cloudflare Turnstile and enter both Turnstile values and the Twilio Verify settings privately in Render. Keep development OTP mode local.
3. Check `/api/health` on the assigned Render HTTPS URL. Set `NEXT_PUBLIC_ORBIT_BACKEND` in Vercel Production to that origin without a trailing slash, then redeploy. This public value must never include credentials. HTTP requests use the frontend proxy for same-origin cookies. Socket.IO connects directly to Render with the session token.
4. Check `/api/health` and `/api/auth/options` through the production frontend. Confirm development is false. Test login, refresh and messaging with two accounts. Configure LiveKit for calls and private S3 storage for uploads using the variables above.
