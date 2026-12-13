import { z } from "zod";
const id = z.uuid();
export const Mode = z.enum(["voice", "video"]);
export const CallInfo = z.object({
  id,
  room: id,
  mode: Mode,
  starter: id.nullable(),
  caller: z.string(),
  started: z.number(),
  answered: z.number().nullable(),
  ended: z.number().nullable(),
  outcome: z.enum(["ended", "cancelled", "missed", "declined"]).nullable(),
  joined: z.boolean(),
  dismissed: z.boolean(),
  count: z.number(),
});
export const CallList = CallInfo.array();
export const Pass = z.object({
  id,
  room: id,
  url: z.url(),
  token: z.string().min(10),
  mode: Mode,
});
export const callCommands = [
  z.object({ op: z.literal("call:list") }),
  z.object({ op: z.literal("call:invite"), room: id, mode: Mode }),
  z.object({ op: z.literal("call:join"), call: id }),
  z.object({ op: z.literal("call:decline"), call: id }),
  z.object({ op: z.literal("call:end"), call: id }),
  z.object({ op: z.literal("call:heartbeat"), call: id }),
] as const;
export const Gesture = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("reaction"),
    icon: z.enum(["😮", "❤️", "😂", "🎉", "👍", "🔥"]),
  }),
  z.object({ kind: z.literal("hand"), up: z.boolean() }),
]);
export type Call = z.infer<typeof CallInfo>;
export type Admission = z.infer<typeof Pass>;
export type Signal = z.infer<typeof Gesture>;
export type CallMode = z.infer<typeof Mode>;
