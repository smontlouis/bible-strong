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
 * Those that mark the words of Jesus (`wj`) keep the publisher's marking; the others take theirs
 * from the words-of-jesus datasets.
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

/**
 * Unrevidierte Elberfelder 1905 (Darby, Brockhaus, von Poseck; public domain), eBible `deuelo`:
 * verses and a paragraph per chapter. eBible renumbered it as the KJV (bs-kjv).
 */
export const ELB1905_BIBLE: EbibleUsfmBible = {
  versionId: "ELB1905",
  ebibleId: "deuelo",
  sourcePath: "config/elberfelder-1905-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31102,
    sections: 0,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 1189,
    lines: 0
  }
};

/**
 * Schlachter 1951 (© 1951 Genfer Bibelgesellschaft, CC BY 4.0), eBible `deu1951`: verses and a
 * paragraph per chapter, numbered as the KJV (bs-kjv). Matthew 21:44 has a number and no text.
 */
export const SCH1951_BIBLE: EbibleUsfmBible = {
  versionId: "SCH1951",
  ebibleId: "deu1951",
  sourcePath: "config/schlachter-1951-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31102,
    sections: 0,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 1189,
    lines: 0
  }
};

/**
 * Textbibel of Kautzsch and Weizsäcker, 1906 (public domain), eBible `deutkw`: verses, section
 * headings and paragraphs. It keeps the German numbering (bs-tkw1906, aligned with the Elberfelder 1905).
 */
export const TKW1906_BIBLE: EbibleUsfmBible = {
  versionId: "TKW1906",
  ebibleId: "deutkw",
  sourcePath: "config/textbibel-1906-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31157,
    sections: 1217,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 1481,
    lines: 0
  }
};

/**
 * Elberfelder Übersetzung of bibelkommentare.de (© 2019 Verbreitung des christlichen Glaubens e.V.,
 * CC BY-NC-ND 4.0, kept word for word at Stéphane's request), eBible `deuelbbk`: verses, notes and
 * the words of Jesus. It numbers as org but for Numbers 25 (bs-elbbk); the four verses it leaves out
 * (Matthew 23:14, Luke 17:36, Acts 8:37 and 15:34) keep their number with no row.
 */
export const ELBBK_BIBLE: EbibleUsfmBible = {
  versionId: "ELBBK",
  ebibleId: "deuelbbk",
  sourcePath: "config/elberfelder-bk-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true },
  expected: {
    verses: 31165,
    sections: 0,
    notes: 9422,
    redLetterSpans: 2470,
    paragraphs: 8651,
    lines: 0
  }
};

/**
 * La Biblia en Español Sencillo 2026 (AudioBiblia.org, public domain), eBible `spabes`: verses,
 * paragraphs, poetry lines, Psalm titles and speakers, numbered as the KJV (bs-kjv).
 */
export const BES_BIBLE: EbibleUsfmBible = {
  versionId: "BES",
  ebibleId: "spabes",
  sourcePath: "config/biblia-espanol-sencillo-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31102,
    psalmTitles: 116,
    sections: 0,
    speakers: 30,
    notes: 0,
    acrosticLetters: 22,
    redLetterSpans: 0,
    paragraphs: 22610,
    lines: 4498
  }
};

/**
 * Santa Biblia libre para el mundo (public domain, a draft under review), eBible `spablm`: the World
 * English Bible's layout and numbering (bs-web), its notes and the words of Jesus.
 */
export const SBLM_BIBLE: EbibleUsfmBible = {
  versionId: "SBLM",
  ebibleId: "spablm",
  sourcePath: "config/santa-biblia-libre-mundo-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31103,
    psalmTitles: 116,
    acrostics: 22,
    bookHeadings: 5,
    sections: 0,
    speakers: 33,
    notes: 811,
    titleNotes: 3,
    redLetterSpans: 2246,
    paragraphs: 8199,
    lines: 18180
  }
};

/**
 * Santa Biblia libre Latinoamericano (public domain, a draft under review), eBible `spabll`: as the
 * Santa Biblia libre para el mundo (bs-web), in the Latin American dialect.
 */
