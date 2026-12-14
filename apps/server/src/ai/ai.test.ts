import { test, expect, vi } from "vitest";
import { flagged } from "./tasks";
import { Prompt } from "@orbit/shared-types";
import { vector } from "./memory";
import { generate, transcribe, type Client } from "./service";
test("require affirmative consent and a valid room", () => {
  expect(
    Prompt.safeParse({
      room: "other",
      task: "Ask",
      input: "hello",
      consent: false,
    }).success,
  ).toBe(false);
  expect(flagged("That was a nice change")).toBe(false);
  expect(flagged("Shut up!!!!")).toBe(true);
});
test("vector features are normalized and fit the pgvector columns", () => {
  const a = JSON.parse(vector("Hello orbit"));
  expect(a).toHaveLength(1536);
  expect(a).toEqual(JSON.parse(vector("ORBIT hello!")));
});
test("provider fixtures account for usage and reuse only matching cached responses", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-fixture");
  vi.stubEnv("ANTHROPIC_MODEL", "fixture");
  vi.stubEnv("DEEPGRAM_API_KEY", "test-fixture");
  const cache = new Map<string, string>();
  const sql = Object.assign(
    vi.fn(async () => [{ id: "request", used: 0 }]),
    { begin: (fn: (tx: unknown) => unknown) => fn(sql) },
  );
  const c = {
    user: "member",
    redis: {
      incr: () => 2,
      get: (key: string) => cache.get(key),
      set: (k: string, v: string) => cache.set(k, v),
    },
    sql,
  } as unknown as Client;
  const transport = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        content: [{ text: "Test answer" }],
        usage: { input_tokens: 20, output_tokens: 5 },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        results: {
          channels: [{ alternatives: [{ transcript: "Fixture caption" }] }],
        },
      }),
    );
  vi.stubGlobal("fetch", transport);
  try {
    expect((await generate(c, "Ask", "test", {})).cached).toBe(false);
    expect((await generate(c, "Ask", "test", {})).cached).toBe(true);
    expect(await transcribe(c, Buffer.from("fixture"), "audio/webm")).toBe(
      "Fixture caption",
    );
    expect(transport).toHaveBeenCalledTimes(2);
    vi.stubEnv("AI_DAILY_TOKENS", "100");
    await expect(generate(c, "Ask", "over budget", {})).rejects.toThrow(
      /allowance/,
    );
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
