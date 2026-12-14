import { vector } from "../ai/memory";
import { History, Media, type Pending } from "@orbit/shared-types";
import { Rejected, type Context } from "./gateway";
import { audience, writable } from "./rooms";
export async function send(ctx: Context, a: Pending) {
  const ids = await writable(ctx, a.room);
  const { user, sql, notify } = ctx;
  const inserted = await sql.begin(async (tx) => {
    await tx`select id from conversations where id=${a.room} for update`;
    const [member] =
      await tx`select 1 from conversation_members where conversation_id=${a.room} and user_id=${user}`;
    if (!member) throw new Rejected("Conversation unavailable.");
    const [old] =
      await tx`select sender_id from messages where conversation_id=${a.room} and client_msg_id=${a.client}`;
    if (old) {
      if (old.sender_id !== user)
        throw new Rejected("Message identifier unavailable.");
      return false;
    }
    if (a.reply) {
      const [target] =
        await tx`select 1 from messages where id=${a.reply} and conversation_id=${a.room} and deleted_at is null`;
      if (!target) throw new Rejected("Original message unavailable.");
    }
    let file = null;
    if (a.file) {
      const [upload] =
        await tx`delete from pending_uploads where id=${a.file} and user_id=${user} and room=${a.room} returning metadata`;
      if (!upload)
        throw new Rejected("Upload unavailable. Attach the file again.");
      file = Media.parse(upload.metadata);
    }
    const [message] =
      await tx`insert into messages(conversation_id,sender_id,type,payload,client_msg_id,reply_id,embedding)
 values(${a.room},${user},${file ? "file" : "text"},${JSON.stringify({ text: a.body, file })}::jsonb,${a.client},${a.reply ?? null},${a.body ? vector(a.body) : null}::vector) returning id`;
    if (file)
      await tx`insert into attachments(id,message_id,object_key,mime,bytes) values(${file.id},${message.id},${file.id},${file.mime},${file.bytes})`;
    return true;
  });
  if (inserted) notify(ids, "message:new", a.room);
  return inserted;
}
export async function history(
  ctx: Context,
  room: string,
  before = Number.MAX_SAFE_INTEGER,
) {
  await audience(ctx, room);
  const rows =
    await ctx.sql`select m.id,m.payload->>'game' as game,m.seq::float8 seq,m.client_msg_id as client,m.sender_id author,m.payload->>'text' body,m.created_at::text as at,
 m.edited_at is not null edited,m.deleted_at is not null deleted,m.payload->'file' as file,
 case when p.id is not null then json_build_object('author',p.sender_id,'body',case when p.deleted_at is not null then 'Message removed' else coalesce(nullif(left(p.payload->>'text',120),''),'Attachment') end) end reply,
 coalesce((select json_agg(json_build_object('emoji',emoji,'user',user_id)) from message_reactions where message_id=m.id),'[]') reactions,
 (select count(delivered_at)::int from message_receipts where message_id=m.id) delivered,
 (select count(read_at)::int from message_receipts where message_id=m.id) read
 from messages m left join messages p on p.id=m.reply_id
 where m.conversation_id=${room} and m.seq<${before} and exists(select 1 from conversation_members where conversation_id=m.conversation_id and user_id=${ctx.user})
 order by m.seq desc limit 50`;
  return History.parse(rows.reverse());
}
