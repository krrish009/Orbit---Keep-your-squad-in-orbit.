import { test, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { Command, Send } from "@orbit/shared-types";
const base = { op: "message:send", client: randomUUID(), room: randomUUID() };
test("empty content requires an attachment; retries require the original UUID", () => {
  expect(Send.safeParse({ ...base, body: "   " }).success).toBe(false);
  expect(
    Send.safeParse({ ...base, body: "", file: randomUUID() }).success,
  ).toBe(true);
  expect(Command.safeParse({ ...base, client: "", body: "Hi" }).success).toBe(
    false,
  );
  expect(Command.safeParse({ ...base, body: "a".repeat(4001) }).success).toBe(
    false,
  );
});
test("membership and message actions validate identifiers and strip client authority", () => {
  const result = Command.parse({
    ...base,
    body: "Hi",
    sender_id: randomUUID(),
    role: "owner",
  });
  expect(result).toEqual({ ...base, body: "Hi" });
  expect(
    Command.safeParse({
      op: "group",
      title: "Crew",
      members: Array.from({ length: 32 }, () => randomUUID()),
    }).success,
  ).toBe(false);
  expect(
    Command.safeParse({
      op: "react",
      room: base.room,
      message: randomUUID(),
      emoji: "bad",
    }).success,
  ).toBe(false);
});
