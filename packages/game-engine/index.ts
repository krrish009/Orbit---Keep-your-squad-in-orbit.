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
