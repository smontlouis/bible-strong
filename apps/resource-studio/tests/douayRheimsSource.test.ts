import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DRA_BIBLE, readDraBook } from "../src/douayRheimsSource.js";
import {
  ebibleArchiveUrl,
  readEbibleUsfmBible,
  sha256Hex
} from "../src/ebibleUsfmSource.js";
import { visibleText } from "../src/usfmBibleReader.js";

// Made-up text in the shape of the engDRA files: a chapter label, a Psalm title in verse 1,
// poetry lines and words carrying Strong tags.
const book = [
  "\\id PSA",
  "\\h Psalms",
  "\\mt1 The Psalms",
  "\\cl Psalm",
  "\\c 1",
  "\\q1",
  '\\v 1 \\w A psalm|strong="H4210"\\w* for David.',
  "\\q1",
  '\\v 2 The \\w Lord|strong="H3068"\\w* ruleth me.',
  ""
].join("\n");

describe("Douay-Rheims USFM", () => {
  it("reads eBible's engDRA archive", () => {
    assert.equal(
      ebibleArchiveUrl(DRA_BIBLE),
      "https://ebible.org/Scriptures/engDRA_usfm.zip"
    );
    assert.equal(DRA_BIBLE.books.length, 73);
  });

  it("keeps the words and leaves out their Strong tags", () => {
    const { verses } = readDraBook(book, 19);
    assert.deepEqual(
      verses.map((verse) => [verse.ref, visibleText(verse.text)]),
      [
        ["Ps.1.1", "A psalm for David."],
        ["Ps.1.2", "The Lord ruleth me."]
      ]
    );
    assert.doesNotMatch(verses[1]!.text, /strong|H3068/u);
  });

  it("refuses a file whose hash is not the recorded one", () => {
    const books = Object.fromEntries(
      DRA_BIBLE.books.map((code) => [code, sha256Hex(`other ${code}`)])
    );
    assert.throws(
      () =>
        readEbibleUsfmBible({
          bible: DRA_BIBLE,
          source: {
            schemaVersion: 1,
            archive: ebibleArchiveUrl(DRA_BIBLE),
            archiveSha256: "",
            edition: "",
            fetchedOn: "2026-12-17",
            books
          },
          readBook: () => book
        }),
      /ebible-book-mismatch:engDRA:GEN/u
    );
  });
});
