// node --experimental-strip-types --test tests/tabFormatting.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { annotateChordLines, wrapTab } from "../src/utils/tabFormatting.ts";

test("a plain chord row above words in a guitar tab gets the same markup as an annotated row", () => {
  // Synthetic reproducer: mixed prose, tablature and untagged chord rows.
  const source = "[Verse]\r\n  Dm7     Bb/F\r\nA sample line\r\ne|----------|\r\n";
  const expected = "[Verse]\r\n  [ch]Dm7[/ch]     [ch]Bb/F[/ch]\r\nA sample line\r\ne|----------|\r\n";
  assert.equal(annotateChordLines(source), expected);
  assert.equal(annotateChordLines(expected), expected);
});

test("leave lyrics, single letters, tuning, instructions and existing markup alone", () => {
  const source = "A\nA word in D\nAm I\nE A D G B E\nCapo 2\n[ch]G[/ch]  C\nB|----3---|";
  assert.equal(annotateChordLines(source), source);
});

test("keep bar lines, tabs and fence boundaries outside the chord tags", () => {
  const source = "[tab]| F#m7\t|Csus4|[/tab]";
  const annotated = annotateChordLines(source);
  assert.equal(annotated, "[tab]| [ch]F#m7[/ch]\t|[ch]Csus4[/ch]|[/tab]");
  assert.equal(wrapTab(annotated, 80), "| [ch]F#m7[/ch]\t|[ch]Csus4[/ch]|");
});

test("a narrow screen never cuts a detected chord or treats neighbouring text as a chord", () => {
  const source = "[tab]C    G/B   D\nabcdefghijkl[/tab]";
  assert.equal(wrapTab(annotateChordLines(source), 6), "[ch]C[/ch]    [ch]G/B[/ch]\nabcdef\n\n     [ch]D[/ch]\nghijkl");
  assert.equal(wrapTab("[tab]Play [ch]G[/ch] twice[/tab]", 80), "Play [ch]G[/ch] twice");
});
