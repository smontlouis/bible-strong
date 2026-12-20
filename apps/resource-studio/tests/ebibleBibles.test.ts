import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BLIVRE_BIBLE,
  LUTH1912_BIBLE,
  NBVES_BIBLE,
  OPV_BIBLE,
  RVG_BIBLE,
  T4T_BIBLE,
  V1602P_BIBLE,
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
import { readUsfmBook, visibleText } from "../src/usfmBibleReader.js";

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

  it("registers the Bibles of waves 2 and 3 under their own names", () => {
    const bibles = Object.values(EBIBLE_USFM_BIBLES);
    assert.equal(bibles.length, 38);
    for (const [name, bible] of Object.entries(EBIBLE_USFM_BIBLES))
      assert.equal(name, bible.versionId.toLowerCase());
    assert.equal(
      new Set(bibles.map((bible) => bible.ebibleId)).size,
      bibles.length
    );
    assert.equal(
      new Set(bibles.map((bible) => bible.sourcePath)).size,
      bibles.length
    );
    assert.equal(EBIBLE_USFM_BIBLES.opv, OPV_BIBLE);
  });

  it("reads nested markers as the marker itself", () => {
    const usfm = [
      "\\id EZK",
      "\\c 1",
      "\\pm",
      "\\v 1 Visiones de \\nd \\+nd ʼElohim\\+nd*\\nd*.\\f + \\fr 1:1 \\ft Ver \\xt Gn 1:1\\xt* y \\+nd Yavé\\+nd*.\\f*",
      "\\qr \\v 2 \\add dijo:\\add* \\+wj Ven\\+wj*, \\vp 3\\vp* \\ord th\\ord*",
      ""
    ].join("\n");
    const { verses, report } = readUsfmBook(usfm, 26, {
      sourceVersion: "test"
    });
    assert.equal(visibleText(verses[0]!.text), "Visiones de ʼELOHIM.");
    assert.match(verses[0]!.text, /<note[^>]*>Ver Gn 1:1 y YAVÉ\.<\/note>/u);
    assert.equal(visibleText(verses[1]!.text), "dijo: Ven, th");
    assert.match(verses[1]!.text, /<red[^>]*>Ven<\/red>/u);
    assert.equal(report.lines, 1);
  });

  it("reads OpenVertaling's chapter summaries as headings", () => {
    const usfm = [
      "\\id GEN",
      "\\c 1",
      "\\cd God schept de hemel, vers 1-2.",
      "\\p",
      "\\v 1 In het begin.",
      ""
    ].join("\n");
    const { verses, report } = readEbibleUsfmBook(OPV_BIBLE, usfm, 1);
    assert.equal(
      verses[0]!.headings?.[0]?.text,
      "God schept de hemel, vers 1-2."
    );
    assert.equal(report.chapterDescriptions, 1);
  });

  it("repairs the Reina Valera Gómez's words of Jesus opened twice", () => {
    const usfm = [
      "\\id MRK",
      "\\c 1",
      "\\p",
      "\\v 1 Y le dijo: \\wj Levántate, \\wj ve.\\wj*",
      "\\v 2 \\wj Sígueme.",
      "\\c 2",
      "\\p",
      "\\v 1 Y se fue.",
      ""
    ].join("\n");
    const { verses, report } = readEbibleUsfmBook(RVG_BIBLE, usfm, 41);
    assert.match(verses[0]!.text, /<red[^>]*>Levántate, ve\.<\/red>/u);
    assert.match(verses[1]!.text, /<red[^>]*>Sígueme\.<\/red>/u);
    assert.equal(report.redRepairs, 2);
  });

  it("keeps the Valera 1602 Purificada's verse written as a number in the text in its row", () => {
    const usfm = [
      "\\id 1CH",
      "\\c 1",
      "\\m",
      "\\v 1 ADAM, Set, Enos, 2 Cainán, Mahalaleel,",
      "\\v 3 Henoc.",
      ""
    ].join("\n");
    const { verses } = readEbibleUsfmBook(V1602P_BIBLE, usfm, 13);
    assert.deepEqual(
      verses.map((verse) => [verse.ref, visibleText(verse.text)]),
      [
        ["1Chr.1.1", "ADAM, Set, Enos, 2 Cainán, Mahalaleel,"],
        ["1Chr.1.3", "Henoc."]
      ]
    );
  });

  it("ends a book with the headings after its last verse and leaves out empty notes", () => {
    const habakkuk = [
      "\\id HAB",
      "\\c 1",
      "\\q1",
      "\\v 1 Me dará la velocidad de un venado.",
      "\\b",
      "\\d (Al director del coro.)",
      ""
    ].join("\n");
    const nbv = readEbibleUsfmBook(NBVES_BIBLE, habakkuk, 35);
    assert.equal(
      visibleText(nbv.verses[0]!.text),
      "Me dará la velocidad de un venado. (Al director del coro.)"
    );
    assert.equal(nbv.report.trailingHeadings, 1);
    const isaiah = [
      "\\id ISA",
      "\\c 1",
      "\\p",
      "\\v 1 Woe to you.\\f + \\fr 1:1 \\f*",
      ""
    ].join("\n");
    const t4t = readEbibleUsfmBook(T4T_BIBLE, isaiah, 23);
    assert.equal(t4t.verses[0]!.text.includes("<note"), false);
    assert.equal(t4t.report.emptyNotes, 1);
  });
});
