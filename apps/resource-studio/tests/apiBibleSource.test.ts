import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  chapterRowOrgIds,
  chapterToUsfm,
  type ApiBibleChapter,
  type ApiBibleNode
} from "../src/apiBibleSource.js";
import { readUsfmBook } from "../src/usfmBibleReader.js";

const text = (value: string): ApiBibleNode => ({ type: "text", text: value });
const para = (style: string, ...items: ApiBibleNode[]): ApiBibleNode => ({
  type: "tag",
  name: "para",
  attrs: { style },
  items
});
const char = (style: string, ...items: ApiBibleNode[]): ApiBibleNode => ({
  type: "tag",
  name: "char",
  attrs: { style },
  items
});
const verse = (number: string): ApiBibleNode => ({
  type: "tag",
  name: "verse",
  attrs: { number, style: "v" },
  items: [text(number)]
});
const span = (verseId: string, org: string[], ...items: ApiBibleNode[]): ApiBibleNode => ({
  type: "tag",
  name: "verse-span",
  attrs: { verseId, verseOrgIds: org },
  items
});
const chapter = (id: string, ...content: ApiBibleNode[]): ApiBibleChapter => ({
  id,
  bookId: id.split(".")[0]!,
  number: id.split(".")[1]!,
  content
});

describe("API.Bible chapters", () => {
  it("are written back as USFM, notes and tables included", () => {
    const usfm = chapterToUsfm(
      chapter(
        "RUT.1",
        para("s1", text("A Heading"), { type: "tag", name: "optbreak" }),
        para(
          "p",
          verse("1"),
          text("The "),
          char("nd", text("Lord")),
          text(" spoke."),
          { type: "tag", name: "note", attrs: { style: "f" }, items: [char("ft", text("Or said."))] }
        ),
        {
          type: "tag",
          name: "table",
          items: [
            {
              type: "tag",
              name: "row",
              items: [
                { type: "tag", name: "cell", attrs: { style: "tc1" }, items: [verse("2"), text("Reuben")] },
                { type: "tag", name: "cell", attrs: { style: "tcr2" }, items: [text("46,500")] }
              ]
            }
          ]
        }
      )
    );
    assert.equal(
      usfm,
      "\\c 1\n\n\\s1 A Heading\n\\p \\v 1 The \\nd Lord\\nd* spoke.\\f + \\ft Or said.\\f*\n\\tr \\tc1 \\v 2 Reuben\\tcr2 46,500\n"
    );
  });

  it("keep a number given again as an appendix of the last verse", () => {
    const usfm = chapterToUsfm(
      chapter(
        "MRK.16",
        para("p", verse("9"), text("He appeared. ")),
        para("p", verse("20"), text("They went out.")),
        para("s1", text("An Old Ending")),
        para("p", verse("9"), text("They told Peter."))
      )
    );
    assert.equal(
      usfm,
      "\\c 16\n\n\\p \\v 9 He appeared. \n\\p \\v 20 They went out.\n\\p An Old Ending\n\\p They told Peter.\n"
    );
  });

  it("give the org verses of each row, by its first number", () => {
    const rows = chapterRowOrgIds(
      chapter(
        "ROM.16",
        para(
          "p",
          span("ROM.16.22", ["ROM.16.22"], verse("22"), text("I, Tertius.")),
          span("ROM.16.23-ROM.16.24", ["ROM.16.23", "ROM.16.24"], verse("23-24"), text("Gaius."))
        )
      )
    );
    assert.deepEqual(
      [...rows],
      [
        [22, ["ROM.16.22"]],
        [23, ["ROM.16.23", "ROM.16.24"]]
      ]
    );
  });
});

describe("USFM with grouped verses", () => {
  const read = (usfm: string, book = 38) =>
    readUsfmBook(`\\id X\n${usfm}`, book, { sourceVersion: "TEST", groupedVerses: true });

  it("keeps a row for several verses under its first number", () => {
    const { verses, report } = read("\\c 1\n\\p \\v 1 One.\n\\v 2-4 Two to four.\n\\v 5 Five.\n");
    assert.deepEqual(
      verses.map((row) => row.ref),
      ["Zech.1.1", "Zech.1.2", "Zech.1.5"]
    );
    assert.deepEqual(report.groupedRows, ["Zech.1.2-4"]);
  });

  it("joins the two halves of a verse split between rows", () => {
    const { verses } = read("\\c 1\n\\p \\v 1 One.\n\\v 2-3a Two.\n\\v 3b-4 Four.\n\\v 5 Five.\n");
    assert.deepEqual(
      verses.map((row) => row.ref),
      ["Zech.1.1", "Zech.1.2", "Zech.1.3", "Zech.1.5"]
    );
  });

  it("puts a moved row back in numeric order", () => {
    const { verses } = read(
      "\\c 1\n\\p \\v 6 Six.\n\\p \\v 10b Ten b.\n\\p \\v 7 Seven.\n\\v 8 Eight.\n\\v 9 Nine.\n\\v 10a Ten a.\n\\p \\v 11 Eleven.\n"
    );
    assert.deepEqual(
      verses.map((row) => row.ref),
      ["Zech.1.6", "Zech.1.7", "Zech.1.8", "Zech.1.9", "Zech.1.10", "Zech.1.11"]
    );
  });

  it("refuses a number that goes back without grouped verses", () => {
    assert.throws(() =>
      readUsfmBook("\\id X\n\\c 1\n\\p \\v 1 One.\n\\v 2-3 Two.\n", 38, { sourceVersion: "TEST" })
    );
  });
});
