import type { Action } from "@orbit/shared-types";
import type { Context } from "./gateway";
import { audience } from "./rooms";
export async function receipt(
  ctx: Context,
  a: Extract<Action, { op: "receipt" }>,
) {
  const { sql, user, notify } = ctx;
  const ids = await audience(ctx, a.room);
  const changed =
    await sql`insert into message_receipts(message_id,user_id,delivered_at,read_at)
 select m.id,${user},now(),case when ${a.read} then now() end from messages m
 left join message_receipts r on r.message_id=m.id and r.user_id=${user}
 where m.conversation_id=${a.room} and m.sender_id<>${user} and m.seq<=${a.through} and m.deleted_at is null
 and (r.delivered_at is null or (${a.read} and r.read_at is null))
 on conflict (message_id,user_id) do update set read_at=excluded.read_at
 where message_receipts.read_at is null and excluded.read_at is not null returning message_id`;
  if (changed.length) notify(ids, "receipt:read", a.room);
}