export const SBLL_BIBLE: EbibleUsfmBible = {
  versionId: "SBLL",
  ebibleId: "spabll",
  sourcePath: "config/santa-biblia-libre-latinoamericano-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31103,
    psalmTitles: 116,
    acrostics: 22,
    bookHeadings: 5,
    sections: 0,
    speakers: 33,
    notes: 793,
    titleNotes: 3,
    redLetterSpans: 2242,
    paragraphs: 8186,
    lines: 18182
  }
};

/**
 * Reina Valera Gómez (© 2004, 2010, 2023 Humberto Gómez Caballero; to be copied without change and
 * without profit, kept word for word at Stéphane's request), eBible `sparvg`: verses and the words of
 * Jesus, numbered as the KJV (bs-kjv). Five `wj` markers nest badly in `add`: left out.
 */
export const RVG_BIBLE: EbibleUsfmBible = {
  versionId: "RVG",
  ebibleId: "sparvg",
  sourcePath: "config/reina-valera-gomez-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { lenientRedLetters: true },
  expected: {
    verses: 31102,
    psalmTitles: 123,
    sections: 0,
    notes: 0,
    redRepairs: 5,
    redLetterSpans: 2005,
    paragraphs: 31102,
    lines: 0
  }
};

/**
 * Valera 1602 Purificada (© 2007, 2019, 2024 Iglesia Bautista Bíblica de la Gracia; to be copied
 * without change and without profit, kept word for word at Stéphane's request), eBible `spav1602p`:
 * verses and the words of Jesus. Ten verses carry the next number in their text instead of a `\v`
 * (« ADAM, Set, Enos, 2 Cainán » at 1 Chronicles 1:1): the row stands for both (bs-v1602p).
 */
export const V1602P_BIBLE: EbibleUsfmBible = {
  versionId: "V1602P",
  ebibleId: "spav1602p",
  sourcePath: "config/valera-1602-purificada-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { lenientRedLetters: true, groupedVerses: true },
  expected: {
    verses: 31091,
    psalmTitles: 123,
    sections: 22,
    notes: 0,
    redRepairs: 9,
    redLetterSpans: 2058,
    paragraphs: 31090,
    lines: 0
  }
};

/**
 * Versión Biblia Libre (© 2025 Jonathan Gallagher, CC BY-SA 4.0), eBible `spavbl`: verses, notes,
 * paragraphs and Psalm titles, numbered as the KJV (bs-kjv); 16 verses it leaves out have a number
 * and a note only.
 */
export const VBL_BIBLE: EbibleUsfmBible = {
  versionId: "VBL",
  ebibleId: "spavbl",
  sourcePath: "config/version-biblia-libre-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true },
  expected: {
    verses: 31102,
    psalmTitles: 118,
    sections: 0,
    speakers: 33,
    notes: 4493,
    headingNotes: 6,
    acrosticLetters: 21,
    redLetterSpans: 0,
    paragraphs: 11369,
    lines: 2775
  }
};

/**
 * Biblica® Open Nueva Biblia Viva 2008 (© 2008 Biblica, Inc., CC BY-SA 4.0), eBible `spaonbv`: a
 * paraphrase that often gives several verses one row (`\v 2-4`), with section headings and the
 * words of Jesus (bs-nbves). Habakkuk's closing « Al director del coro » ends 3:19.
 */
export const NBVES_BIBLE: EbibleUsfmBible = {
  versionId: "NBVES",
  ebibleId: "spaonbv",
  sourcePath: "config/nueva-biblia-viva-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true, trailingHeadingsAsText: true },
  expected: {
    verses: 29102,
    psalmTitles: 115,
    bookHeadings: 7,
    sections: 2027,
    speakers: 36,
    notes: 68,
    trailingHeadings: 1,
    redLetterSpans: 2119,
    paragraphs: 16973,
    lines: 0
  }
};

/**
 * Palabra de Dios para ti (© 2020 Asociación Bíblica Latinoamericana, CC BY 4.0), eBible `spapddpt`:
 * verses, headings, notes and the words of Jesus, numbered as the NRSV (bs-pdpt) with Mark 16:9-20,
 * Luke 22:43-44 and John 8:1-11 as one row each.
 */
