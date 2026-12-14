import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { games, type Position } from "@orbit/game-engine";
const resolve = createRequire(import.meta.url).resolve;
let engines = 0;
export function stockfish(moves: string[]): Promise<string> {
  return new Promise((done, fail) => {
    if (engines >= 3) return fail(Error("Engine busy"));
    const engine = spawn(
      process.execPath,
      [resolve("stockfish/src/stockfish-17.1-lite-single-03e3232.js")],
      { stdio: ["pipe", "pipe", "ignore"] },
    );
    engines++;
    const timer = setTimeout(() => engine.kill(), 2500);
    let output = "";
    engine.once("close", () => {
      engines--;
      clearTimeout(timer);
      fail(Error("Engine stopped"));
    });
    engine.on("error", fail);
    engine.stdin.on("error", fail);
    engine.stdout.on("data", (chunk) => {
      output += String(chunk);
      const move = output.match(/bestmove ([a-h][1-8][a-h][1-8][qrbn]?)\s/);
      if (move) {
        done(move[1]);
        engine.kill();
      }
    });
    engine.stdin.write(
      "uci\nsetoption name Threads value 1\nposition startpos moves " +
        moves.join(" ") +
        "\ngo depth 7\n",
    );
  });
}
export async function reply(s: Position, hard: boolean) {
  const rules = games[s.game];
  if (hard && s.game === "chess") {
    const move = await stockfish(s.moves).catch(() => null);
    if (move && rules.validateMove(s, "bot", move)) return move;
    console.warn("Stockfish unavailable. Using legal capture preference.");
  }
  const m = rules.botMove(s, "bot", Number(hard));
  if (!m) throw Error("No bot move available");
  return m;
}
