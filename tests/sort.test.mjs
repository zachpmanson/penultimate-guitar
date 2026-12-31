import assert from "node:assert/strict";
import test from "node:test";
import { pickerFolders } from "../src/utils/sort.ts";

test("the picker pins Favourites once and sorts existing and new folders together", () => {
  assert.deepEqual(pickerFolders([]), ["Favourites"]);
  assert.deepEqual(pickerFolders(["Set 10", "Favourites", "acoustic", "Set 2", "Blues", "acoustic"]), [
    "Favourites",
    "acoustic",
    "Blues",
    "Set 2",
    "Set 10",
  ]);
});
