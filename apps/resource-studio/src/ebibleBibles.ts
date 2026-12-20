import {
  CATHOLIC_USFM_BOOKS,
  type EbibleUsfmBible
} from "./ebibleUsfmSource.js";

/** USFM book codes by Bible Strong number, for the Bibles of 66 books. */
export const PROTESTANT_USFM_BOOKS = CATHOLIC_USFM_BOOKS.slice(0, 66);

/**
 * The Bibles of other languages read from eBible.org's USFM archives (issue #663), each with
 * what its files hold so that a new download reading differently fails. Their Strong numbers,
 * when a file carries them (Luther 1912), are an automatic alignment left out as for the NCL.
 * None of them marks the words of Jesus: they come from the words-of-jesus datasets.
 */

/**
 * Luther 1912 (public domain), eBible `deu1912`: verses, paragraphs and poetry lines, no
 * headings and no notes. eBible renumbered it as the KJV (bs-kjv), Psalm titles in verse 1, and
 * wrote Luther's own number where it differs into the text (« [3:19] » at Malachi 4:1): the 357
 * numbers are left out.
 */
export const LUTH1912_BIBLE: EbibleUsfmBible = {
  versionId: "LUTH1912",
  ebibleId: "deu1912",
  sourcePath: "config/luther-1912-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { originalVerseNumbers: /\[\d+:\d+\]/u },
  expected: {
    verses: 31102,
    notes: 0,
    sections: 0,
    paragraphs: 1039,
    lines: 2461,
    originalVerseNumbers: 357
  }
};

/**
 * La Sacra Bibbia Riveduta 1927 (Giovanni Luzzi, public domain), eBible `ita1927`: verses and a
 * paragraph per chapter, no headings and no notes. It numbers as the KJV (bs-kjv), Psalm titles
 * in verse 1, apart from six New Testament verses where eBible wrote the Riveduta's own number
 * into the text (« (G13-1) » in Revelation 13:1): they are left out.
 */
export const RIV1927_BIBLE: EbibleUsfmBible = {
  versionId: "RIV1927",
  ebibleId: "ita1927",
  sourcePath: "config/riveduta-1927-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { originalVerseNumbers: /\(G\d+-\d+\)/u },
  expected: {
    verses: 31102,
    notes: 0,
    sections: 0,
    paragraphs: 1189,
    lines: 0,
    originalVerseNumbers: 6
  }
};

/**
 * The Statenvertaling in its 1917 spelling (public domain), eBible `nld`: verses and a paragraph
 * per chapter, no headings and no notes. eBible renumbered it as the KJV (bs-kjv), Psalm titles
 * in verse 1, and wrote the Statenvertaling's own number where it differs into the text
 * (« (51:2) », 992 of the 1,397 in the Psalms): they are left out.
 */
export const SV1917_BIBLE: EbibleUsfmBible = {
  versionId: "SV1917",
  ebibleId: "nld",
  sourcePath: "config/statenvertaling-1917-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { originalVerseNumbers: /\(\d+:\d+\)/u },
  expected: {
    verses: 31102,
    notes: 0,
    sections: 0,
    paragraphs: 1189,
    lines: 0,
    originalVerseNumbers: 1397
  }
};

/**
 * The Bíblia Livre (2018, Diego Santos, Mario Sérgio and Marco Teles, CC BY 3.0 BR), Almeida's
 * 1819 translation updated, eBible `porbr2018`: verses, Psalm titles, the translators' notes. It
 * numbers as the KJV (bs-kjv). eBible's file has no Mark 5:19 (verse 18 is followed by 20), read
 * as a number the text leaves out (`groupedVerses`), and keeps Acts 28:29 with no text.
 */
export const BLIVRE_BIBLE: EbibleUsfmBible = {
  versionId: "BLIVRE",
  ebibleId: "porbr2018",
  sourcePath: "config/biblia-livre-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true },
  expected: {
    verses: 31101,
    psalmTitles: 116,
    notes: 2535,
    sections: 0,
    paragraphs: 1189
  }
};

/**
 * The Reina-Valera 1909 (public domain), eBible `spaRV1909`: verses and a paragraph per chapter,
 * no headings and no notes. eBible put it in the KJV's slots, but its text keeps the Spanish
 * numbering in twelve places (Numbers 12-13 and 29-30, 1 Samuel 23-24, 2 Samuel 20,
 * 2 Chronicles 33, Job 35 and 38-40, Hosea 11-12, Jonah 1-2, Acts 19, 2 Corinthians 13): the
 * eighteen slots left with no text at the end of those chapters are left out, and the numbering
 * is bs-rv1909 (packages/resource-domain).
 */
export const RV1909_BIBLE: EbibleUsfmBible = {
  versionId: "RV1909",
  ebibleId: "spaRV1909",
  sourcePath: "config/reina-valera-1909-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { dropTrailingEmptyVerses: true },
  expected: {
    verses: 31084,
    notes: 0,
    sections: 0,
    paragraphs: 1189,
    lines: 0,
    droppedEmptyVerses: 18
  }
};
