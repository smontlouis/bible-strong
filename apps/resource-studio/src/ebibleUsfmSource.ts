import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  addUsfmReport,
  buildUsfmCanonicalBible,
  emptyUsfmReport,
  readUsfmBook,
  type UsfmBookReport,
  type UsfmReadOptions
} from "./usfmBibleReader.js";
import { sha256Hex } from "./worldEnglishBibleSource.js";

export { sha256Hex };
import type { CanonicalBiblePublication } from "./strongBibleMobilePublication.js";
import type { StrongBibleJsonlVerse } from "./strongBibleSqlite.js";

/**
 * A Bible read from one of eBible.org's USFM archives (`<id>_usfm.zip`, one file per book named
 * `02-GEN<id>.usfm`) into the per-verse markup the Bibles compile from. Each Bible says which
 * leniencies of the reader its files need and what its text holds, so that a new download that
 * reads differently fails rather than publishes.
 *
 * The repository is public: the reviewed record holds file hashes, never Bible text.
 */
export interface EbibleUsfmBible {
  /** The Bible Strong version code (`NCL`). */
  versionId: string;
  /** eBible.org's translation id (`francl`), written in each verse's `version`. */
  ebibleId: string;
  /** The reviewed record of the archive, from the resource-studio folder. */
  sourcePath: string;
  /** USFM book codes by Bible Strong number. */
  books: readonly string[];
  readOptions: Omit<UsfmReadOptions, "sourceVersion">;
  /** What the text holds, compared with the reader's report. */
  expected: Partial<Record<keyof UsfmBookReport, number>>;
}

/** USFM book codes by Bible Strong number: 1-66, then Tobit (67) to 2 Maccabees (73). */
export const CATHOLIC_USFM_BOOKS = [
  "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA",
  "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO",
  "ECC", "SNG", "ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO",
  "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL", "MAT",
  "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH", "PHP",
  "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE",
  "2PE", "1JN", "2JN", "3JN", "JUD", "REV",
  "TOB", "JDT", "WIS", "SIR", "BAR", "1MA", "2MA"
] as const; // prettier-ignore

export const ebibleArchiveUrl = (bible: EbibleUsfmBible) =>
  `https://ebible.org/Scriptures/${bible.ebibleId}_usfm.zip`;

export interface EbibleUsfmSource {
  schemaVersion: 1;
  archive: string;
  /** SHA-256 of the zip as downloaded. */
  archiveSha256: string;
  /** What the archive's copr.htm says of its edition. */
  edition: string;
  fetchedOn: string;
  /** SHA-256 of each book's USFM file, by USFM code, in Bible Strong order. */
  books: Record<string, string>;
}

export async function readEbibleUsfmSource(
  root: string,
  bible: EbibleUsfmBible
): Promise<EbibleUsfmSource> {
  return JSON.parse(
    await readFile(path.join(root, bible.sourcePath), "utf8")
  ) as EbibleUsfmSource;
}

/** The file of a book in the archive: `02-GENfrancl.usfm`. */
export const ebibleBookFile = (
  bible: EbibleUsfmBible,
  files: readonly string[],
  code: string
) => {
  const matches = files.filter((file) =>
    new RegExp(`^\\d+-${code}${bible.ebibleId}\\.usfm$`, "u").test(file)
  );
  if (matches.length !== 1)
    throw new Error(`ebible-book-file:${bible.ebibleId}:${code}`);
  return matches[0]!;
};

/** One book, read strictly, with the leniencies the Bible's files need. */
export const readEbibleUsfmBook = (
  bible: EbibleUsfmBible,
  usfm: string,
  book: number
) =>
  readUsfmBook(usfm, book, {
    ...bible.readOptions,
    sourceVersion: bible.ebibleId
  });

/**
 * Every book, in Bible Strong order, from the files the record names. Fails on a file whose
 * hash is not the recorded one and, with `checkCounts`, on any count that is not the expected one.
 */
export function readEbibleUsfmBible(options: {
  bible: EbibleUsfmBible;
  source: EbibleUsfmSource;
  readBook: (code: string) => string;
  checkCounts?: boolean;
}): { verses: StrongBibleJsonlVerse[]; report: UsfmBookReport } {
  const { bible, source } = options;
  const id = bible.ebibleId;
  if (Object.keys(source.books).join(",") !== bible.books.join(","))
    throw new Error(`ebible-record-books:${id}`);
  const report = emptyUsfmReport();
  const verses: StrongBibleJsonlVerse[] = [];
  for (const [index, code] of bible.books.entries()) {
    const usfm = options.readBook(code);
    if (sha256Hex(usfm) !== source.books[code])
      throw new Error(`ebible-book-mismatch:${id}:${code}`);
    const book = readEbibleUsfmBook(bible, usfm, index + 1);
    verses.push(...book.verses);
    addUsfmReport(report, book.report);
  }
  if (options.checkCounts) {
    const mismatched = Object.entries(bible.expected).filter(
      ([key, count]) => report[key as keyof UsfmBookReport] !== count
    );
    if (mismatched.length > 0)
      throw new Error(`ebible-count-mismatch:${id}:${JSON.stringify(report)}`);
  }
  return { verses, report };
}

/** The canonical Bible of these verses (`buildUsfmCanonicalBible`). */
export const buildEbibleCanonicalBible = (
  bible: EbibleUsfmBible,
  verses: readonly StrongBibleJsonlVerse[],
  sourceSha256: string
): CanonicalBiblePublication =>
  buildUsfmCanonicalBible({
    versionId: bible.versionId,
    sourceVersion: bible.ebibleId,
    verses,
    sourceSha256
  });
