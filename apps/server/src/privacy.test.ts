import { test, expect } from "vitest";
import { seal, unlock, reveal, secret } from "../../web/app/work/crypto";
import { Protect, Work, Vault } from "@orbit/shared-types";
import { randomUUID } from "node:crypto";
test("encrypted room packets authenticate content, author, key and room", async () => {
  const room = randomUUID(),
    sender = randomUUID(),
    key = await unlock(secret());
  const packet = await seal(key, room, sender, "Test 🔒");
  expect(Vault.safeParse({ op: "vault", room, packet }).success).toBe(true);
  expect(JSON.stringify(packet)).not.toContain("Test");
  expect((await seal(key, room, sender, "Test 🔒")).nonce).not.toBe(
    packet.nonce,
  );
  expect(await reveal(key, room, { sender, ...packet })).toBe("Test 🔒");
  await expect(
    reveal(key, randomUUID(), { sender, ...packet }),
  ).rejects.toThrow();
  await expect(
    reveal(key, room, { sender: randomUUID(), ...packet }),
  ).rejects.toThrow();
  await expect(
    reveal(await unlock(secret()), room, { sender, ...packet }),
  ).rejects.toThrow();
  await expect(
    reveal(key, room, {
      sender,
      ...packet,
      ciphertext: packet.ciphertext.slice(2),
    }),
  ).rejects.toThrow();
});
test("refuse invalid drawing coordinates, oversized code and invalid limits", () => {
  const save = { op: "work", room: randomUUID(), action: "save", revision: 0 };
  expect(
    Work.safeParse({
      ...save,
      sheet: {
        lines: [
          [
            { x: 0, y: 0 },
            { x: 104, y: 3 },
          ],
        ],
      },
    }).success,
  ).toBe(false);
  expect(
    Work.safeParse({ ...save, sheet: { code: "x".repeat(5001) } }).success,
  ).toBe(false);
  expect(
    Protect.safeParse({ op: "protect", settings: { safe: true, minutes: 0 } })
      .success,
  ).toBe(false);
});
