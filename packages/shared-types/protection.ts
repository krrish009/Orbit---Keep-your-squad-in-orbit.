import { z } from "zod";
export const Preference = z.object({
  safe: z.boolean(),
  minutes: z.number().int().min(5).max(120),
});
export const Protection = Preference.extend({ used: z.number() });
export const Protect = z.object({
  op: z.literal("protect"),
  settings: Preference.optional(),
});