export const PDPT_BIBLE: EbibleUsfmBible = {
  versionId: "PDPT",
  ebibleId: "spapddpt",
  sourcePath: "config/palabra-de-dios-para-ti-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true, trailingHeadingsAsText: true },
  expected: {
    verses: 31081,
    bookHeadings: 2,
    sections: 2105,
    notes: 232,
    headingNotes: 2,
    trailingHeadings: 1,
    redLetterSpans: 8568,
    paragraphs: 13116,
    lines: 10197
  }
};

/**
 * Diodati 1885 (Giovanni Diodati, 1641, revised 1821; public domain), eBible `ita1885`: verses,
 * section headings, parallels, notes and poetry lines. It keeps its own numbering (bs-dio1885,
 * aligned with the Riveduta 1927).
 */
export const DIO1885_BIBLE: EbibleUsfmBible = {
  versionId: "DIO1885",
  ebibleId: "ita1885",
  sourcePath: "config/diodati-1885-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true },
  expected: {
    verses: 31095,
    psalmTitles: 116,
    sections: 1678,
    parallels: 319,
    notes: 125,
    redLetterSpans: 0,
    paragraphs: 7890,
    lines: 11396
  }
};

/**
 * Bibbia della libertà italiana (public domain, a draft under review), eBible `itafb`: the World
 * English Bible's layout and numbering (bs-web), its notes and the words of Jesus (one `wj` of Luke 7
 * opened twice).
 */
export const IFB_BIBLE: EbibleUsfmBible = {
  versionId: "IFB",
  ebibleId: "itafb",
  sourcePath: "config/bibbia-liberta-italiana-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { lenientRedLetters: true },
  expected: {
    verses: 31103,
    psalmTitles: 116,
    acrostics: 22,
    bookHeadings: 5,
    sections: 0,
    speakers: 33,
    notes: 1162,
    titleNotes: 3,
    redRepairs: 1,
    redLetterSpans: 2286,
    paragraphs: 8374,
    lines: 18854
  }
};

/**
 * OpenWoord, a paraphrase of the Statenvertaling (public domain), eBible `nldovp`: verses and section
 * headings, in the Dutch numbering (bs-opw, aligned with the Statenvertaling 1917).
 */
export const OPW_BIBLE: EbibleUsfmBible = {
  versionId: "OPW",
  ebibleId: "nldovp",
  sourcePath: "config/openwoord-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31173,
    bookHeadings: 1189,
    sections: 3778,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 3778,
    lines: 0
  }
};

/**
 * OpenVertaling (William Carey Missions, CC0), eBible `nldov`: verses, section headings, chapter
 * summaries (`cd`, read as headings) and notes, in the Dutch numbering (bs-opv).
 */
export const OPV_BIBLE: EbibleUsfmBible = {
  versionId: "OPV",
  ebibleId: "nldov",
  sourcePath: "config/openvertaling-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31173,
    sections: 3432,
    notes: 59350,
    chapterDescriptions: 1184,
    redLetterSpans: 0,
    paragraphs: 3437,
    lines: 0
  }
};

/**
 * NBG-vertaling 1951 (GFDL by Jantinus Daling on the NBG's text, kept at Stéphane's request),
 * eBible `nldnbg`: verses and section headings, in the Dutch numbering (bs-nbg51); verses split in
 * two (`1a`, `1b`) are one row.
 */
export const NBG51_BIBLE: EbibleUsfmBible = {
  versionId: "NBG51",
  ebibleId: "nldnbg",
  sourcePath: "config/nbg-1951-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true },
  expected: {
    verses: 31167,
    sections: 2067,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 2355,
    lines: 0
  }
};

/**
 * Bíblia Portuguesa Mundial (public domain, a draft under review), eBible `porbrbsl`: the World
 * English Bible's layout and numbering (bs-web), its notes and the words of Jesus.
 */
export const BPM_BIBLE: EbibleUsfmBible = {
  versionId: "BPM",
  ebibleId: "porbrbsl",
  sourcePath: "config/biblia-portuguesa-mundial-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31103,
    psalmTitles: 116,
    acrostics: 22,
    bookHeadings: 5,
    sections: 0,
    speakers: 33,
    notes: 1225,
    titleNotes: 3,
    redLetterSpans: 2290,
    paragraphs: 8368,
    lines: 18852
  }
};

