import { vector } from "../ai/memory";
import type { Action } from "@orbit/shared-types";
import { Rejected, type Context } from "./gateway";
import { writable } from "./rooms";
export async function change(
  ctx: Context,
  a: Extract<Action, { op: "react" | "edit" | "delete" }>,
) {
  const ids = await writable(ctx, a.room);
  const { sql, user, notify } = ctx;
  await sql.begin(async (tx) => {
    const [m] =
      await tx`select sender_id,type from messages where conversation_id=${a.room} and id=${a.message} and deleted_at is null for update`;
    if (!m) throw new Rejected("Message unavailable.");
    if (a.op === "react") {
      const rows =
        await tx`delete from message_reactions where message_id=${a.message} and user_id=${user} and emoji=${a.emoji} returning emoji`;
      if (!rows.length)
        await tx`insert into message_reactions values(${a.message},${user},${a.emoji})`;
    } else {
      if (m.type === "poll" && a.op === "edit")
        throw new Rejected("Poll questions cannot be edited.");
      if (m.type === "game")
        throw new Rejected("Game events cannot be edited.");
      if (m.sender_id !== user)
        throw new Rejected("Only the sender can change a message.");
      if (a.op === "edit")
        await tx`update messages set payload=jsonb_set(payload,'{text}',to_jsonb(${a.body}::text)),embedding=${vector(a.body)}::vector,edited_at=now() where id=${a.message}`;
      else {
        await tx`update messages set payload='{"text":""}',reply_id=null,embedding=null,deleted_at=now() where id=${a.message}`;
        await tx`delete from message_reactions where message_id=${a.message}`;
      }
    }
  });
  notify(ids, "inbox", a.room);
}
