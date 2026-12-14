import { QuizBank as bank } from "@orbit/shared-types";
import { generate, options, type Client } from "../ai/service";
import { Rejected } from "../chat/gateway";
export async function quiz(ctx: Client, seed: number) {
  if (!options().text)
    throw new Rejected("Configure Claude or uncheck AI questions.");
  try {
    const { text } = await generate(
      ctx,
      "Trivia",
      "Create four family-friendly general science questions. Return only a JSON array of four objects, each with question (string), answers (three different short strings), correct (zero-based integer).",
      { seed },
    );
    return bank.parse(JSON.parse(text));
  } catch {
    throw new Rejected("AI questions unavailable. Try the built-in deck.");
  }
}
