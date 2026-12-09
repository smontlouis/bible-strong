import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  addUsfmReport,
  buildUsfmCanonicalBible,
  emptyUsfmReport,
  readUsfmBook,
  type UsfmBookReport
} from "./usfmBibleReader.js";
import type { CanonicalBiblePublication } from "./strongBibleMobilePublication.js";
import type { StrongBibleJsonlVerse } from "./strongBibleSqlite.js";

/**
 * The World English Bible read from eBible.org's USFM files (`engwebp`, the
 * 66-book edition) into the per-verse markup the Strong Bibles compile from,
 * without Strong words: paragraphs and poetry lines as the BSB carries them
 * (`<p>` and `<l>`/`<lg>` milestones that may run over several verses), the
 * words of Jesus as `<red>`, footnotes as `<note>`, Psalm titles, Psalm 119
 * acrostics, the five books of the Psalms and the speakers of the Song of
 * Songs as headings. Cross-references are left out.
 *
 * The text is kept as the files give it: the name "World English Bible" is
 * eBible.org's, for unchanged copies only. Romans therefore keeps the
 * doxology at 14:24-26, and the verses the edition numbers without text
 * (Luke 17:36, Acts 8:37, 15:34, 24:7, Romans 16:25) stay empty with the
 * footnote that says why.
 *
 * The repository is public: the reviewed record holds file hashes, never
 * Bible text.
 */
export const WEB_SOURCE_PATH = "config/world-english-bible-source.json";
export const WEB_ARCHIVE_URL = "https://ebible.org/Scriptures/engwebp_usfm.zip";
export const WEB_SOURCE_VERSION = "engwebp";

/** USFM book codes in canonical order (1 = Genesis). */
export const WEB_USFM_BOOKS = [
  "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA",
  "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO",
  "ECC", "SNG", "ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO",
  "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL", "MAT",
  "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH", "PHP",
  "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE",
  "2PE", "1JN", "2JN", "3JN", "JUD", "REV"
] as const; // prettier-ignore

export interface WebSource {
  schemaVersion: 1;
  archive: typeof WEB_ARCHIVE_URL;
  /** SHA-256 of the zip as downloaded. */
  archiveSha256: string;
  /** What the archive's copr.htm says of its edition. */
  edition: string;
  fetchedOn: string;
  /** SHA-256 of each book's USFM file, by USFM code, in canonical order. */
  books: Record<string, string>;
}

export async function readWebSource(root: string): Promise<WebSource> {
  return JSON.parse(
    await readFile(path.join(root, WEB_SOURCE_PATH), "utf8")
  ) as WebSource;
}

export const sha256Hex = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");

/** The file of a book in the archive: `02-GENengwebp.usfm`. */
export const webBookFile = (files: readonly string[], code: string) => {
  const matches = files.filter((file) =>
    new RegExp(`^\\d+-${code}engwebp\\.usfm$`, "u").test(file)
  );
  if (matches.length !== 1) throw new Error(`web-book-file:${code}`);
  return matches[0]!;
};


// --- Reading one book -----------------------------------------------------------

export {
  normalizeVerseMarkup,
  stripUsfmWords,
  visibleText
} from "./usfmBibleReader.js";

export type WebBookReport = UsfmBookReport;

/** One book of engwebp, read strictly: every number follows the one before. */
export const readWebBook = (usfm: string, book: number) =>
  readUsfmBook(usfm, book, { sourceVersion: WEB_SOURCE_VERSION });

// --- The whole Bible ------------------------------------------------------------

export interface WebExpectedCounts {
  verses: number;
  psalmTitles: number;
  acrostics: number;
  titleNotes: number;
  emptyVerses: string[];
}

/** What engwebp holds: the KJV's verses, an empty Romans 16:25, five numbers left without text. */
export const WEB_EXPECTED_COUNTS: WebExpectedCounts = {
  verses: 31103,
  psalmTitles: 116,
  acrostics: 22,
  titleNotes: 3,
  emptyVerses: ["Luke.17.36", "Acts.8.37", "Acts.15.34", "Acts.24.7", "Rom.16.25"]
};

export type WebBuildReport = UsfmBookReport;

/**
 * Every book, in canonical order, from the files the record names. Fails on a
 * file whose hash is not the recorded one and on any count that is not the
 * expected one.
 */
export function readWebBible(options: {
  source: WebSource;
  readBook: (code: string) => string;
  expected?: WebExpectedCounts;
}): { verses: StrongBibleJsonlVerse[]; report: WebBuildReport } {
  const codes = Object.keys(options.source.books);
  if (codes.join(",") !== WEB_USFM_BOOKS.join(","))
    throw new Error("web-record-books");
  const report: WebBuildReport = emptyUsfmReport();
  const verses: StrongBibleJsonlVerse[] = [];
  for (const [index, code] of WEB_USFM_BOOKS.entries()) {
    const usfm = options.readBook(code);
    if (sha256Hex(usfm) !== options.source.books[code])
      throw new Error(`web-book-mismatch:${code}`);
    const book = readWebBook(usfm, index + 1);
    verses.push(...book.verses);
    addUsfmReport(report, book.report);
  }
  if (options.expected) {
    const { verses: count, psalmTitles, acrostics, titleNotes, emptyVerses } =
      options.expected;
    if (
      report.verses !== count ||
      report.psalmTitles !== psalmTitles ||
      report.acrostics !== acrostics ||
      report.titleNotes !== titleNotes ||
      report.emptyVerses.join(",") !== emptyVerses.join(",")
    )
      throw new Error(`web-count-mismatch:${JSON.stringify(report)}`);
  }
  return { verses, report };
}

/** The canonical WEB of these verses (`buildUsfmCanonicalBible`). */
export const buildWebCanonicalBible = (
  verses: readonly StrongBibleJsonlVerse[],
  sourceSha256: string
): CanonicalBiblePublication =>
  buildUsfmCanonicalBible({
    versionId: "WEB",
    sourceVersion: WEB_SOURCE_VERSION,
    verses,
    sourceSha256
  });
