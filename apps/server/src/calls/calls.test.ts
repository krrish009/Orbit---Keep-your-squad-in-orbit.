import { test, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { TokenVerifier } from "livekit-server-sdk";
import { credentials, roomName, ticket } from "./provider";
import { Command, Gesture, emojis } from "@orbit/shared-types";
test("deny development configuration in production", () => {
  expect(() => credentials({ NODE_ENV: "production" })).toThrow();
  expect(() =>
    credentials({
      AUTH_MODE: "production",
      LIVEKIT_API_SECRET: "secret",
      LIVEKIT_API_KEY: "devkey",
      LIVEKIT_URL: "wss://example.test",
    }),
  ).toThrow();
});
test("grant exactly one room with short-lived participant access", async () => {
  const room = randomUUID(),
    user = randomUUID();
  const { token } = await ticket(room, user, "Asha");
  const config = credentials();
  const claims = await new TokenVerifier(config.key, config.secret).verify(
    token,
  );
  expect(claims.sub).toBe(user);
  expect(claims.video?.room).toBe(roomName(room));
  expect(claims.video?.roomAdmin).toBeFalsy();
  expect(claims.video?.roomJoin).toBe(true);
  expect(claims.exp! - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(60);
});
test("validate all reaction choices and reject invented call modes", () => {
  for (const icon of emojis)
    expect(Gesture.safeParse({ kind: "reaction", icon }).success).toBe(true);
  expect(Gesture.safeParse({ kind: "hand", up: "yes" }).success).toBe(false);
  expect(
    Command.safeParse({
      op: "call:invite",
      room: randomUUID(),
      mode: "broadcast",
    }).success,
  ).toBe(false);
});
test("audience tickets allow listening and reactions without media publishing", async () => {
  const { token } = await ticket(randomUUID(), randomUUID(), "Listener", false);
  const { key, secret } = credentials();
  const { video } = await new TokenVerifier(key, secret).verify(token);
  expect(video).toMatchObject({
    canPublish: false,
    canSubscribe: true,
    canPublishData: true,
  });
});
