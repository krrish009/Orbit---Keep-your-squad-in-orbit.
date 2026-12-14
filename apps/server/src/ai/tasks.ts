import { flagged } from "@orbit/shared-types";
export { flagged };
import { type Question, type Task } from "@orbit/shared-types";
import { AIError, generate, type Client, options, rate } from "./service";
import { member, records } from "./memory";
const instruction: Record<Task, string> = {
  Mediator:
    "Rewrite only the supplied draft calmly in the same language. Preserve boundaries and facts, remove insults. Return just the new draft.",
  "Study coach":
    "Teach the selected topic using a worked example, then ask one practice question. Use the learner's answer for feedback.",
  "Interview coach":
    "Act as an interviewer for the requested role. Give specific feedback on any supplied answer and ask one follow-up question.",
  Icebreaker:
    "Offer three friendly, inclusive conversation starters about the topic.",
  "Game master":
    "Host a short, family-friendly improv game. Supply rules, a scene and the next turn.",
  "Task draft":
    "Extract one actionable task title from this transcript in at most 160 characters. Return only the title.",
  Diagram:
    "Turn the supplied sketch coordinates and labels into a clean flowchart. Return ONLY JSON as an object with a lines property. Each line is an array of 2 to 5 points with numeric x and y between 0 and 100. At most 12 lines. Align nodes and connect them. No markdown.",
  Ask: "Answer the question using relevant records. Cite [1], [2] etc by record number. Say when evidence is missing.",
  "Smart reply":
    "Suggest three short natural replies to the latest messages, one per line.",
  Rewrite:
    "Rewrite the draft in the requested tone. Return only the draft. Preserve factual details.",
  Translate:
    "Translate the input into the requested language. Return only the translation.",
  "Catch me up":
    "Summarize recent discussion, decisions and outstanding tasks with [number] citations.",
  Search:
    "Answer using only matching sources with numbered citations. Say if the evidence is insufficient.",
  "Review tone":
    "Assess the tone for harassment or conflict and privately suggest a calm, respectful alternative.",
  Commentary:
    "Give one lively sentence of game commentary and one helpful hint from the public state only.",
  "Call notes":
    "Provide concise notes with decisions, next steps, owners and open questions. Use [number] citations and distinguish unanswered questions.",
};
export async function answer(c: Client, q: Question) {
  await member(c, q.room);
  const { task, input, language } = q;
  if (
    !input &&
    [
      "Ask",
      "Diagram",
      "Task draft",
      "Mediator",
      "Study coach",
      "Interview coach",
      "Rewrite",
      "Translate",
      "Review tone",
      "Search",
    ].includes(task)
  )
    throw new AIError("Enter a question or draft first.");
  if (task === "Mediator" && !flagged(input))
    return { text: input, sources: [] };
  if (task === "Review tone" && !flagged(input))
    return {
      text: "No match in the local tone filter. This is a limited keyword check.",
      sources: [],
    };
  if (task === "Search") await rate(c, "lookup", 20);
  let query = input;
  if (task === "Search" && options().text) {
    const extra = await generate(
      c,
      "search terms",
      "Return up to six synonyms or related keywords for the query. No commentary.",
      { query },
    );
    query += " " + extra.text.slice(0, 160);
  }
  let game;
  if (task === "Commentary") {
    if (!q.game) throw new AIError("Open an Arena match first.");
    const [row] =
      await c.sql`select game,state->>'status' status,state->>'reason' reason,state->'position'->'cells' cells,state->'position'->'pieces' pieces,state->'position'->>'notice' notice,state->'position'->>'last' last from game_sessions where id=${q.game} and conversation_id=${q.room}`;
    if (!row) throw new AIError("Match unavailable.", 403);
    game = row;
  }
  if (task === "Call notes" && !q.call) throw new AIError("Select a call.");
  const sources = [
    "Rewrite",
    "Diagram",
    "Task draft",
    "Mediator",
    "Study coach",
    "Interview coach",
    "Icebreaker",
    "Game master",
    "Translate",
    "Review tone",
    "Commentary",
  ].includes(task)
    ? []
    : await records(
        c,
        q.room,
        task === "Search" ? query : "",
        task === "Call notes" || task === "Ask" ? q.call : undefined,
      );
  if (task === "Search" && (!sources.length || !options().text))
    return {
      text: sources.length ? "Local keyword matches" : "No matching sources.",
      sources,
    };
  if (
    !sources.length &&
    ["Catch me up", "Smart reply", "Call notes"].includes(task)
  )
    throw new AIError("No eligible messages or captions yet.");
  const response = await generate(c, task, instruction[task], {
    input,
    language,
    game,
    records: sources.map(({ name, body, at }, i) => ({
      number: i + 1,
      name,
      body: body.slice(0, 420),
      at,
    })),
  });
  return { ...response, sources };
}
