import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { RoomId, Consent } from "@orbit/shared-types";
import { AIError, type Client, options, transcribe } from "./service";
import { records, vector } from "./memory";
import { answer } from "./tasks";
import type { Redis } from "ioredis";
import type { Database } from "../database";
async function participant(c: Client, id: string, consent = false) {
  const [row] =
    await c.sql`select a.conversation_id,p.consented_at from calls a join call_participants p on a.id=p.call_id join conversation_members m on m.conversation_id=a.conversation_id and m.user_id=p.user_id where a.id=${id} and p.user_id=${c.user} and a.ended_at is null and p.joined_at is not null and p.left_at is null`;
  if (!row || (consent && !row.consented_at))
    throw new AIError("Active call and microphone consent required.", 403);
  return String(row.conversation_id);
}
export function speech(
  api: FastifyInstance,
  client: (r: FastifyRequest) => Promise<Client>,
) {
  api.post("/api/ai/consent", async (req) => {
    const input = Consent.safeParse(req.body);
    if (!input.success) throw new AIError("Invalid consent.");
    const c = await client(req),
      { call, enabled, notes } = input.data;
    if (enabled && !options().speech)
      throw new AIError("Speech is not configured.", 503);
    if (enabled) {
      const [prefs] =
        await c.sql`select safe_mode from users where id=${c.user}`;
      if (prefs?.safe_mode)
        throw new AIError("Safe mode disables transcription.", 403);
    }
    if (enabled && notes && !options().text)
      throw new AIError("Claude is not configured.", 503);
    await participant(c, call);
    await c.sql`update call_participants set consented_at=case when ${enabled} then now() end where user_id=${c.user} and call_id=${call}`;
    if (enabled) {
      const [prefs] =
        await c.sql`select safe_mode from users where id=${c.user}`;
      if (prefs?.safe_mode)
        throw new AIError("Safe mode disables transcription.", 403);
    }
    if (enabled && notes)
      await c.sql`update calls set notes_requested_by=coalesce(notes_requested_by,${c.user}) where id=${call}`;
    return { enabled };
  });
  api.get<{ Params: { id: string } }>("/api/ai/captions/:id", async (req) => {
    const id = RoomId.safeParse(req.params.id);
    if (!id.success) throw new AIError("Invalid call.");
    const c = await client(req),
      room = await participant(c, id.data);
    const listening =
      await c.sql`select u.name from call_participants p join users u on u.id=p.user_id where p.call_id=${id.data} and p.left_at is null and consented_at is not null`;
    return {
      listening: listening.map((r) => r.name),
      lines: (await records(c, room, "", id.data)).slice(-6),
    };
  });
  api.post("/api/ai/speech", { bodyLimit: 10485760 }, async (req) => {
    const c = await client(req);
    const id = req.headers["x-call"],
      mime = String(req.headers["x-audio"] ?? "");
    if (
      req.headers["x-consent"] !== "yes" ||
      !Buffer.isBuffer(req.body) ||
      !req.body.length ||
      !/^audio\/(webm|mp4|ogg|mpeg|wav)$/.test(mime)
    )
      throw new AIError("Select audio and confirm consent.");
    if (id) {
      if (!RoomId.safeParse(id).success || typeof id !== "string")
        throw new AIError("Invalid call.");
      await participant(c, id, true);
    }
    const text = await transcribe(c, req.body, mime);
    if (id && text) {
      await participant(c, id, true);
      await c.sql`insert into call_transcripts(call_id,speaker_id,body,embedding) values(${id},${c.user},${text},${vector(text)}::vector)`;
    }
    return { text };
  });
}
export async function postNotes(
  db: Database,
  redis: Redis,
  notify: (ids: string[], room: string, user: string) => void,
) {
  if (!options().text) return;
  const sql = db.$client;
  const pending =
    await sql`select a.id,a.conversation_id room,a.notes_requested_by as author from calls a where a.ended_at<now()-interval '3 seconds' and a.ended_at>now()-interval '1 day' and exists(select 1 from users where id=a.notes_requested_by and not safe_mode) and notes_requested_by is not null and exists(select 1 from call_transcripts where call_id=a.id) and not exists(select 1 from call_summaries where call_id=a.id) limit 12`;
  for (const call of pending) {
    if (!(await redis.set("notes:" + call.id, "1", "EX", 300, "NX"))) continue;
    const c = { sql, user: call.author, redis };
    const result = await answer(c, {
      task: "Call notes",
      room: call.room,
      call: call.id,
      language: "English",
      input: "",
      consent: true,
    });
    const saved = await sql.begin(async (tx) => {
      const [row] =
        await tx`insert into call_summaries(call_id,summary) values(${call.id},${JSON.stringify({ text: result.text })}::jsonb) on conflict do nothing returning call_id`;
      if (!row) return false;
      await tx`insert into messages(conversation_id,sender_id,type,payload,client_msg_id) values(${call.room},${c.user},'notes',${JSON.stringify({ text: ("Copilot · Call notes\n" + result.text).slice(0, 4000) })}::jsonb,${randomUUID()})`;
      return true;
    });
    if (saved) {
      const peers =
        await sql`select user_id from conversation_members where conversation_id=${call.room}`;
      notify(
        peers.map((p) => p.user_id),
        call.room,
        c.user,
      );
    }
  }
}
