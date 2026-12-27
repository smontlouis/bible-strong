import {
  CATHOLIC_USFM_BOOKS,
  readEbibleUsfmBook,
  type EbibleUsfmBible
} from "./ebibleUsfmSource.js";

/**
 * The Sainte Bible néo-Crampon Libre (2022, Fraternité de Tibériade, CC BY-SA 4.0), a
 * modernisation of the Crampon Bible, read from eBible.org's USFM files (`francl`, 73 books):
 * paragraphs, poetry lines, section headings, Crampon's chapter summaries, parallel passages and
 * its footnotes.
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
 * What francl of 7 Dec 2026 holds: the 35,530 verses eBible counts and its 2,516 footnotes,
 * 2,491 on verses, 3 on a book's title (put at its first verse) and 22 on headings, left out as
 * for every Bible (headings carry no notes); 253 acrostic letters; 9 chapters whose first lines
 * are headings the file marks as text (the speakers of the Song of Songs); 21 editorial lines
 * read as headings (Crampon's summaries between two verses, the titles of Esther's Greek
 * fragments, Jerome's notes in Daniel 3) and Esther's 5 « *** Voir … *** » pointers left out.
 */
export const NCL_BIBLE: EbibleUsfmBible = {
  versionId: "NCL",
  ebibleId: "francl",
  sourcePath: "config/neo-crampon-libre-source.json",
  books: CATHOLIC_USFM_BOOKS,
  readOptions: {
    leadingTextAsHeading: true,
    emptyHeadings: true,
    editorialLines: {
      // Crampon's summaries between two verses (« 2. Chap, 19, 30 — 20, 34. Parabole des
      // ouvriers… »), the titles of the Greek fragments of Esther, the collections of Proverbs,
      // Sirach 51:13 and the notes around the Greek passage of Daniel 3.
      heading:
        /^(?:\d+\.\s*Chap[.,]|[IVX]+\s—\s|Fragments complémentaires|(?:AUTRES )?PAROLES DES SAGES|—\sZèle pour|\\add Occasion du discours|Ce qui suit, je ne l’ai pas trouvé|Le morceau qui se termine ici)/u,
      // Pointers from the Hebrew Esther to its Greek fragments: « *** Voir le texte de l’édit… *** ».
      dropped: /^\*\*\*.*\*\*\*$/u,
      // The note at the end of Esther 10:3 and the titles of fragments VI and VII after a verse.
      trailing: /Ici finit le texte hébreu|[IVX]+\s—\s.*A lire .*/u
    }
  },
  expected: {
    verses: 35530,
    notes: 2491,
    titleNotes: 22,
    bookTitleNotes: 3,
    acrosticLetters: 253,
    leadingHeadings: 9,
    editorialHeadings: 21,
    editorialDropped: 5
  }
};

/** One book of francl, read strictly, with the leniencies its file needs. */
export const readNclBook = (usfm: string, book: number) =>
  readEbibleUsfmBook(NCL_BIBLE, usfm, book);
