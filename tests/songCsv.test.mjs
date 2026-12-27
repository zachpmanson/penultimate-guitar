// node --experimental-strip-types --test tests/songCsv.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { parseSongCsv } from "../src/utils/songCsv.ts";

test("spreadsheet export, optional artist and duplicate queries", () => {
  assert.deepEqual(parseSongCsv('\uFEFFTitle,Artist\r\n"First, Part 2","The ""Band"""\r\n\r\nSecond,\r\n second '), [
    { title: "First, Part 2", artist: 'The "Band"' },
    { title: "Second", artist: "" },
  ]);
});

test("artist-first header, multiline fields and title-only lists", () => {
  assert.deepEqual(parseSongCsv('artist,title\nA,"One\nTwo"'), [{ title: "One\nTwo", artist: "A" }]);
  assert.deepEqual(parseSongCsv("First\nSecond"), [
    { title: "First", artist: "" },
    { title: "Second", artist: "" },
  ]);
});

test("reject malformed or oversized lists before any search", () => {
  for (const csv of [
    '"unfinished',
    '"closed"oops,A',
    "A,B,C",
    ",Artist",
    "artist,title\nOnlyArtist",
    "title,artist\n",
  ]) {
    assert.throws(() => parseSongCsv(csv));
  }
  assert.throws(() => parseSongCsv(Array.from({ length: 501 }, (_, i) => `Title ${i}`).join("\n")), /500/);
});
