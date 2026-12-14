import { social } from "../social";
import { review } from "../review";
import { protect, limits } from "../protection";
import { vault } from "../vault";
import { work } from "../work";
import { world, move } from "../worlds";
import { studio } from "../calls/studio";
import { arena } from "../arena";
import { history as callHistory } from "../calls/history";
import { invite, join } from "../calls/admission";
import { end, heartbeat } from "../calls/lifecycle";
import { Inbox, type Action } from "@orbit/shared-types";
import type { Context } from "./gateway";
import { contacts, typing } from "./presence";
import { profile, updateProfile } from "./profile";
import { friendship } from "./squad";
import { manage, createGroup } from "./group";
import { rooms, direct } from "./rooms";
import { send, history } from "./messages";
import { receipt } from "./receipts";
import { change } from "./actions";
import { push } from "./push";
export async function handle(ctx: Context, a: Action) {
  if (a.op === "protect") return protect(ctx, a);
  await limits(ctx, a);
  switch (a.op) {
    case "social":
      return social(ctx, a);
    case "review":
      return review(ctx, a);
    case "vault":
      return vault(ctx, a);
    case "work":
      return work(ctx, a);
    case "world":
      return world(ctx, a);
    case "world:move":
      return move(ctx, a);
    case "call:studio":
      return studio(ctx, a);
    case "game:practice":
    case "game:state":
    case "game:list":
    case "game:create":
    case "game:move":
    case "game:leave":
    case "game:react":
    case "game:join":
      return arena(ctx, a);
    case "call:list":
      return callHistory(ctx);
    case "call:invite":
      return invite(ctx, a.room, a.mode);
    case "call:join":
      return join(ctx, a.call);
    case "call:decline":
    case "call:end":
      return end(ctx, a.call, a.op === "call:decline");
    case "call:heartbeat":
      return heartbeat(ctx, a.call);
    case "inbox": {
      const [me, list, threads] = await Promise.all([
        profile(ctx),
        contacts(ctx),
        rooms(ctx),
      ]);
      return Inbox.parse({ me, contacts: list, rooms: threads });
    }
    case "profile":
      return updateProfile(ctx, a);
    case "invite":
    case "friend":
      return friendship(ctx, a);
    case "dm":
      return direct(ctx, a.peer);
    case "group":
      return createGroup(ctx, a);
    case "manage":
      return manage(ctx, a);
    case "typing":
      return typing(ctx, a.room, a.active);
    case "message:send":
      if (await send(ctx, a))
        void push(ctx, a.room).catch(() =>
          console.warn("Push delivery failed"),
        );
      return;
    case "history":
      return history(ctx, a.room, a.before);
    case "receipt":
      return receipt(ctx, a);
    case "edit":
    case "delete":
    case "react":
      return change(ctx, a);
  }
}
