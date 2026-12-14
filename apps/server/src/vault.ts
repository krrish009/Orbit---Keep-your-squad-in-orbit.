import { Envelopes, type Action } from "@orbit/shared-types";
import type { Context } from "./chat/gateway";
import { writable } from "./chat/rooms";
export async function vault(ctx: Context, a: Extract<Action, { op: "vault" }>) {
  const { sql, user } = ctx,
    room = a.room;
  await writable(ctx, room);
  if (a.packet)
    await sql`insert into sealed_messages(room,sender,nonce,ciphertext) select ${room},${user},${a.packet.nonce},${a.packet.ciphertext} where exists(select 1 from conversation_members where conversation_id=${room} and user_id=${user}) on conflict do nothing`;
  if (a.remove)
    await sql`delete from sealed_messages where room=${room} and sender=${user} and seq=${a.remove}`;
  const rows =
    await sql`select seq::text id,sender,nonce,ciphertext from sealed_messages where room=${room} and exists(select 1 from conversation_members where conversation_id=${room} and user_id=${user}) order by seq desc limit 50`;
  return Envelopes.parse(rows.reverse());
}
