import { create } from "zustand";
import { persist } from "zustand/middleware";
export const modes = ["Default", "Chill", "Party", "Study", "Late Night"];
type Preferences = {
  mode: string;
  lite: boolean;
  change: (patch: Partial<Pick<Preferences, "mode" | "lite">>) => void;
};
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({ mode: modes[0], lite: false, change: (patch) => set(patch) }),
    { name: "orbit-appearance", skipHydration: true },
  ),
);
