import { z } from "zod";
const id = z.uuid();
const packet = z.object({
  nonce: z.string().regex(/^[0-9a-f]{24}$/),
  ciphertext: z
    .string()
    .min(34)
    .max(8230)
    .regex(/^(?:[a-f0-9]{2})+$/),
});
export const Vault = z.object({
  op: z.literal("vault"),
  room: id,
  packet: packet.optional(),
  remove: z
    .string()
    .regex(/^[0-9]{1,18}$/)
    .optional(),
});
export const Envelopes = z.array(packet.extend({ id: z.string(), sender: id }));
