export interface GameDefinition<State, Move, View> {
  setup(players: readonly string[], seed: number): State;
  validateMove(state: Readonly<State>, actor: string, move: Move): boolean;
  applyMove(state: Readonly<State>, actor: string, move: Move): State;
  getView(state: Readonly<State>, viewer: string | null): View;
  isGameOver(state: Readonly<State>): boolean;
  botMove(
    state: Readonly<State>,
    actor: string,
    difficulty: number,
  ): Move | null;
}
import { grid } from "./grid";
import { ludo } from "./ludo";
import { chess } from "./chess";
import { prism } from "./prism";
import { teen, rummy, tricks } from "./cards";
import { carrom, climb, four } from "./sports";
import { sketch, cipher, trivia, truth, either } from "./party";
export { loadQuiz, type Quiz } from "./party";
export { jumps } from "./sports";
export const games = {
  teen,
  rummy,
  tricks,
  carrom,
  climb,
  four,
  sketch,
  cipher,
  trivia,
  truth,
  either,
  grid,
  ludo,
  chess,
  prism,
};
export { offset, safe } from "./ludo";
export { chessPosition } from "./chess";
export type { Position } from "./core";
