import { Source } from "@orbit/shared-types";
import { AIError, type Client } from "./service";
export function vector(text: string) {
  const values = new Array<number>(1536).fill(0);
  const terms =
    text
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  for (const word of terms) {
    let h = 2166136261;
    for (const ch of word) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    values[(h >>> 0) % 1536] += 1;
  }
  if (!terms.length) values[0] = 1;
  return JSON.stringify(values);
}
export async function member(c: Client, room: string) {
  const [r] =
    await c.sql`select 1 from conversation_members where user_id=${c.user} and conversation_id=${room}`;
  if (!r) throw new AIError("Conversation unavailable.", 403);
}
export async function records(
  c: Client,
  room: string,
  query = "",
  call?: string,
) {
  await member(c, room);
  const { sql } = c;
  if (call) {
    const rows =
      await sql`select t.id,t.at_time::text at,t.body,u.name,'caption' kind from call_transcripts t join users u on u.id=t.speaker_id join calls a on a.id=t.call_id where t.call_id=${call} and a.conversation_id=${room} order by t.at_time desc limit 100`;
    return Source.array().parse(rows.reverse());
  }
  if (!query) {
    const rows =
      await sql`select m.id,m.created_at::text at,left(m.payload->>'text',550) body,u.name,'message' kind from messages m join users u on u.id=m.sender_id where m.conversation_id=${room} and m.deleted_at is null and m.type='text' and (m.unlock_at is null or m.unlock_at<=now()) and (m.expires_at is null or m.expires_at>now()) order by seq desc limit 32`;
    return Source.array().parse(rows.reverse());
  }
  const legacy =
    await sql`select id,payload->>'text' body from messages where conversation_id=${room} and type='text' and deleted_at is null and embedding is null order by seq desc limit 100`;
  if (legacy.length)
    await sql.begin(async (tx) => {
      for (const row of legacy)
        if (row.body)
          await tx`update messages set embedding=${vector(row.body)}::vector where id=${row.id} and embedding is null and deleted_at is null`;
    });
  const v = vector(query);
  const rows = await sql`select id,at,body,name,kind from (
 select m.id,m.created_at::text at,left(m.payload->>'text',550) body,u.name,'message' kind,m.embedding <=> ${v}::vector distance from messages m join users u on u.id=m.sender_id
 where m.conversation_id=${room} and m.deleted_at is null and m.type='text' and (m.unlock_at is null or m.unlock_at<=now()) and (m.expires_at is null or m.expires_at>now())
 union all select t.id,t.at_time::text,left(t.body,550),u.name,'caption',t.embedding <=> ${v}::vector from call_transcripts t join users u on u.id=t.speaker_id join calls a on a.id=t.call_id where a.conversation_id=${room}
 ) matches where distance<1 order by distance,at desc limit 12`;
  return Source.array().parse(rows);
}