/**
 * Biblica® Open Nova Bíblia Viva 2007 (© 2007, 2010 Biblica, Inc., CC BY-SA 4.0), eBible `poronbv`:
 * verses, notes, paragraphs and poetry lines, numbered as the KJV but for three split verses
 * (bs-nbvpt).
 */
export const NBVPT_BIBLE: EbibleUsfmBible = {
  versionId: "NBVPT",
  ebibleId: "poronbv",
  sourcePath: "config/nova-biblia-viva-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31105,
    psalmTitles: 116,
    sections: 1,
    speakers: 38,
    notes: 3736,
    titleNotes: 1,
    acrosticLetters: 22,
    redLetterSpans: 0,
    paragraphs: 15297,
    lines: 3405
  }
};

/**
 * Sainte Bible libre pour le monde (public domain, a draft under review), eBible `frasbl`: the World
 * English Bible's layout and numbering (bs-web), its notes and the words of Jesus.
 */
export const SBLF_BIBLE: EbibleUsfmBible = {
  versionId: "SBLF",
  ebibleId: "frasbl",
  sourcePath: "config/sainte-bible-libre-monde-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31103,
    psalmTitles: 116,
    acrostics: 13,
    bookHeadings: 5,
    sections: 0,
    speakers: 33,
    notes: 1236,
    titleNotes: 3,
    redLetterSpans: 2279,
    paragraphs: 8293,
    lines: 18872
  }
};

/**
 * Young's Literal Translation (1898, public domain), eBible `engylt`: verses and a paragraph per
 * chapter, numbered as the KJV (bs-kjv).
 */
export const YLT_BIBLE: EbibleUsfmBible = {
  versionId: "YLT",
  ebibleId: "engylt",
  sourcePath: "config/youngs-literal-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31102,
    sections: 0,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 1189,
    lines: 0
  }
};

/**
 * The Bible in Basic English (1965, public domain), eBible `engBBE`: verses, Psalm titles and poetry
 * lines, numbered as the KJV (bs-kjv).
 */
export const BBE_BIBLE: EbibleUsfmBible = {
  versionId: "BBE",
  ebibleId: "engBBE",
  sourcePath: "config/bible-basic-english-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31102,
    psalmTitles: 116,
    acrostics: 22,
    sections: 0,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 1039,
    lines: 2461
  }
};

/**
 * The Geneva Bible 1599 (public domain), eBible `enggnv`: verses and a paragraph per chapter, in its
 * own numbering (bs-gnv, aligned with the KJV).
 */
export const GNV_BIBLE: EbibleUsfmBible = {
  versionId: "GNV",
  ebibleId: "enggnv",
  sourcePath: "config/geneva-1599-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31090,
    sections: 0,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 1189,
    lines: 0
  }
};

/**
 * Majority Standard Bible (Berean Bible Translation Committee, public domain), eBible `engmsb`: one
 * paragraph per verse, numbered as the KJV (bs-kjv).
 */
export const MSB_BIBLE: EbibleUsfmBible = {
  versionId: "MSB",
  ebibleId: "engmsb",
  sourcePath: "config/majority-standard-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31102,
    sections: 0,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 31102,
    lines: 0
  }
};

/**
 * World English Bible Updated (public domain), eBible `engwebu`: the WEB's layout and numbering
 * (bs-web), its notes and the words of Jesus.
 */
export const WEBU_BIBLE: EbibleUsfmBible = {
  versionId: "WEBU",
  ebibleId: "engwebu",
  sourcePath: "config/world-english-updated-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31103,
    psalmTitles: 116,
    acrostics: 22,
    bookHeadings: 5,
    sections: 0,
    speakers: 33,
    notes: 1228,
    titleNotes: 3,
    redLetterSpans: 2290,
    paragraphs: 8368,
    lines: 18852
  }
};

/**
 * World Messianic Bible (public domain), eBible `engwmb`: the WEB's layout and numbering (bs-web),
 * its notes and the words of Jesus.
 */
