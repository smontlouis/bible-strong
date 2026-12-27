import {
  CATHOLIC_USFM_BOOKS,
  readEbibleUsfmBook,
  type EbibleUsfmBible
} from "./ebibleUsfmSource.js";

/**
 * The Douay-Rheims Bible in Challoner's revision, American edition of 1899 (public domain), read
 * from eBible.org's USFM files (`engDRA`, 73 books). The files hold the verses with paragraphs
 * and poetry lines only: no headings, no notes (Challoner's notes are the douay-rheims-notes
 * commentary). The Strong numbers of the file, an automatic alignment, are left out as for the
 * NCL.
 *
 * It translates the Clementine Vulgate and numbers as it does, Psalms included (Psalm 22 is
 * "The Lord ruleth me"): its numbering is bs-dra (packages/resource-domain).
 *
 * What engDRA holds: 35,811 verses, 1,184 paragraphs and 2,528 poetry lines.
 */
export const DRA_BIBLE: EbibleUsfmBible = {
  versionId: "DRA",
  ebibleId: "engDRA",
  sourcePath: "config/douay-rheims-source.json",
  books: CATHOLIC_USFM_BOOKS,
  readOptions: {},
  expected: { verses: 35811, notes: 0, sections: 0, paragraphs: 1184, lines: 2528 }
};

/** One book of engDRA, read strictly. */
export const readDraBook = (usfm: string, book: number) =>
  readEbibleUsfmBook(DRA_BIBLE, usfm, book);
