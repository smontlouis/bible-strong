import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BLIVRE_BIBLE,
  LUTH1912_BIBLE,
  PROTESTANT_USFM_BOOKS,
  RIV1927_BIBLE,
  RV1909_BIBLE,
  SV1917_BIBLE
} from "../src/ebibleBibles.js";
import { EBIBLE_USFM_BIBLES } from "../src/ebibleUsfmSourceCli.js";
import {
  ebibleArchiveUrl,
  readEbibleUsfmBook
} from "../src/ebibleUsfmSource.js";
import { visibleText } from "../src/usfmBibleReader.js";

// Made-up text in the shape of eBible's renumbered files: the source's own verse number written
// into the text where it differs from the KJV's, and Strong tags on the words.
const malachi = [
  "\\id MAL",
  "\\c 1",
  "\\p",
  '\\v 1 [3:19] \\w Denn|strong="H3588"\\w* siehe, es kommt ein Tag. [3:20]',
  "\\v 2 Euch aber soll aufgehen die Sonne.",
  ""
].join("\n");

const psalm = [
  "\\id PSA",
  "\\c 1",
  "\\p",
  "\\v 1 Een psalm van David. (51:2) Toen de profeet Nathan tot hem was gekomen. (51:3) Wees mij genadig, o God!",
  "\\v 2 (51:4) Was mij wel van mijn ongerechtigheid.",
  ""
].join("\n");

const revelation = [
  "\\id REV",
  "\\c 1",
  "\\p",
  "\\v 1 (G12-18) E si fermò sulla riva del mare. (G13-1) E vidi salir dal mare una bestia.",
  ""
].join("\n");

const jonah = [
  "\\id JON",
  "\\c 1",
  "\\p",
  "\\v 1 Y tomaron á Jonás, y echáronlo á la mar.",
  "\\v 2 Y temieron aquellos hombres á Jehová.",
  "\\v 3 ",
  "\\c 2",
  "\\p",
  "\\v 1 Mas Jehová había prevenido un gran pez.",
  ""
].join("\n");

const mark = [
  "\\id MRK",
  "\\c 1",
  "\\p",
  "\\v 18 E quando ele entrava no barco.",
  "\\v 20 E foi embora.",
  ""
].join("\n");

describe("eBible Bibles of other languages", () => {
  it("are read from eBible's archives under their own names", () => {
    assert.equal(PROTESTANT_USFM_BOOKS.length, 66);
    assert.equal(EBIBLE_USFM_BIBLES.luth1912, LUTH1912_BIBLE);
    assert.equal(EBIBLE_USFM_BIBLES.riv1927, RIV1927_BIBLE);
    assert.equal(EBIBLE_USFM_BIBLES.sv1917, SV1917_BIBLE);
    assert.equal(EBIBLE_USFM_BIBLES.blivre, BLIVRE_BIBLE);
    assert.equal(
      ebibleArchiveUrl(LUTH1912_BIBLE),
      "https://ebible.org/Scriptures/deu1912_usfm.zip"
    );
  });

  it("leaves out Luther's own verse numbers", () => {
    const { verses, report } = readEbibleUsfmBook(LUTH1912_BIBLE, malachi, 39);
    assert.deepEqual(
      verses.map((verse) => [verse.ref, visibleText(verse.text)]),
      [
        ["Mal.1.1", "Denn siehe, es kommt ein Tag."],
        ["Mal.1.2", "Euch aber soll aufgehen die Sonne."]
      ]
    );
    assert.equal(report.originalVerseNumbers, 2);
  });

  it("leaves out the Statenvertaling's and the Riveduta's own verse numbers", () => {
    const dutch = readEbibleUsfmBook(SV1917_BIBLE, psalm, 19);
    assert.deepEqual(
      dutch.verses.map((verse) => visibleText(verse.text)),
      [
        "Een psalm van David. Toen de profeet Nathan tot hem was gekomen. Wees mij genadig, o God!",
        "Was mij wel van mijn ongerechtigheid."
      ]
    );
    assert.equal(dutch.report.originalVerseNumbers, 3);
    const italian = readEbibleUsfmBook(RIV1927_BIBLE, revelation, 66);
    assert.equal(
      visibleText(italian.verses[0]!.text),
      "E si fermò sulla riva del mare. E vidi salir dal mare una bestia."
    );
  });

  it("reads the Bíblia Livre without the Mark 5:19 its file lacks", () => {
    const { verses } = readEbibleUsfmBook(BLIVRE_BIBLE, mark, 41);
    assert.deepEqual(
      verses.map((verse) => verse.ref),
      ["Mark.1.18", "Mark.1.20"]
    );
  });

  it("leaves out the slots the Reina-Valera 1909 leaves empty at a chapter's end", () => {
    const { verses, report } = readEbibleUsfmBook(RV1909_BIBLE, jonah, 32);
    assert.deepEqual(
      verses.map((verse) => verse.ref),
      ["Jonah.1.1", "Jonah.1.2", "Jonah.2.1"]
    );
    assert.equal(report.droppedEmptyVerses, 1);
    assert.deepEqual(report.emptyVerses, []);
    assert.equal(EBIBLE_USFM_BIBLES.rv1909, RV1909_BIBLE);
  });
});
