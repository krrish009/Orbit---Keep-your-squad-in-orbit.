import { create } from "zustand";
import { persist } from "zustand/middleware";
export const modes = ["Default", "Chill", "Party", "Study", "Late Night"];
type Preferences = {
  mode: string;
  lite: boolean;
  paused: boolean;
  change: (
    patch: Partial<Pick<Preferences, "mode" | "lite" | "paused">>,
  ) => void;
};
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      mode: modes[0],
      lite: false,
      paused: false,
      change: (patch) => set(patch),
    }),
    { name: "orbit-appearance", skipHydration: true },
  ),
);
