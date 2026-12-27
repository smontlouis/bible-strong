import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CATHOLIC_USFM_BOOKS } from "../src/ebibleUsfmSource.js";
import { readNclBook } from "../src/neoCramponLibreSource.js";
import { visibleText } from "../src/usfmBibleReader.js";

// Made-up text in the shape of the francl files: an introduction, a note on the book's title,
// a chapter label, an empty Psalm title, an acrostic letter in the middle of a verse, a word
// whose Strong tag holds an addition, an alternate Vulgate number, a reference to a quoted
// passage and a heading the file marks as a paragraph.
const book = [
  "\\id PSA",
  "\\h Psaumes",
  "\\mt1 LES PSAUMES\\f + \\fr 1:0 \\ft Une note sur le livre.\\f*",
  "\\ip Une introduction, pas du texte.",
  "\\c 1",
  "\\cl Psaume 1",
  "\\s1 \\sc Ps. i :\\sc* Les deux voies.",
  "\\q1",
  "\\d",
  '\\v 1 \\w Psaume|strong="H1"\\w* de David.',
  "\\q1",
  "\\qa ALEPH.",
  '\\q1 \\w Heureux|strong="H2"\\w* \\w \\+add celui\\+add*\\w* qui marche.\\va (Vulg. 2)\\va*',
  "\\v 2 Il voit \\rq Est 15,4\\rq*la lumière.\\xt Nom 19,2\\xt*",
  "\\c 2",
  "\\cp  2",
  "\\p L’ÉPOUX.",
  "\\p",
  "\\v 1 Le chant commence.",
  ""
].join("\n");

describe("néo-Crampon Libre USFM", () => {
  it("names the 73 books in Bible Strong order", () => {
    assert.equal(CATHOLIC_USFM_BOOKS.length, 73);
    assert.equal(CATHOLIC_USFM_BOOKS[66], "TOB");
    assert.equal(CATHOLIC_USFM_BOOKS[72], "2MA");
  });

  it("reads the file's extra markers and leaves out what has no place", () => {
    const { verses, report } = readNclBook(book, 19);
    assert.deepEqual(
      verses.map((verse) => [verse.ref, visibleText(verse.text)]),
      [
        ["Ps.1.1", "Psaume de David. Heureux celui qui marche."],
        ["Ps.1.2", "Il voit la lumière."],
        ["Ps.2.1", "Le chant commence."]
      ]
    );
    assert.match(
      verses[0]!.text,
      /<note[^>]*>Une note sur le livre\.<\/note>/u
    );
    assert.deepEqual(
      verses.map((verse) =>
        (verse.headings ?? []).map((heading) => heading.text)
      ),
      [["Ps. i : Les deux voies."], [], ["L’ÉPOUX."]]
    );
    assert.equal(report.acrosticLetters, 1);
    assert.equal(report.emptyHeadings, 1);
    assert.equal(report.leadingHeadings, 1);
    assert.equal(report.bookTitleNotes, 1);
  });

  it("numbers the deuterocanonical books with OSIS names", () => {
    const { verses } = readNclBook(
      "\\id TOB\n\\c 1\n\\p\n\\v 1 Livre des paroles.\n",
      67
    );
    assert.equal(verses[0]!.ref, "Tob.1.1");
    assert.equal(verses[0]!.book, 67);
  });

  it("reads the editor's lines between verses as headings, or leaves them out", () => {
    const { verses, report } = readNclBook(
      [
        "\\id EST",
        "\\c 1",
        "\\p",
        "\\v 1 Le roi régnait. Ici finit le texte hébreu",
        "\\p *** Voir le texte de l’édit, fragment IV, \\rq Est 13, 1-7\\rq* ***",
        "\\p",
        "\\v 2 Il donna un festin.",
        "\\p 2. Chap. 1, 3-9. \\add Le festin du roi.\\add*",
        "\\p",
        "\\v 3 Le troisième jour.",
        "\\p L’édit fut aussi publié dans Suse.",
        "\\p",
        "\\v 4 Le quatrième jour.",
        ""
      ].join("\n"),
      17
    );
    assert.deepEqual(
      verses.map((verse) => [
        verse.ref,
        visibleText(verse.text),
        (verse.headings ?? []).map((heading) => heading.text)
      ]),
      [
        ["Esth.1.1", "Le roi régnait.", []],
        ["Esth.1.2", "Il donna un festin.", ["Ici finit le texte hébreu"]],
        [
          "Esth.1.3",
          "Le troisième jour. L’édit fut aussi publié dans Suse.",
          ["2. Chap. 1, 3-9. Le festin du roi."]
        ],
        ["Esth.1.4", "Le quatrième jour.", []]
      ]
    );
    assert.equal(report.editorialHeadings, 2);
    assert.equal(report.editorialDropped, 1);
  });

  it("leaves out a prologue before the first chapter", () => {
    const { verses, report } = readNclBook(
      "\\id SIR\n\\mt1 SIRACIDE\n\\s1 Prologue\n\\p Avant le chapitre.\n\\c 1\n\\p\n\\v 1 Toute sagesse.\n",
      70
    );
    assert.equal(visibleText(verses[0]!.text), "Toute sagesse.");
    assert.equal(verses[0]!.headings, undefined);
    assert.equal(report.prologueParts, 2);
  });
});