export const WMB_BIBLE: EbibleUsfmBible = {
  versionId: "WMB",
  ebibleId: "engwmb",
  sourcePath: "config/world-messianic-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31103,
    psalmTitles: 116,
    acrostics: 22,
    bookHeadings: 5,
    sections: 0,
    speakers: 33,
    notes: 1190,
    titleNotes: 3,
    redLetterSpans: 2290,
    paragraphs: 8368,
    lines: 18852
  }
};

/**
 * Literal Standard Version (© 2020 Covenant Press, CC BY-SA 4.0), eBible `englsv`: verses and a
 * paragraph per chapter, numbered as the English Bibles (bs-eng).
 */
export const LSV_BIBLE: EbibleUsfmBible = {
  versionId: "LSV",
  ebibleId: "englsv",
  sourcePath: "config/literal-standard-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {},
  expected: {
    verses: 31104,
    sections: 0,
    notes: 0,
    redLetterSpans: 0,
    paragraphs: 1189,
    lines: 0
  }
};

/**
 * Unlocked Literal Bible (© 2017 Door43 World Missions Community, CC BY-SA 4.0), eBible `engULB`:
 * verses, notes, paragraphs and poetry lines, numbered as the English Bibles with seven grouped
 * rows (bs-ulb).
 */
export const ULB_BIBLE: EbibleUsfmBible = {
  versionId: "ULB",
  ebibleId: "engULB",
  sourcePath: "config/unlocked-literal-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true },
  expected: {
    verses: 31094,
    psalmTitles: 115,
    bookHeadings: 5,
    sections: 0,
    speakers: 53,
    notes: 341,
    acrosticLetters: 22,
    redLetterSpans: 0,
    paragraphs: 4671,
    lines: 18451
  }
};

/**
 * Free Bible Version (© 2018 Jonathan Gallagher, CC BY-SA 4.0), eBible `engfbv`: verses, notes,
 * paragraphs and Psalm titles, numbered as the English Bibles (bs-eng).
 */
export const FBV_BIBLE: EbibleUsfmBible = {
  versionId: "FBV",
  ebibleId: "engfbv",
  sourcePath: "config/free-bible-version-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true },
  expected: {
    verses: 31104,
    psalmTitles: 116,
    acrostics: 22,
    sections: 0,
    speakers: 33,
    notes: 4581,
    headingNotes: 7,
    redLetterSpans: 0,
    paragraphs: 11534,
    lines: 2671
  }
};

/**
 * Translation for Translators (Ellis W. Deibler Jr., CC BY-SA 4.0), eBible `eng-t4t`: verses often
 * grouped in one row, section headings and parallels (bs-t4t).
 */
export const T4T_BIBLE: EbibleUsfmBible = {
  versionId: "T4T",
  ebibleId: "eng-t4t",
  sourcePath: "config/translation-for-translators-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: {
    groupedVerses: true,
    emptyNotes: true,
    trailingHeadingsAsText: true
  },
  expected: {
    verses: 30640,
    psalmTitles: 1,
    bookHeadings: 4,
    sections: 2905,
    parallels: 1246,
    notes: 10,
    emptyNotes: 1,
    trailingHeadings: 1,
    redLetterSpans: 0,
    paragraphs: 9028,
    lines: 22269
  }
};

/**
 * The Orthodox Jewish Bible (© 2002-2011, 2021, 2024 Artists for Israel International, CC BY 4.0),
 * eBible `engojb`: verses, notes and poetry lines, in the Hebrew numbering (bs-ojb, aligned with
 * the KJV).
 */
export const OJB_BIBLE: EbibleUsfmBible = {
  versionId: "OJB",
  ebibleId: "engojb",
  sourcePath: "config/orthodox-jewish-source.json",
  books: PROTESTANT_USFM_BOOKS,
  readOptions: { groupedVerses: true, emptyNotes: true },
  expected: {
    verses: 31165,
    psalmTitles: 116,
    sections: 56,
    notes: 4457,
    headingsAsText: 116,
    acrosticLetters: 22,
    emptyNotes: 394,
    redLetterSpans: 0,
    paragraphs: 6645,
    lines: 22054
  }
};
