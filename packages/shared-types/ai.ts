import { z } from "zod";
export const tasks = [
  "Ask",
  "Mediator",
  "Study coach",
  "Interview coach",
  "Icebreaker",
  "Game master",
  "Task draft",
  "Diagram",
  "Smart reply",
  "Rewrite",
  "Translate",
  "Catch me up",
  "Search",
  "Review tone",
  "Commentary",
  "Call notes",
] as const;
export const Prompt = z.object({
  room: z.uuid(),
  task: z.enum(tasks),
  input: z.string().trim().max(4000),
  language: z.string().trim().max(50).default("English"),
  consent: z.literal(true),
  game: z.uuid().optional(),
  call: z.uuid().optional(),
});
export const Settings = z.object({
  text: z.boolean(),
  speech: z.boolean(),
  used: z.number(),
  limit: z.number(),
});
export const Source = z.object({
  id: z.uuid(),
  name: z.string(),
  body: z.string(),
  at: z.string(),
  kind: z.string(),
});
export const Answer = z.object({
  text: z.string(),
  sources: Source.array(),
  cached: z.boolean().optional(),
});
export const Consent = z.object({
  call: z.uuid(),
  enabled: z.boolean(),
  notes: z.boolean(),
});
export const Captions = z.object({
  listening: z.array(z.string()),
  lines: z.array(Source),
});
export type Task = (typeof tasks)[number];
export type Question = z.infer<typeof Prompt>;

export function flagged(s: string) {
  return (
    /\b(?:idiot|stupid|hate you|shut up|loser|moron|kill yourself)\b|[!?]{4,}/i.test(
      s,
    ) || /[A-Z]{12}/.test(s)
  );
}
