import { z } from "zod";
const id = z.uuid();
export const Mode = z.enum(["voice", "video", "stage"]);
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
  speaker: z.boolean().default(true),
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
export const Mood = z.enum([
  "Default",
  "Chill",
  "Party",
  "Study",
  "Late Night",
]);
const scope = { op: z.literal("call:studio"), call: id };
export const StudioAction = z.discriminatedUnion("action", [
  z.object({ ...scope, action: z.literal("read") }),
  z.object({ ...scope, action: z.literal("mood"), mood: Mood }),
  z.object({
    ...scope,
    action: z.literal("role"),
    user: id,
    speaker: z.boolean(),
  }),
  z.object({
    ...scope,
    action: z.literal("poll"),
    question: z.string().trim().min(1).max(150),
    options: z.array(z.string().trim().min(1).max(50)).min(2).max(5),
  }),
  z.object({ ...scope, action: z.literal("close"), poll: id }),
  z.object({
    ...scope,
    action: z.literal("vote"),
    poll: id,
    choice: z.number().int().min(0).max(4),
  }),
]);
export const Studio = z.object({
  host: id.nullable(),
  mood: Mood,
  speakers: z.array(id),
  poll: z
    .object({
      id,
      question: z.string(),
      options: z.array(z.string()),
      votes: z.array(z.number()),
      choice: z.number().nullable(),
      closed: z.boolean(),
    })
    .nullable(),
});
export type StudioInput = z.infer<typeof StudioAction>;
const unit = z.number().min(0).max(1);
export const Mark = z.object({
  screen: z.string().max(128),
  tool: z.enum(["laser", "draw", "clear"]),
  x: unit,
  y: unit,
  x0: unit,
  y0: unit,
});
export const Effect = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("throw"),
    object: z.enum(["tomato", "confetti"]),
  }),
  z.object({
    kind: z.literal("sound"),
    sound: z.enum(["pop", "whoosh", "applause"]),
  }),
]);
