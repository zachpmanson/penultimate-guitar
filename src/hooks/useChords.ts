import { useConfigStore } from "@/state/config";
import { TransposedChord } from "@/types/tab";
import { useMemo, useState } from "react";

const NATURALS: { [key: string]: number } = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
  H: 11, // exists in some German songs, see tab/1684995
};

const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

function pitchClass(note: string): number | undefined {
  const match = note.match(/^([A-H])([#b]?)$/);
  if (!match) return undefined;
  const offset = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  return (NATURALS[match[1]] + offset + 12) % 12;
}

const instrument = {
  strings: 6,
  fretsOnChord: 4,
  name: "Guitar",
  keys: [],
  tunings: {
    standard: ["E", "A", "D", "G", "B", "E"],
  },
};

export default function useChords(plainTab: string, transposition: number = 0) {
  const { guitarChords: chordsDB, accidentals } = useConfigStore();
  let keys = chordsDB?.keys;

  const allChords = useMemo(() => {
    return plainTab.match(/\[ch\](.*?)\[\/ch\]/gm);
  }, [plainTab]);

  const chords = useMemo(() => {
    return [...new Set(allChords?.map((c) => c.replace("[ch]", "").replace("[/ch]", "")))];
  }, [allChords]);

  const transposedChords = useMemo(() => {
    const names = accidentals === "flat" ? FLAT_NAMES : SHARP_NAMES;
    const shift = (pc: number) => (((pc + transposition) % 12) + 12) % 12;

    function transposeChord(chord: string): TransposedChord {
      const matches = chord.match(/^[A-Z][#b]?/);
      const key = matches ? matches[0] : "N/A";
      const [simpleSuffix, bassNote] = chord.replace(/^[A-Z][#b]?/g, "").split("/");

      const keyPc = pitchClass(key);
      const transposedKey = keyPc === undefined ? key : names[shift(keyPc)];
      const bassPc = bassNote ? pitchClass(bassNote) : undefined;
      const transposedBassNote = bassPc === undefined ? bassNote : names[shift(bassPc)];

      const chordSuffix = chordsDB?.suffixes ? getSuffix(simpleSuffix, chordsDB?.suffixes) : "major";
      const chordsDBKey = keyPc === undefined ? key : keys?.[shift(keyPc)] ?? SHARP_NAMES[shift(keyPc)];

      return {
        fullChord: `${transposedKey}${simpleSuffix}${bassNote?.length > 0 ? `/${transposedBassNote}` : ""}`,
        chordDbChord: chordsDBKey.replace("#", "sharp"),
        simpleSuffix: simpleSuffix, // TODO check if needed
        fullSuffix: chordSuffix,
        key: transposedKey,
      };
    }

    return Object.fromEntries(chords.map((chord) => [chord, transposeChord(chord)]));
  }, [chords, transposition, accidentals, chordsDB?.suffixes, keys]);

  return {
    chords: chords,
    transposedChords: transposedChords,
  };
}

const SUBS = {
  "": "major",
  m: "minor",
  sus: "sus4",
};
/**
 * @param chordSuffix
 * @param SUFFIXES list of proper suffixes
 * @returns the proper suffix of the chord
 */
function getSuffix(chordSuffix: string, SUFFIXES: string[]) {
  let FULL_SUFFIX_MAP: { [key: string]: string } = {
    ...SUBS,
  };
  for (let suffix of SUFFIXES) {
    FULL_SUFFIX_MAP[suffix] = suffix;
  }
  chordSuffix = FULL_SUFFIX_MAP[chordSuffix];
  for (let suffix of Object.values(FULL_SUFFIX_MAP)) {
    if (suffix === chordSuffix) {
      return suffix;
    }
  }
  return "major";
}
