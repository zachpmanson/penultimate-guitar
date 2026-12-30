import { useEffect, useRef, useState } from "react";

export default function useTabMeasure(fontSize: number) {
  const pre = useRef<HTMLPreElement>(null);
  const [width, setWidth] = useState(Infinity);
  const [measure, setMeasure] = useState(() => (text: string, _chord: boolean) => text.length);

  useEffect(() => {
    const sheet = pre.current!;
    // The pre can be wider than the available space (e.g. a long divider).
    const viewport = sheet.parentElement!;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const { fontFamily } = getComputedStyle(pre.current!);
    const normal = document.createElement("canvas").getContext("2d")!;
    const bold = document.createElement("canvas").getContext("2d")!;
    normal.font = `${fontSize}px ${fontFamily}`;
    bold.font = `bold ${normal.font}`;
    const widths = new Map<string, number>();
    setMeasure(() => (text: string, chord: boolean) => {
      // Chord badges have 2px padding on each side (globals.css).
      const key = chord ? `ch:${text}` : text;
      if (!widths.has(key)) widths.set(key, chord ? bold.measureText(text).width + 4 : normal.measureText(text).width);
      return widths.get(key)!;
    });
  }, [fontSize]);

  return { pre, width, measure };
}
