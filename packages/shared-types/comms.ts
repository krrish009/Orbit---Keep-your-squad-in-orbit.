import { Social } from "./social";
import { Review } from "./protection";
import { Protect } from "./protection";
import { Vault } from "./vault";
import { Work } from "./work";
import { WorldAction, Move } from "./worlds";
import { arenaCommands } from "./arena";
import { callCommands, StudioAction } from "./calls";
import { z } from "zod";
const id = z.uuid(),
  name = z.string().trim().min(1).max(40),
  room = { room: id },
  message = { ...room, message: id },
  text = z.string().trim().min(1).max(4000);
export const avatars = [
  "🪐",
  "🌌",
  "🌙",
  "🚀",
  "🌍",
  "☄️",
  "🛰️",
  "⭐",
] as const;
export const emojis = ["❤️", "👍", "😂", "🔥", "😮", "🎉"] as const;
export const Identity = z.object({
  id,
  name,
  avatar: z.enum(avatars),
  code: z.string(),
});
export const Contact = Identity.extend({
  status: z.enum(["incoming", "outgoing", "accepted"]),
  online: z.boolean(),
  last: z.string().nullable(),
});
export const Conversation = z.object({
  id,
  title: z.string(),
  kind: z.enum(["dm", "group"]),
  members: z.array(Identity),
  owner: id.nullable(),
  preview: z.string(),
  unread: z.number(),
  latest: z.number(),
  updated: z.string(),
});
export const Inbox = z.object({
  me: Identity,
  contacts: z.array(Contact),
  rooms: z.array(Conversation),
});
export const Media = z.object({
  id,
  name: z.string(),
  mime: z.string(),
  bytes: z.number(),
  peaks: z.array(z.number()).optional(),
});
export const ChatMessage = z.object({
  game: z.uuid().nullable().optional(),
  id,
  seq: z.number(),
  client: id,
  author: id,
  body: z.string(),
  at: z.string(),
  edited: z.boolean(),
  deleted: z.boolean(),
  file: Media.nullable(),
  reply: z.object({ author: id, body: z.string() }).nullable(),
  reactions: z.array(z.object({ emoji: z.enum(emojis), user: id })),
  delivered: z.number(),
  read: z.number(),
});
export const History = z.array(ChatMessage);
export const Notify = z.object({
  room: id.optional(),
  event: z.enum([
    "game:state",
    "game:over",
    "game:create",
    "call:invite",
    "call:join",
    "call:end",
    "inbox",
    "message:new",
    "receipt:read",
    "presence:update",
    "typing:start",
    "typing:stop",
  ]),
  user: id,
});
export const Send = z
  .object({
    op: z.literal("message:send"),
    ...room,
    client: id,
    body: z.string().trim().max(4000),
    reply: id.optional(),
    file: id.optional(),
  })
  .refine((v) => v.body || v.file);
export const Command = z.discriminatedUnion("op", [
  Social,
  Review,
  Protect,
  Vault,
  Work,
  WorldAction,
  Move,
  ...callCommands,
  StudioAction,
  ...arenaCommands,
  z.object({ op: z.literal("inbox") }),
  z.object({ op: z.literal("profile"), name, avatar: z.enum(avatars) }),
  z.object({
    op: z.literal("invite"),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-F0-9]{12}$/),
  }),
  z.object({
    op: z.literal("friend"),
    peer: id,
    action: z.enum(["accept", "remove"]),
  }),
  z.object({ op: z.literal("dm"), peer: id }),
  z.object({
    op: z.literal("group"),
    title: name,
    members: z.array(id).min(1).max(31),
  }),
  z.object({
    op: z.literal("manage"),
    ...room,
    action: z.enum(["add", "remove", "leave", "rename"]),
    peer: id.optional(),
    title: name.optional(),
  }),
  z.object({ op: z.literal("typing"), ...room, active: z.boolean() }),
  z.object({
    op: z.literal("history"),
    ...room,
    before: z.number().int().positive().optional(),
  }),
  z.object({
    op: z.literal("receipt"),
    ...room,
    through: z.number().int().positive(),
    read: z.boolean(),
  }),
  Send,
  z.object({ op: z.literal("react"), ...message, emoji: z.enum(emojis) }),
  z.object({ op: z.literal("edit"), ...message, body: text }),
  z.object({ op: z.literal("delete"), ...message }),
]);
export const Result = z.union([
  z.object({ ok: z.literal(true), value: z.unknown() }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export const RoomId = id;
export type Action = z.infer<typeof Command>;
export type Person = z.infer<typeof Identity>;
export type Room = z.infer<typeof Conversation>;
export type Item = z.infer<typeof ChatMessage>;
export type Pending = z.infer<typeof Send>;
export type Snapshot = z.infer<typeof Inbox>;
export type Notice = z.infer<typeof Notify>;
export type Login = z.infer<typeof import("./index").Session>;
export const Push = z.object({
  endpoint: z.url().max(2048),
  keys: z.object({ p256dh: z.string().max(150), auth: z.string().max(100) }),
  remove: z.boolean().optional(),
});
