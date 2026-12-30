import ChordText from "@/components/tab/chordtext";
import { annotateChordLines, wrapTab } from "@/utils/tabFormatting";
import { useEffect, useMemo, useState } from "react";
import { isMobile } from "react-device-detect";
import useChords from "./useChords";
import useWindowDimensions from "./useWindowDimensions";

export default function useFormattedTab(plainTab: string, transposition: number, fontSize: number) {
  const annotatedTab = useMemo(() => annotateChordLines(plainTab), [plainTab]);
  const { chords, transposedChords } = useChords(annotatedTab, transposition);

  const { width } = useWindowDimensions();

  const [inversions, setInversions] = useState<{ [key: string]: number }>({});

  const lineCutoff = useMemo(() => Math.floor((width + 16) / (fontSize * 0.67)), [width, fontSize]);

  const formattedTab = useMemo(() => wrapTab(annotatedTab, lineCutoff), [annotatedTab, lineCutoff]);

  useEffect(() => {
    setInversions(() => {
      let newValue = {};
      Object.assign(newValue, ...chords.map((k) => ({ [k]: 0 })));
      return newValue;
    });
  }, [chords, transposition]);

  const incrementInversion = (chord: string) => {
    setInversions((old) => {
      let value = { ...old };
      value[chord] += 1;
      return value;
    });
  };

  // Desktop: hovering shows the diagram and clicking the chord cycles the
  // inversion. Mobile has no hover, so tapping must only reveal the diagram;
  // cycling there happens via the popup's cycle button (see ChordText), which
  // calls incrementInversion directly.
  const cycleInversion = (chord: string) => {
    if (!isMobile) incrementInversion(chord);
  };

  let chordElements: Map<string, JSX.Element> = new Map();
  for (let chord of Object.keys(inversions).sort()) {
    // check chord exists, when switching between versions of the same song some renders might not have all chords
    if (transposedChords[chord]) {
      chordElements.set(
        chord,
        <ChordText
          transposedChord={transposedChords[chord]}
          fontSize={fontSize}
          inversion={inversions[chord] ?? 0}
          isMobile={isMobile}
          onCycle={() => incrementInversion(chord)}
        />
      );
    }
  }

  return {
    cycleInversion,
    formattedTab,
    chordElements,
  };
}
