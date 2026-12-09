import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildWebCanonicalBible,
  normalizeVerseMarkup,
  readWebBook,
  stripUsfmWords,
  visibleText
} from "../src/worldEnglishBibleSource.js";

const psalms = [
  "\\id PSA 19-PSA-web.sfm World English Bible (WEB)",
  "\\h Psalms",
  "\\mt1 The Psalms",
  "\\ms1 BOOK 1",
  "\\c 1",
  "\\q1",
  "\\v 1 \\w Blessed|strong=\"H835\"\\w* is the man who doesn’t walk,",
  "\\q2 nor stand on the path of sinners;",
  "\\q1",
  "\\v 2 but his delight is in the LORD’s law.",
  "\\b",
  "\\c 2",
  "\\d A Psalm by David.\\f + \\fr 2:0 \\ft A title note.\\f*",
  "\\q1",
  "\\v 1 Why do the nations rage? \\qs Selah.\\qs*",
  ""
].join("\n");

const gospel = [
  "\\id JHN",
  "\\c 1",
  "\\p",
  "\\v 1 Now there was a man.",
  "\\v 2 Jesus answered, \\wj “Most certainly\\wj*\\f + \\fr 3:2 \\ft literally, amen.\\f*\\wj , I tell you,",
  "\\p before Abraham I AM.”\\wj*\\x + \\xo 3:2 \\xt Exodus 3:14\\x*",
  "\\v 3 \\wj Go.\\wj*",
  "\\v 4 \\f + \\fr 3:4 \\ft TR adds a verse here.\\f*",
  ""
].join("\n");

describe("WEB USFM", () => {
  it("drops the Strong numbers of the words", () => {
    assert.equal(
      stripUsfmWords('\\w In|strong="H1"\\w* \\+w the|strong="H2"\\+w* end'),
      "In the end"
    );
  });

  it("reads poetry lines, line groups and the headings of the Psalms", () => {
    const { verses, report } = readWebBook(psalms, 19);
    assert.deepEqual(
      verses.map((verse) => verse.ref),
      ["Ps.1.1", "Ps.1.2", "Ps.2.1"]
    );
    assert.equal(
      verses[0]!.text,
      '<lg sid="lg1"/><l level="1" sid="l2"/>Blessed is the man who doesn’t walk, <l eid="l2" level="1"/><l level="2" sid="l3"/>nor stand on the path of sinners;<l eid="l3" level="2"/>'
    );
    // A line opened before a verse number belongs to that verse.
    assert.equal(
      verses[1]!.text,
      '<l level="1" sid="l4"/>but his delight is in the LORD’s law.<l eid="l4" level="1"/><lg eid="lg1"/>'
    );
    assert.equal(verses[0]!.headings?.[0]?.type, "majorSection");
    assert.equal(verses[0]!.headings?.[0]?.text, "BOOK 1");
    // A title's own note has no verse to go to.
    assert.equal(
      verses[2]!.headings?.[0]?.markup,
      '<title canonical="true" type="psalm">A Psalm by David.</title>'
    );
    assert.equal(visibleText(verses[2]!.text), "Why do the nations rage? Selah.");
    assert.equal(report.psalmTitles, 1);
    assert.equal(report.notes, 0);
  });

  it("keeps the words of Jesus over a verse break, footnotes and empty verses", () => {
    const { verses, report } = readWebBook(gospel, 43);
    assert.equal(verses[0]!.text, "<p>Now there was a man.");
    assert.equal(
      verses[1]!.text,
      'Jesus answered, <red marker="" who="Jesus">“Most certainly</red><note placement="foot" type="translation">literally, amen.</note><red marker="" who="Jesus">, I tell you, </red></p><p><red marker="" who="Jesus">before Abraham I AM.”</red>'
    );
    assert.equal(verses[2]!.text, '<red marker="" who="Jesus">Go.</red>');
    assert.equal(
      verses[3]!.text,
      '<note placement="foot" type="translation">TR adds a verse here.</note></p>'
    );
    assert.deepEqual(report.emptyVerses, ["John.1.4"]);
    assert.equal(report.redLetterSpans, 3);
  });

  it("builds a canonical Bible that carries open paragraphs into the next verse", () => {
    const { verses } = readWebBook(gospel, 43);
    const publication = buildWebCanonicalBible(verses, "0".repeat(64));
    const chapter = publication.verses["43"]!["1"]!;
    assert.equal(chapter["2"]!.startTags[0]?.tag, "p");
    assert.equal(chapter["4"]!.text, "");
    assert.equal(chapter["4"]!.notes.length, 1);
    assert.equal(publication.verseCount, 4);
    assert.match(publication.textRevision, /^web-[0-9a-f]{20}$/u);
  });

  it("opens no block that closes before any text", () => {
    const { verses } = readWebBook(
      "\\c 1\n\\p\n\\q1\n\\v 1 A line.\n\\q1\n\\q2 Another.\n\\p\n\\b\n\\v 2 Prose.\n",
      19
    );
    assert.equal(
      verses[0]!.text,
      '<lg sid="lg1"/><l level="1" sid="l2"/>A line. <l eid="l2" level="1"/><l level="2" sid="l4"/>Another.<l eid="l4" level="2"/><lg eid="lg1"/>'
    );
    assert.equal(verses[1]!.text, "Prose.");
  });

  it("fails on a marker it does not know", () => {
    assert.throws(
      () => readWebBook("\\c 1\n\\p\n\\v 1 Text \\zz odd\n", 1),
      /usfm-marker-unsupported:zz/u
    );
  });

  it("collapses the line breaks of the file into single spaces", () => {
    assert.equal(
      normalizeVerseMarkup("  a  \n b <note>x  y</note>  "),
      "a b<note>x  y</note>"
    );
  });
});
