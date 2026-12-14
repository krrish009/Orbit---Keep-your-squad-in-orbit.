import { Studio, type StudioInput } from "@orbit/shared-types";
import { type Context, Rejected } from "../chat/gateway";
import { setSpeaker } from "./provider";
export async function studio({ sql, user, notify }: Context, a: StudioInput) {
  const [call] =
    await sql`select a.mode,a.starter,a.conversation_id,a.mood from calls a join call_participants p on p.call_id=a.id join conversation_members m on m.conversation_id=a.conversation_id and m.user_id=p.user_id where a.id=${a.call} and a.ended_at is null and p.user_id=${user} and p.joined_at is not null and p.left_at is null`;
  if (!call) throw new Rejected("Join the call first.");
  if (!["read", "vote"].includes(a.action) && call.starter !== user)
    throw new Rejected("Only the host can change these settings.");
  const people =
    await sql`select user_id,speaker from call_participants where call_id=${a.call} and joined_at is not null and left_at is null`;
  if (a.action === "role") {
    if (
      call.mode !== "stage" ||
      a.user === user ||
      !people.some((p) => p.user_id === a.user)
    )
      throw new Rejected("Select a stage guest.");
    await setSpeaker(a.call, a.user, a.speaker);
    await sql`update call_participants set speaker=${a.speaker} where call_id=${a.call} and user_id=${a.user}`;
  }
  if (a.action === "mood")
    await sql`update calls set mood=${a.mood} where id=${a.call}`;
  if (a.action === "poll") {
    if (new Set(a.options).size !== a.options.length)
      throw new Rejected("Use different choices.");
    const created =
      await sql`insert into live_polls(call_id,question,options) values(${a.call},${a.question},${JSON.stringify(a.options)}::jsonb) on conflict do nothing returning id`;
    if (!created.length) throw new Rejected("Close the current poll first.");
  }
  if (a.action === "vote") {
    const voted =
      await sql`insert into live_votes(poll_id,user_id,choice) select id,${user},${a.choice} from live_polls where call_id=${a.call} and id=${a.poll} and not closed and jsonb_array_length(options)>${a.choice} on conflict(poll_id,user_id) do update set choice=excluded.choice returning poll_id`;
    if (!voted.length) throw new Rejected("Invalid choice or poll closed.");
  }
  if (a.action === "close")
    await sql`update live_polls set closed=true where id=${a.poll} and call_id=${a.call}`;
  if (a.action !== "read")
    notify(
      people.map((p) => p.user_id),
      "call:join",
      call.conversation_id,
    );
  const [poll] =
    await sql`select id,question,options,closed from live_polls where call_id=${a.call} order by created_at desc limit 1`;
  const votes = poll
    ? await sql`select user_id,choice from live_votes where poll_id=${poll.id}`
    : [];
  return Studio.parse({
    host: call.starter,
    mood: a.action === "mood" ? a.mood : call.mood,
    speakers: people
      .filter(
        (p) =>
          p.user_id === call.starter ||
          (a.action === "role" && a.user === p.user_id ? a.speaker : p.speaker),
      )
      .map((p) => p.user_id),
    poll: poll
      ? {
          ...poll,
          votes: poll.options.map(
            (_: string, i: number) =>
              votes.filter((v) => v.choice === i).length,
          ),
          choice: votes.find((v) => v.user_id === user)?.choice ?? null,
        }
      : null,
  });
}
