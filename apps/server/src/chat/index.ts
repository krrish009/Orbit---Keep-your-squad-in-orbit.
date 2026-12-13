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
  switch (a.op) {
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
