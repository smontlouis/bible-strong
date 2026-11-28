import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildKjfCanonicalBible,
  editKjfCell,
  kjfPageName,
  parseKjfPage,
  parseKjfPageName,
  readKjfCell,
  sha256Hex,
  type KjfSiteSource
} from "../src/kingJamesFrancaiseSource.js";
import { hashVerseText } from "../src/wordsOfJesus.js";

const row = (french: string, english: string) =>
  `<tr>\n<td class="text_fr">\n${french}\n</td>\n<td class="text_en">\n${english}\n</td>\n</tr>\n`;
const page = (...rows: string[]) =>
  `<html><body><table oncopy="onCopyWarn();" >\n` +
  row("<h4>King James Française</h4>", "<h4>King James Bible</h4>") +
  rows.join("") +
  "</table></body></html>";
const verse = (number: number, french: string, english = "Text.") =>
  row(
    `<b>${number}</b>&nbsp;${french}<br/><br/>`,
    `<b>${number}</b>&nbsp;${english}\n<br/><br/>`
  );

describe("KJF site cells", () => {
  it("reads italics as spans over the collapsed text", () => {
    assert.deepEqual(readKjfCell("  Un <i>mot</i>&nbsp; ajouté<br/>ici  "), {
      text: "Un mot ajouté ici",
      italics: [[3, 6]],
      droppedItalics: 0
    });
  });

  it("reads an italic that opens on a space from its first word", () => {
    assert.deepEqual(readKjfCell("Un<i> mot </i>ici").italics, [[3, 6]]);
  });

  it("reads an unclosed or reopened italic as roman", () => {
    assert.deepEqual(readKjfCell("Un <i>mot sans fin"), {
      text: "Un mot sans fin",
      italics: [],
      droppedItalics: 1
    });
    assert.deepEqual(readKjfCell("Un <i>long <i>mot</i> ici"), {
      text: "Un long mot ici",
      italics: [[8, 11]],
      droppedItalics: 1
    });
  });

  it("drops the emphasis that wraps a title and refuses other tags", () => {
    assert.equal(readKjfCell("<em>Un titre</em>").text, "Un titre");
    assert.throws(
      () => readKjfCell("Un <span>mot</span>"),
      /kjf-tag-unsupported/u
    );
    assert.throws(() => readKjfCell("Un &bogus; mot"), /kjf-entity-unknown/u);
  });

  it("moves the italics after an edit and refuses one across them", () => {
    const cell = readKjfCell("Ab <i>cd</i> ef");
    assert.deepEqual(editKjfCell(cell, 0, 2, "Xyz"), {
      text: "Xyz cd ef",
      italics: [[4, 6]],
      droppedItalics: 0
    });
    assert.throws(
      () => editKjfCell(cell, 2, 2, ""),
      /kjf-edit-crosses-italic/u
    );
  });
});

describe("KJF site pages", () => {
  it("names pages in canonical order", () => {
    assert.equal(kjfPageName(19, 119), "PS_119");
    assert.deepEqual(parseKjfPageName("JOHN3_001"), { book: 64, chapter: 1 });
    assert.throws(() => parseKjfPageName("NOPE_001"), /kjf-page-invalid/u);
  });

  it("reads a title before the verses and a subscription after them", () => {
    const parsed = parseKjfPage(
      page(
        row("<em>Un titre.</em><br/><br/>", "<em>A title.</em>"),
        verse(1, "Premier."),
        verse(2, "Second.", 'The L<font size="-1">ORD</font>.'),
        row("<em>¶ Écrite de loin.</em>", "<em>Written.</em>")
      ),
      "PS_001"
    );
    assert.equal(parsed.title, "Un titre.");
    assert.equal(parsed.colophon?.text, "¶ Écrite de loin.");
    assert.deepEqual(
      parsed.verses.map(({ number, cell, english }) => [
        number,
        cell.text,
        english
      ]),
      [
        [1, "Premier.", "Text."],
        [2, "Second.", "The LORD."]
      ]
    );
  });

  it("refuses rows whose numbers differ or skip", () => {
    assert.throws(
      () =>
        parseKjfPage(
          page(row("<b>1</b>&nbsp;Un.", "<b>2</b>&nbsp;One.")),
          "GEN_001"
        ),
      /kjf-page-numbers-differ/u
    );
    assert.throws(
      () => parseKjfPage(page(verse(1, "Un."), verse(3, "Trois.")), "GEN_001"),
      /kjf-page-verse-order/u
    );
  });
});

