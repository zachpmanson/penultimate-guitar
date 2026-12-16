import { ChordDB } from "@/models/chorddb.models";
import { Accidentals, Mode } from "@/models/models";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { SavedTabsSort } from "@/utils/sort";

type ConfigState = {
  mode: Mode;
  guitarChords?: ChordDB.GuitarChords;
  debugMode: boolean;
  savedTabsSort: SavedTabsSort;
  accidentals: Accidentals;
};

type ConfigActions = {
  setMode: (mode: Mode) => void;
  setGuitarChords: (chords: ChordDB.GuitarChords) => void;
  setDebugMode: (debugMode: boolean) => void;
  setSavedTabsSort: (savedTabsSort: SavedTabsSort) => void;
  setAccidentals: (accidentals: Accidentals) => void;
};

export const useConfigStore = create<ConfigState & ConfigActions>()(
  persist(
    (set) => ({
      mode: "default",
      setMode: (mode: Mode) => set(() => ({ mode })),

      guitarChords: undefined,
      setGuitarChords: (chords: ChordDB.GuitarChords) => set(() => ({ guitarChords: chords })),
      debugMode: false,
      setDebugMode: (debugMode: boolean) => set(() => ({ debugMode })),
      savedTabsSort: "name",
      setSavedTabsSort: (savedTabsSort: SavedTabsSort) => set(() => ({ savedTabsSort })),
      accidentals: "sharp",
      setAccidentals: (accidentals: Accidentals) => set(() => ({ accidentals })),
    }),
    {
      name: "config-storage", // name of the item in the storage (must be unique)
    }
  )
);
