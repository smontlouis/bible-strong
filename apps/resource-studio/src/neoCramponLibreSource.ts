import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  addUsfmReport,
  buildUsfmCanonicalBible,
  emptyUsfmReport,
  readUsfmBook,
  type UsfmBookReport
} from "./usfmBibleReader.js";
import { sha256Hex } from "./worldEnglishBibleSource.js";

export { sha256Hex };
import type { CanonicalBiblePublication } from "./strongBibleMobilePublication.js";
import type { StrongBibleJsonlVerse } from "./strongBibleSqlite.js";

/**
 * The Sainte Bible néo-Crampon Libre (2022, Fraternité de Tibériade, CC BY-SA 4.0), a
 * modernisation of the Crampon Bible, read from eBible.org's USFM files (`francl`, 73 books)
 * into the per-verse markup the Bibles compile from: paragraphs, poetry lines, section headings,
 * Crampon's chapter summaries, parallel passages and its footnotes.
 *
 * What is left out, as the licence asks us to say: the book introductions (`\ip`), Sirach's
 * prologue (the numbering has no place for it), the acrostic letters of the Psalms, Proverbs and
 * Lamentations (`\qa`, printed in the middle of verses), the alternate Vulgate verse numbers
 * (`\va`), the cross-references, and the Strong numbers of the file, an automatic alignment too
 * loose to be shown (« La » tagged H3068).
 *
 * The text is kept as the file gives it, Mark 8:39 included, which repeats Mark 9:1 as the
 * Vulgate does. Its numbering is bs-ncl (packages/resource-domain).
 *
 * The repository is public: the reviewed record holds file hashes, never Bible text.
 */
export const NCL_SOURCE_PATH = "config/neo-crampon-libre-source.json";
export const NCL_ARCHIVE_URL = "https://ebible.org/Scriptures/francl_usfm.zip";
export const NCL_SOURCE_VERSION = "francl";

/** USFM book codes by Bible Strong number: 1-66, then Tobit (67) to 2 Maccabees (73). */
export const NCL_USFM_BOOKS = [
  "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA",
  "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO",
  "ECC", "SNG", "ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO",
  "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL", "MAT",
  "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH", "PHP",
  "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE",
  "2PE", "1JN", "2JN", "3JN", "JUD", "REV",
  "TOB", "JDT", "WIS", "SIR", "BAR", "1MA", "2MA"
] as const; // prettier-ignore

export interface NclSource {
  schemaVersion: 1;
  archive: typeof NCL_ARCHIVE_URL;
  /** SHA-256 of the zip as downloaded. */
  archiveSha256: string;
  /** What the archive's copr.htm says of its edition. */
  edition: string;
  fetchedOn: string;
  /** SHA-256 of each book's USFM file, by USFM code, in Bible Strong order. */
  books: Record<string, string>;
}

export async function readNclSource(root: string): Promise<NclSource> {
  return JSON.parse(
    await readFile(path.join(root, NCL_SOURCE_PATH), "utf8")
  ) as NclSource;
}

/** The file of a book in the archive: `02-GENfrancl.usfm`. */
export const nclBookFile = (files: readonly string[], code: string) => {
  const matches = files.filter((file) =>
    new RegExp(`^\\d+-${code}francl\\.usfm$`, "u").test(file)
  );
  if (matches.length !== 1) throw new Error(`ncl-book-file:${code}`);
  return matches[0]!;
};

/** One book of francl, read strictly, with the leniencies its file needs. */
export const readNclBook = (usfm: string, book: number) =>
  readUsfmBook(usfm, book, {
    sourceVersion: NCL_SOURCE_VERSION,
    leadingTextAsHeading: true,
    emptyHeadings: true
  });

export interface NclExpectedCounts {
  verses: number;
  notes: number;
  titleNotes: number;
  bookTitleNotes: number;
  acrosticLetters: number;
  leadingHeadings: number;
}

/**
 * What francl of 7 Dec 2026 holds: the 35,530 verses eBible counts and its 2,516 footnotes,
 * 2,491 on verses, 3 on a book's title (put at its first verse) and 22 on headings, left out as
 * for every Bible (headings carry no notes); 253 acrostic letters; 14 chapters whose first lines
 * are headings the file marks as text (the speakers of the Song of Songs, summaries).
 */
export const NCL_EXPECTED_COUNTS: NclExpectedCounts = {
  verses: 35530,
  notes: 2491,
  titleNotes: 22,
  bookTitleNotes: 3,
  acrosticLetters: 253,
  leadingHeadings: 14
};

/**
 * Every book, in Bible Strong order, from the files the record names. Fails on a file whose
 * hash is not the recorded one and on any count that is not the expected one.
 */
export function readNclBible(options: {
  source: NclSource;
  readBook: (code: string) => string;
  expected?: NclExpectedCounts;
}): { verses: StrongBibleJsonlVerse[]; report: UsfmBookReport } {
  const codes = Object.keys(options.source.books);
  if (codes.join(",") !== NCL_USFM_BOOKS.join(","))
    throw new Error("ncl-record-books");
  const report = emptyUsfmReport();
  const verses: StrongBibleJsonlVerse[] = [];
  for (const [index, code] of NCL_USFM_BOOKS.entries()) {
    const usfm = options.readBook(code);
    if (sha256Hex(usfm) !== options.source.books[code])
      throw new Error(`ncl-book-mismatch:${code}`);
    const book = readNclBook(usfm, index + 1);
    verses.push(...book.verses);
    addUsfmReport(report, book.report);
  }
  if (options.expected) {
    const {
      verses: count,
      notes,
      titleNotes,
      bookTitleNotes,
      acrosticLetters,
      leadingHeadings
    } = options.expected;
    if (
      report.verses !== count ||
      report.notes !== notes ||
      report.titleNotes !== titleNotes ||
      report.bookTitleNotes !== bookTitleNotes ||
      report.acrosticLetters !== acrosticLetters ||
      report.leadingHeadings !== leadingHeadings
    )
      throw new Error(`ncl-count-mismatch:${JSON.stringify(report)}`);
  }
  return { verses, report };
}

/** The canonical NCL of these verses (`buildUsfmCanonicalBible`). */
export const buildNclCanonicalBible = (
  verses: readonly StrongBibleJsonlVerse[],
  sourceSha256: string
): CanonicalBiblePublication =>
  buildUsfmCanonicalBible({
    versionId: "NCL",
    sourceVersion: NCL_SOURCE_VERSION,
    verses,
    sourceSha256
  });
