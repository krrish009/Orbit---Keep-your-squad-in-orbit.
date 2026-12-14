import { randomUUID } from "node:crypto";
import { Lounge, flagged, type Action } from "@orbit/shared-types";
import { writable } from "./chat/rooms";
import { Rejected, type Context } from "./chat/gateway";
import { generate, options } from "./ai/service";
export async function social(
  ctx: Context,
  a: Extract<Action, { op: "social" }>,
) {
  const { user, sql, redis } = ctx,
    room = a.room;
  const ids = await writable(ctx, room);
  const key = "flash:" + room;
  if (a.action === "post") {
    const [p] = await sql`select name,safe_mode from users where id=${user}`;
    if (flagged(a.text)) {
      if (p.safe_mode || !a.consent || !options().text)
        throw new Rejected(
          "Flagged text. Rephrase it or enable moderation review.",
        );
      const verdict = await generate(
        ctx,
        "moderation",
        "Reply with ALLOW only for civil, non-abusive text, otherwise BLOCK.",
        { text: a.text },
      );
      if (verdict.text.trim() !== "ALLOW")
        throw new Rejected("Please rephrase that message.");
    }
    const entry = JSON.stringify({
      text: a.text,
      label: a.anonymous ? "Anonymous" : p.name,
      at: Date.now(),
    });
    await redis.eval(
      `
      redis.call('RPUSH',KEYS[1],ARGV[1])
      redis.call('LTRIM',KEYS[1],-60,-1)
      if redis.call('TTL',KEYS[1])<0 then redis.call('EXPIRE',KEYS[1],3600) end
      return 1
    `,
      1,
      key,
      entry,
    );
  }
  if (a.action === "poll") {
    if (
      new Set(a.options).size !== a.options.length ||
      flagged([a.question, ...a.options].join(" "))
    )
      throw new Rejected(
        "Check your question and use unique, respectful choices.",
      );
    await sql.begin(async (tx) => {
      const [m] =
        await tx`insert into messages(conversation_id,sender_id,type,payload,client_msg_id) values(${room},${user},'poll',${JSON.stringify({ text: "Poll · " + a.question })}::jsonb,${randomUUID()}) returning id`;
      await tx`insert into polls(message_id,options) values(${m.id},${JSON.stringify(a.options)}::jsonb)`;
    });
    ctx.notify(ids, "message:new", room);
  }
  if (a.action === "vote") {
    const [v] =
      await sql`insert into poll_votes(poll_id,user_id,choice) select p.id,${user},${a.choice} from polls p join messages m on m.id=p.message_id where p.id=${a.poll} and m.conversation_id=${room} and m.deleted_at is null and jsonb_array_length(p.options)>${a.choice} on conflict(poll_id,user_id) do update set choice=excluded.choice returning choice`;
    if (!v) throw new Rejected("Poll unavailable.");
  }
  const polls =
    await sql`select p.id,substring(m.payload->>'text' from 8) question,p.options,(select choice from poll_votes where user_id=${user} and poll_id=p.id) choice, array(select count(v.choice)::int from generate_series(0,jsonb_array_length(p.options)-1) i left join lateral (select choice from poll_votes where poll_id=p.id and choice=i) v on true group by i order by i) counts from polls p join messages m on p.message_id=m.id where m.conversation_id=${room} and m.deleted_at is null order by m.seq desc limit 10`;
  const posts = await redis.lrange(key, 0, -1);
  return Lounge.parse({
    polls,
    posts: posts.map((p) => JSON.parse(p)),
    until: Date.now() + 1000 * Math.max(0, await redis.ttl(key)),
  });
}