describe("KJF canonical Bible", () => {
  const pages: Record<string, string> = {
    PS_119: page(
      row("<em>Un titre.</em>", "<em>A title.</em>"),
      verse(1, "א (ALEPH). ¶ Bénis <i>sont</i> ceux-ci."),
      verse(2, "Ils gardent¸ et cherchent.")
    ),
    ROM_016: page(
      verse(1, "¶Je vous recommande."),
      row("<em>¶ Écrite de loin.</em>", "<em>Written.</em>")
    )
  };
  const source = (
    corrections: KjfSiteSource["corrections"] = []
  ): KjfSiteSource => ({
    schemaVersion: 1,
    site: "https://www.kingjamesfrancaise.net/kjftext/",
    edition: "test",
    fetchedOn: "2026-11-28",
    pages: Object.fromEntries(
      Object.entries(pages).map(([name, html]) => [name, sha256Hex(html)])
    ),
    corrections
  });
  const cedilla = {
    ref: "19-119-2",
    offset: 11,
    from: "¸",
    to: ",",
    expect: hashVerseText("Ils gardent¸ et cherchent."),
    evidence: "test"
  };
  const readPage = (name: string) => pages[name]!;

  it("builds headings, paragraphs, italics and subscriptions", () => {
    const { publication, report } = buildKjfCanonicalBible({
      source: source([cedilla]),
      readPage
    });
    const first = publication.verses["19"]!["119"]!["1"]!;
    assert.equal(first.text, "Bénis sont ceux-ci.");
    assert.deepEqual(
      first.headings.map(({ type, text, order }) => [type, text, order]),
      [
        ["psalm", "Un titre.", 0],
        ["acrostic", "א (ALEPH).", 1]
      ]
    );
    assert.deepEqual(
      first.layout.map(({ offset, type, tag }) => [offset, type, tag]),
      [
        [0, "open", "p"],
        [0, "close", "p"],
        [6, "open", "i"],
        [10, "close", "i"]
      ]
    );
    assert.equal(
      publication.verses["19"]!["119"]!["2"]!.text,
      "Ils gardent, et cherchent."
    );
    assert.equal(
      publication.verses["45"]!["16"]!["1"]!.text,
      "Je vous recommande. Écrite de loin."
    );
    assert.deepEqual(report.colophons, ["45-16-1"]);
    assert.equal(report.corrections, 1);
    assert.equal(publication.headingCount, 2);
    assert.equal(publication.verseCount, 3);
  });

  it("refuses a misprint left, a drifted or unused correction, a changed page and a wrong count", () => {
    assert.throws(
      () => buildKjfCanonicalBible({ source: source(), readPage }),
      /kjf-misprint-left:19-119-2/u
    );
    assert.throws(
      () =>
        buildKjfCanonicalBible({
          source: source([{ ...cedilla, expect: "0000000000000000" }]),
          readPage
        }),
      /kjf-correction-drift/u
    );
    assert.throws(
      () =>
        buildKjfCanonicalBible({
          source: source([cedilla, { ...cedilla, ref: "45-16-9" }]),
          readPage
        }),
      /kjf-correction-unused:45-16-9/u
    );
    assert.throws(
      () =>
        buildKjfCanonicalBible({
          source: source([cedilla]),
          readPage: (name) => `${pages[name]} `
        }),
      /kjf-page-mismatch/u
    );
    assert.throws(
      () =>
        buildKjfCanonicalBible({
          source: source([cedilla]),
          readPage,
          expected: { verses: 3, psalmTitles: 1, acrostics: 1, colophons: 2 }
        }),
      /kjf-count-mismatch:colophons:1/u
    );
  });
});
