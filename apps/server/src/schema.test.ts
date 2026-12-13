import { test, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite/vector";
import { migrations } from "./database";
import { settings } from "./config";
import { Challenge, Verify } from "@orbit/shared-types";
test("production never falls back to code previews", () => {
  expect(() =>
    settings({ NODE_ENV: "production", AUTH_MODE: "development" }),
  ).toThrow();
  expect(settings({}).development).toBe(true);
});
test("reject local phone numbers and malformed OTPs", () => {
  expect(Challenge.safeParse({ phone: "123" }).success).toBe(false);
  expect(
    Verify.safeParse({ phone: "+919876543210", code: "001234" }).success,
  ).toBe(true);
  expect(
    Verify.safeParse({ phone: "+919876543210", code: "a01234" }).success,
  ).toBe(false);
});
test("apply every migration and enforce retry keys", async () => {
  const db = await PGlite.create({ extensions: { vector } });
  try {
    for (const m of await migrations()) await db.exec(m.body);
    const result = await db.query(
      "select indexname from pg_indexes where indexname in ('messages_timeline','memory_cosine')",
    );
    expect(result.rows).toHaveLength(2);
    await db.exec("insert into conversations(kind) values('dm')");
    const send =
      "insert into messages(conversation_id,type,payload,client_msg_id) select id,'text','{}','00000000-0000-4000-8000-000000000000' from conversations";
    await db.exec(send);
    await expect(db.exec(send)).rejects.toThrow(/duplicate key/);
  } finally {
    await db.close();
  }
}, 30000);
