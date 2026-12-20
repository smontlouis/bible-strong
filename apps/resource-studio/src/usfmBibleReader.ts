import { BOOK_IDS } from "./books.js";
import {
  applyPresentationEvents,
  buildCanonicalBibleTextRevision,
  CANONICAL_BIBLE_SCHEMA_VERSION,
  hashCanonicalBibleVerses,
  verifyCanonicalBiblePublication,
  type CanonicalBibleActiveTag,
  type CanonicalBiblePublication
} from "./strongBibleMobilePublication.js";
import {
  parseStrongBibleMarkup,
  type StrongBibleJsonlHeading,
  type StrongBibleJsonlVerse
} from "./strongBibleSqlite.js";

/**
 * One book of USFM read into the per-verse markup the Strong Bibles compile
 * from, without Strong words: paragraphs and poetry lines as the BSB carries
 * them (`<p>` and `<l>`/`<lg>` milestones that may run over several verses),
 * the words of Jesus as `<red>`, footnotes as `<note>`, section headings,
 * parallel passages, Psalm titles, Psalm 119 acrostics, major sections and
 * speakers as headings. Cross-references are left out. The divine name (`nd`)
 * is written in capitals, as the publishers print it.
 *
 * The reader fails on a marker it does not know, so that a new edition cannot
 * drop text unseen. By default every verse number follows the one before it;
 * `groupedVerses` accepts what freer translations print: a row for several
 * verses (`23-24`), a verse split between two rows (`2-6a`, `6b-11`), numbers
 * the text leaves out, and rows the translation moves (Zechariah 4:10b in the
 * GNT), put back in numeric order when each moved row starts a paragraph.
 */
export interface UsfmReadOptions {
  /** Written in each verse's `version`. */
  sourceVersion: string;
  groupedVerses?: boolean;
  /**
   * Text before a chapter's first verse is a section heading the file marks
   * as a paragraph or a line (the néo-Crampon's « L’ÉPOUSE. », its chapter
   * summaries), a footnote on the book's title goes to its first verse, and
   * text before the first chapter (Sirach's prologue) is left out.
   */
  leadingTextAsHeading?: boolean;
  /** Heading markers with no text are left out rather than refused. */
  emptyHeadings?: boolean;
  /**
   * Paragraph lines with no verse that are the editor's, not the text's: a
   * line whose content matches `heading` becomes a section heading of the
   * verse after it (the néo-Crampon's summaries between two verses), one
   * matching `dropped` is left out (its « *** Voir … *** » pointers), and
   * text matching `trailing` at the end of a line becomes a heading of the
   * next verse (« Ici finit le texte hébreu » after Esther 10:3).
   */
  editorialLines?: { heading?: RegExp; dropped?: RegExp; trailing?: RegExp };
  /**
   * The source's own verse numbers written into the text by a file renumbered to another scheme
   * (« [3:19] » in eBible's Luther 1912, « (51:2) » in its Statenvertaling), left out with the
   * spaces before them. The pattern matches the number alone, its brackets included.
   */
  originalVerseNumbers?: RegExp;
  /**
   * Numbers a renumbered file keeps with no text at the end of a chapter, the text having moved
   * to the next chapter (eBible's Reina-Valera 1909 in the KJV's slots): left out.
   */
  dropTrailingEmptyVerses?: boolean;
  /**
   * Words of Jesus a file opens again while they are open, or closes when they are not (eBible's
   * Reina-Valera Gómez and Valera 1602 Purificada, whose `wj` nest badly in `add`): the extra
   * marker is left out, and words still open at the end of a chapter close there.
   */
  lenientRedLetters?: boolean;
  /** Footnotes with nothing but their reference (`\\f + \\fr 33:1 \\f*`) are left out rather than refused. */
  emptyNotes?: boolean;
  /**
   * Headings after a book's last verse (Habakkuk's « Al director del coro » after 3:19) end that
   * verse as paragraphs of their own; parallel passages among them are left out.
   */
  trailingHeadingsAsText?: boolean;
}

/** The deuterocanonical books by Bible Strong number (67 = Tobit), as OSIS names them. */
export const DEUTEROCANONICAL_BOOK_IDS: Readonly<Record<number, string>> = {
  67: "Tob", 68: "Jdt", 69: "Wis", 70: "Sir", 71: "Bar", 72: "1Macc", 73: "2Macc"
}; // prettier-ignore

/** Paragraph markers: each opens a `<p>`. */
const PARAGRAPHS = new Set([
  "p", "m", "pi", "pi1", "pi2", "mi", "li1", "li2", "li3", "pc", "tr", "pm", "pr", "lh", "lf"
]); // prettier-ignore
/** Poetry line markers: each opens an `<l>` of its level. */
const LINES: Record<string, string> = { q1: "1", q2: "2", q3: "3", qc: "1", qr: "1" };
/** Book identification and titles, read as nothing. */
const BOOK_LINES = new Set([
  "id", "ide", "h", "toc1", "toc2", "toc3", "mt1", "mt2", "mt3", "cl", "cp"
]); // prettier-ignore
/**
 * Spans left out with their text, as cross-references are: alternate verse
 * numbers (`va`, « Vulgate 18 »), references to quoted passages (`rq`) and
 * cross-reference targets outside a cross-reference (`xt`), and the numbers a
 * translation prints for a verse it groups with another (`vp`).
 */
const SKIPPED_SPANS: Record<string, string> = {
  x: "x*", xt: "xt*", va: "va*", vp: "vp*", rq: "rq*"
}; // prettier-ignore
/** A book's introduction (`ip`, `is`, `imt`...): not read. */
const INTRODUCTION_LINE = /^\\i(?:p|pi|pr|s\d?|mt\d?|o\d?|ot\d?|li\d?|m|e|q\d?)(?=[ \t]|$).*$/gmu;
/** An editorial heading, its references read as text: « (Est 13, 1-7) ». */
const editorialHeading = (text: string) =>
  text
    .replace(/\\rq[ \t]*(.*?)[ \t]*\\rq\*/gu, "$1")
    .replace(/\([ \t]+/gu, "(");
/** A paragraph line with text and no verse (`editorialLines`). */
const PARAGRAPH_LINE = /^\\p[ \t]+(?!.*\\v )(.*?\S)[ \t]*$/gmu;
/** Character markers whose words are kept as plain text. */
const PLAIN_SPANS = new Set([
  "qs", "bk", "+wh", "wh", "it", "+it", "sc", "+sc", "tl", "no", "sig", "em", "bd",
  "add", "+add", "qt", "+qt", "sls", "+sup", "sup", "w", "+w", "ord", "qac", "bdit"
]); // prettier-ignore
/** Character markers a footnote may hold besides its own: their words are part of the note. */
const NOTE_SPANS = new Set(["xt", "wj"]);
/** Table cells: their text is kept, separated from the cell before by a dash. */
const CELLS = /^t[hc]r?\d$/u;
/** Footnote markers: `fr` (the reference) is dropped, the others are read. */
const NOTE_TEXT = new Set(["ft", "fq", "fqa", "fk", "fv", "fp"]);
/** Section headings, as the BSB's: a pericope of unspecified type. */
const SECTIONS = new Set(["s", "s1", "s2", "s3"]);
/** The passages a section is parallel to, under its heading. */
const PARALLELS = new Set(["r", "sr", "mr"]);
const MAJOR_SECTIONS = new Set(["ms", "ms1", "ms2"]);
const RED_OPEN = '<red marker="" who="Jesus">';

const escapeText = (text: string) =>
  text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");

/** Strong words become their text: `\w In|strong="H1"\w*` → `In`. */
export const stripUsfmWords = (usfm: string) =>
  usfm.replace(/\\\+?w ([^|\\]*)(?:\|[^\\]*)?\\\+?w\*/gu, "$1");

interface Token {
  marker?: string;
  text?: string;
}

/**
 * Markers and the text between them. The one space or line break that follows
 * an opening marker belongs to the marker, not to the text (`\\wj ”` is `”`).
 */
const tokenize = (usfm: string): Token[] => {
  const tokens: Token[] = [];
  let afterOpening = false;
  for (const part of usfm.split(/(\\\+?[a-z0-9]+\*?)/u)) {
    if (part === "") continue;
    if (part.startsWith("\\")) {
      tokens.push({ marker: part.slice(1) });
      afterOpening = !part.endsWith("*");
      continue;
    }
    const text = afterOpening ? part.replace(/^(?:\r?\n|[ \t])/u, "") : part;
    afterOpening = false;
    if (text !== "") tokens.push({ text });
  }
  return tokens;
};

const collapse = (text: string) => text.replace(/\s+/gu, " ").trim();

export interface UsfmBookReport {
  verses: number;
  psalmTitles: number;
  acrostics: number;
  bookHeadings: number;
  sections: number;
  parallels: number;
  speakers: number;
  notes: number;
  /** Footnotes on a heading, left out: headings carry no notes. */
  titleNotes: number;
  /** Footnotes on a heading, moved to the verse after it (grouped verses only). */
  headingNotes: number;
  /** Lone asterisks before a chapter's first verse, left out. */
  droppedMarks: number;
  /** Heading lines that start with a verse number, read as that verse's text. */
  headingsAsText: number;
  /** Acrostic letters printed as lines of their own (`qa`), left out. */
  acrosticLetters: number;
  /** Heading markers with no text (an empty `d` or `ms1`), left out. */
  emptyHeadings: number;
  /**
   * Text before a chapter's first verse read as a section heading
   * (`leadingTextAsHeading`): the speakers of the Song of Songs, summaries.
   */
  leadingHeadings: number;
  /** Footnotes on the book's title, put at its first verse. */
  bookTitleNotes: number;
  /**
   * Text runs and headings before the first chapter (`leadingTextAsHeading`):
   * a prologue the numbering has no place for (Sirach's), left out.
   */
  prologueParts: number;
  /** Editorial paragraph lines read as headings (`editorialLines`). */
  editorialHeadings: number;
  /** Editorial paragraph lines left out (`editorialLines`). */
  editorialDropped: number;
  /** The source's own verse numbers left out of the text (`originalVerseNumbers`). */
  originalVerseNumbers: number;
  /** Numbers with no text at the end of a chapter, left out (`dropTrailingEmptyVerses`). */
  droppedEmptyVerses: number;
  /** Words-of-Jesus markers left out or closed at a verse's end (`lenientRedLetters`). */
  redRepairs: number;
  /** Chapter descriptions (`cd`), read as section headings. */
  chapterDescriptions: number;
  /** Footnotes with no text, left out (`emptyNotes`). */
  emptyNotes: number;
  /** Headings after a book's last verse, read as its last paragraphs (`trailingHeadingsAsText`). */
  trailingHeadings: number;
  redLetterSpans: number;
  paragraphs: number;
  lines: number;
  /** Rows that stand for several verses (`ROM.16.23-24`). */
  groupedRows: string[];
  /** Verses the text numbers with no text, only a footnote (`Luke.17.36`). */
  emptyVerses: string[];
}

export const emptyUsfmReport = (): UsfmBookReport => ({
  verses: 0,
  psalmTitles: 0,
  acrostics: 0,
  bookHeadings: 0,
  sections: 0,
  parallels: 0,
  speakers: 0,
  notes: 0,
  titleNotes: 0,
  headingNotes: 0,
  droppedMarks: 0,
  headingsAsText: 0,
  acrosticLetters: 0,
  emptyHeadings: 0,
  leadingHeadings: 0,
  bookTitleNotes: 0,
  prologueParts: 0,
  editorialHeadings: 0,
  editorialDropped: 0,
  originalVerseNumbers: 0,
  droppedEmptyVerses: 0,
  redRepairs: 0,
  chapterDescriptions: 0,
  emptyNotes: 0,
  trailingHeadings: 0,
  redLetterSpans: 0,
  paragraphs: 0,
  lines: 0,
  groupedRows: [],
  emptyVerses: []
});

interface VerseNumber {
  start: number;
  startPart?: string;
  end: number;
  endPart?: string;
  label: string;
}

const VERSE_NUMBER = /^\s*((\d+)([ab])?(?:-(\d+)([ab])?)?)\s?/u;

interface Row {
  verse: StrongBibleJsonlVerse;
  markup: string;
  number: VerseNumber;
}

/** Reads one book's USFM into one markup verse per numbered row. */
export function readUsfmBook(
  usfm: string,
  book: number,
  options: UsfmReadOptions
): { verses: StrongBibleJsonlVerse[]; report: UsfmBookReport } {
  const bookId = BOOK_IDS[book - 1] ?? DEUTEROCANONICAL_BOOK_IDS[book];
  if (!bookId) throw new Error(`usfm-book-unknown:${book}`);
  const grouped = options.groupedVerses === true;
  const where = () => `${bookId}.${chapter}`;
  const report = emptyUsfmReport();
  const chapters: Row[][] = [];
  let rows: Row[] = [];
  let chapter = 0;
  /** The last verse read, and whether it stopped half way (`6a`). */
  let lastEnd = 0;
  let lastEndPart: string | undefined;
  let current: Row | undefined;
  /** A `\c` or `\v` whose number is the next text. */
  let awaiting: "c" | "v" | undefined;
  /** Milestones opened after a verse's text: they go before the next text. */
  let pendingOpen = "";
  let pendingHeadings: StrongBibleJsonlHeading[] = [];
  let block: "none" | "p" | "l" = "none";
  let lineGroup = 0;
  let line = 0;
  let lineLevel = "";
  let milestone = 0;
  let red = false;
  /** Words of Jesus closed for a paragraph, line or verse break, to open again. */
  let redSuspended = false;
  /** How many divine-name spans are open: one may nest in another (`\\nd \\+nd ʼElohim\\+nd*\\nd*`). */
  let divineNames = 0;
  let cellsInRow = 0;
  let note: { text: string; reading: boolean } | undefined;
  /** The marker that closes a span left out with its text (`x*`, `va*`). */
  let crossReference: string | undefined;
  let heading:
    | { type: string; kind: StrongBibleJsonlHeading["kind"]; text: string }
    | undefined;
  let skipText = false;
  /** Footnotes on the book's title, waiting for its first verse. */
  let bookTitleNotes = "";

  const emit = (markup: string) => {
    if (!current) throw new Error(`usfm-markup-before-verse:${where()}`);
    current.markup += markup;
  };
  const flushPending = () => {
    if (pendingOpen) emit(pendingOpen);
    pendingOpen = "";
    if (redSuspended) emit(RED_OPEN);
    redSuspended = false;
  };
  /** Closes the words of Jesus before a break; they open again after it. */
  const suspendRed = () => {
    if (!red || redSuspended) return;
    emit("</red>");
    redSuspended = true;
  };
  /**
   * A block that closes before any text was read in it (`\p` then `\q1`) is
   * not opened at all: its opening is still waiting in `pendingOpen`.
   */
  const cancelPending = (open: string) => {
    const at = pendingOpen.lastIndexOf(open);
    if (at < 0) return false;
    pendingOpen = pendingOpen.slice(0, at) + pendingOpen.slice(at + open.length);
    return true;
  };
  const closeParagraph = () => {
    if (block !== "p") return;
    if (!cancelPending("<p>")) emit("</p>");
    block = "none";
  };
  const closeLine = () => {
    if (block !== "l") return;
    if (!cancelPending(`<l level="${lineLevel}" sid="l${line}"/>`))
      emit(`<l eid="l${line}" level="${lineLevel}"/>`);
    block = "none";
  };
  const closeBlocks = () => {
    closeParagraph();
    closeLine();
    if (lineGroup && !cancelPending(`<lg sid="lg${lineGroup}"/>`))
      emit(`<lg eid="lg${lineGroup}"/>`);
    block = "none";
    lineGroup = 0;
  };
  const finishHeading = () => {
    if (!heading) return;
    const text = collapse(heading.text);
    if (!text && options.emptyHeadings === true) {
      // An empty `\d` (the edition keeps the title in the verse) or `\ms1`.
      if (heading.type === "psalm") report.psalmTitles -= 1;
      else if (heading.type === "majorSection") report.bookHeadings -= 1;
      report.emptyHeadings += 1;
      heading = undefined;
      return;
    }
    if (!text) throw new Error(`usfm-heading-empty:${where()}`);
    const open =
      heading.type === "psalm" || heading.type === "acrostic"
        ? `<title canonical="true" type="${heading.type}">`
        : heading.type === "unspecified"
          ? "<title>"
          : `<title type="${heading.type}">`;
    pendingHeadings.push({
      offset: 0,
      order: pendingHeadings.length,
      kind: heading.kind,
      type: heading.type,
      text,
      markup: `${open}${escapeText(text)}</title>`
    });
    heading = undefined;
  };
  /** Nothing of a paragraph, line or line group is still open after the row. */
  const rowIsClosed = () =>
    !red &&
    (block === "none" || pendingOpen.endsWith(block === "p" ? "<p>" : "/>")) &&
    current !== undefined;
  const finishChapter = () => {
    if (rows.length > 0) chapters.push(rows);
    rows = [];
  };
  const startVerse = (number: VerseNumber) => {
    if (!grouped) {
      if (number.start !== lastEnd + 1 || number.label !== String(number.start))
        throw new Error(`usfm-verse-order:${where()}.${number.label}`);
    } else {
      const continues =
        number.startPart === "b" && lastEndPart === "a" && number.start === lastEnd;
      if (!continues && number.start <= lastEnd) {
        // A row the translation moves back: it must start a paragraph, and
        // the row before it must have closed everything it opened.
        if (!rowIsClosed() || pendingOpen !== "<p>")
          throw new Error(`usfm-verse-moved-mid-paragraph:${where()}.${number.label}`);
      }
    }
    lastEnd = number.end;
    lastEndPart = number.endPart;
    if (current) suspendRed();
    const verse: StrongBibleJsonlVerse = {
      ref: `${bookId}.${chapter}.${number.start}`,
      version: options.sourceVersion,
      book,
      bookId,
      chapter,
      verse: number.start,
      text: "",
      ...(pendingHeadings.length > 0 ? { headings: pendingHeadings } : {})
    };
    pendingHeadings = [];
    current = { verse, markup: "", number };
    rows.push(current);
    flushPending();
    if (bookTitleNotes) emit(bookTitleNotes);
    bookTitleNotes = "";
  };

  const lines = options.editorialLines;
  let stripped = stripUsfmWords(usfm.replace(INTRODUCTION_LINE, ""));
  if (options.originalVerseNumbers)
    stripped = stripped.replace(
      new RegExp(`[ \\t]*(?:${options.originalVerseNumbers.source})`, "gu"),
      () => {
        report.originalVerseNumbers += 1;
        return "";
      }
    );
  if (lines?.trailing)
    stripped = stripped.replace(
      new RegExp(`[ \\t]*(${lines.trailing.source})[ \\t]*$`, "gmu"),
      (_, text: string) => {
        report.editorialHeadings += 1;
        return `\n\\s1 ${editorialHeading(text)}`;
      }
    );
  const read = stripped.replace(
    PARAGRAPH_LINE,
    (line, content: string) => {
      if (lines?.dropped?.test(content)) {
        report.editorialDropped += 1;
        return "";
      }
      if (lines?.heading?.test(content)) {
        report.editorialHeadings += 1;
        return `\\s1 ${editorialHeading(content)}`;
      }
      return line;
    }
  );
  for (const token of tokenize(read)) {
    if (token.text !== undefined) {
      let text = token.text;
      if (awaiting) {
        const match = VERSE_NUMBER.exec(text);
        if (!match || (awaiting === "c" && match[1] !== match[2]))
          throw new Error(`usfm-number-missing:${awaiting}:${where()}`);
        text = text.slice(match[0].length);
        if (awaiting === "c") {
          if (Number(match[2]) !== chapter + 1)
            throw new Error(`usfm-chapter-order:${where()}`);
          finishChapter();
          chapter += 1;
          lastEnd = 0;
          lastEndPart = undefined;
        } else {
          const start = Number(match[2]);
          const end = match[4] ? Number(match[4]) : start;
          if (end < start) throw new Error(`usfm-verse-range:${where()}.${match[1]}`);
          startVerse({
            start,
            end,
            label: match[1]!,
            ...(match[3] ? { startPart: match[3] } : {}),
            ...((match[4] ? match[5] : match[3]) ? { endPart: (match[4] ? match[5] : match[3])! } : {})
          });
        }
        awaiting = undefined;
      }
      if (skipText || crossReference) continue;
      if (divineNames > 0) text = text.toUpperCase();
      if (note) {
        if (note.reading) note.text += text;
        continue;
      }
      if (heading) {
        heading.text += text;
        continue;
      }
      if (!/\S/u.test(text)) {
        if (current) emit(" ");
        continue;
      }
      if (!current && chapter === 0 && options.leadingTextAsHeading === true) {
        report.prologueParts += 1;
        continue;
      }
      if (!current && options.leadingTextAsHeading === true && !grouped) {
        heading = { type: "unspecified", kind: "pericope", text };
        report.sections += 1;
        report.leadingHeadings += 1;
        continue;
      }
      if (!current) {
        if (!grouped) throw new Error(`usfm-text-before-verse:${where()}`);
        // Text before a chapter's first verse belongs to it (the bracket that
        // opens John 8 in the GNT); a lone asterisk (CEV Job 12 and 40) is a
        // mark of the file, not text.
        if (text.trim() === "*") report.droppedMarks += 1;
        else pendingOpen += escapeText(text);
        continue;
      }
      flushPending();
      emit(escapeText(text));
      continue;
    }
    // A character marker nested in another (`\\+nd`, `\\+wj`) reads as the marker itself.
    const marker = token.marker!.replace(/^\+/u, "");
    if (awaiting) throw new Error(`usfm-number-missing:${awaiting}:${where()}`);
    if (crossReference) {
      if (marker === crossReference) crossReference = undefined;
      continue;
    }
    if (marker === "nd" || marker === "nd*") {
      divineNames += marker === "nd" ? 1 : -1;
      if (divineNames < 0) throw new Error(`usfm-nd-unbalanced:${where()}`);
      continue;
    }
    if (note) {
      if (marker === "f*") {
        const text = collapse(note.text);
        if (!text && options.emptyNotes === true) {
          report.emptyNotes += 1;
          note = undefined;
          continue;
        }
        if (!text) throw new Error(`usfm-note-empty:${where()}`);
        const markup = `<note placement="foot" type="translation">${escapeText(text)}</note>`;
        if (heading) {
          // Headings carry no notes: with grouped verses (API.Bible's texts,
          // where the GNT keeps the Hebrew title of a Psalm in a note on its
          // heading) the note goes to the verse that follows; otherwise it is
          // left out.
          if (grouped) {
            pendingOpen += markup;
            report.headingNotes += 1;
          } else report.titleNotes += 1;
        } else if (!current && chapter === 0 && options.leadingTextAsHeading === true) {
          // A note on the book's title (« Dans la plupart des éditions des
          // LXX... »): it goes to the first verse.
          bookTitleNotes += markup;
          report.bookTitleNotes += 1;
        } else if (!current && grouped) {
          // A note before a chapter's first verse (1 Samuel 13:1, which the
          // GNT leaves out) goes to that verse.
          pendingOpen += markup;
          report.notes += 1;
        } else {
          emit(markup);
          report.notes += 1;
        }
        note = undefined;
      } else if (marker === "fr") note.reading = false;
      else if (NOTE_TEXT.has(marker)) note.reading = true;
      else if (
        !PLAIN_SPANS.has(marker.replace(/\*$/u, "")) &&
        !NOTE_SPANS.has(marker.replace(/\*$/u, ""))
      )
        throw new Error(`usfm-note-marker:${marker}:${where()}`);
      continue;
    }
    skipText = false;
    if (marker === "f") {
      note = { text: "", reading: false };
      continue;
    }
    if (SKIPPED_SPANS[marker]) {
      crossReference = SKIPPED_SPANS[marker];
      continue;
    }
    if (PLAIN_SPANS.has(marker.replace(/\*$/u, ""))) continue;
    if (CELLS.test(marker.replace(/\*$/u, ""))) {
      if (marker.endsWith("*")) continue;
      // Cells after the first are set apart by a dash: the row reads as a line.
      if (cellsInRow > 0 && current) {
        flushPending();
        emit(" – ");
      }
      cellsInRow += 1;
      continue;
    }
    if (marker === "wj" || marker === "wj*") {
      if (heading) throw new Error(`usfm-red-in-heading:${where()}`);
      const opening = marker === "wj";
      if (opening === red && options.lenientRedLetters === true) {
        report.redRepairs += 1;
        continue;
      }
      if (opening === red) throw new Error(`usfm-red-unbalanced:${where()}`);
      if (opening) {
        flushPending();
        report.redLetterSpans += 1;
        emit(RED_OPEN);
      } else if (redSuspended) redSuspended = false;
      else emit("</red>");
      red = opening;
      continue;
    }
    if (marker === "nb") continue;
    if (marker === "v" && heading && grouped && collapse(heading.text) === "") {
      // A heading line that starts with a verse number is the verse's own
      // text (GNT Ezra 10:23 « Levites: », a label of the list): a paragraph.
      heading = undefined;
      if (current) suspendRed();
      closeBlocks();
      pendingOpen += "<p>";
      block = "p";
      report.paragraphs += 1;
      report.headingsAsText += 1;
    }
    // Every other marker ends the heading being read.
    finishHeading();
    if (BOOK_LINES.has(marker)) {
      skipText = true;
      continue;
    }
    if (marker === "qa") {
      skipText = true;
      report.acrosticLetters += 1;
      continue;
    }
    if (marker === "c") {
      if (red && options.lenientRedLetters === true && current) {
        // Words of Jesus the file never closes: they end with the chapter.
        if (redSuspended) redSuspended = false;
        else emit("</red>");
        red = false;
        report.redRepairs += 1;
      }
      if (red) throw new Error(`usfm-red-across-chapter:${where()}`);
      if (chapter === 0 && options.leadingTextAsHeading === true) {
        report.prologueParts += pendingHeadings.length;
        pendingHeadings = [];
        block = "none";
        lineGroup = 0;
      }
      if (current) closeBlocks();
      pendingOpen = "";
      current = undefined;
      awaiting = "c";
      continue;
    }
    if (marker === "v") {
      if (chapter === 0) throw new Error(`usfm-verse-before-chapter:${bookId}`);
      awaiting = "v";
      continue;
    }
    // With grouped verses, an `s3` is a label of a list (GNT Ezra 10 « Temple
    // guards: »), often in the middle of a verse: it is read as its text.
    if (PARAGRAPHS.has(marker) || (grouped && marker === "s3")) {
      if (marker === "s3") report.headingsAsText += 1;
      if (current) suspendRed();
      closeBlocks();
      pendingOpen += "<p>";
      block = "p";
      cellsInRow = 0;
      report.paragraphs += 1;
      continue;
    }
    const level = LINES[marker];
    if (level) {
      if (current) suspendRed();
      closeParagraph();
      closeLine();
      if (!lineGroup) {
        lineGroup = ++milestone;
        pendingOpen += `<lg sid="lg${lineGroup}"/>`;
      }
      line = ++milestone;
      lineLevel = level;
      pendingOpen += `<l level="${lineLevel}" sid="l${line}"/>`;
      block = "l";
      report.lines += 1;
      continue;
    }
    if (marker === "b") {
      if (current) suspendRed();
      closeBlocks();
      continue;
    }
    if (marker === "d") {
      const acrostic = book === 19 && chapter === 119;
      heading = { type: acrostic ? "acrostic" : "psalm", kind: "heading", text: "" };
      if (acrostic) report.acrostics += 1;
      else report.psalmTitles += 1;
      continue;
    }
    if (SECTIONS.has(marker)) {
      heading = { type: "unspecified", kind: "pericope", text: "" };
      report.sections += 1;
      continue;
    }
    if (marker === "cd") {
      // A chapter's description (OpenVertaling's summaries): a heading of its first verse.
      heading = { type: "unspecified", kind: "pericope", text: "" };
      report.chapterDescriptions += 1;
      continue;
    }
    if (PARALLELS.has(marker)) {
      heading = { type: "parallel", kind: "parallel", text: "" };
      report.parallels += 1;
      continue;
    }
    if (MAJOR_SECTIONS.has(marker)) {
      heading = { type: "majorSection", kind: "pericope", text: "" };
      report.bookHeadings += 1;
      continue;
    }
    if (marker === "sp") {
      heading = { type: "speaker", kind: "heading", text: "" };
      report.speakers += 1;
      continue;
    }
    throw new Error(`usfm-marker-unsupported:${marker}:${where()}`);
  }
  finishHeading();
  if (awaiting || note || crossReference || divineNames > 0)
    throw new Error(`usfm-book-unfinished:${bookId}`);
  if (red) throw new Error(`usfm-red-unclosed:${bookId}`);
  if (current) closeBlocks();
  if (pendingHeadings.length > 0 && options.trailingHeadingsAsText === true && current) {
    for (const trailing of pendingHeadings) {
      if (trailing.kind === "parallel") continue;
      emit(`<p>${escapeText(trailing.text)}</p>`);
      report.trailingHeadings += 1;
    }
    pendingHeadings = [];
  }
  if (pendingHeadings.length > 0) throw new Error(`usfm-heading-trailing:${bookId}`);
  finishChapter();

  const result: StrongBibleJsonlVerse[] = [];
  for (const chapterRows of chapters) {
    const rows = orderRows(chapterRows, grouped);
    while (
      options.dropTrailingEmptyVerses &&
      rows.length > 1 &&
      visibleText(normalizeVerseMarkup(rows[rows.length - 1]!.markup)) === "" &&
      !rows[rows.length - 1]!.verse.headings?.length
    ) {
      rows.pop();
      report.droppedEmptyVerses += 1;
    }
    for (const row of rows) {
      const text = normalizeVerseMarkup(row.markup);
      // A number the edition keeps with no text, a footnote saying why
      // (Luke 17:36, Romans 16:25): kept, as the file gives it.
      if (visibleText(text) === "") report.emptyVerses.push(row.verse.ref);
      if (row.number.end !== row.number.start || row.number.startPart)
        report.groupedRows.push(`${row.verse.ref}-${row.number.end}`);
      report.verses += 1;
      result.push({ ...row.verse, text });
    }
  }
  return { verses: result, report };
}

/**
 * The rows of a chapter in numeric order. Two halves of one verse moved apart
 * (Zechariah 4:10a and 4:10b) become one row, `a` first; any other repeated
 * number fails, as does a paragraph left unbalanced by the moves.
 */
function orderRows(rows: Row[], grouped: boolean): Row[] {
  const moved = rows.some(
    (row, index) => index > 0 && row.number.start < rows[index - 1]!.number.start
  );
  const byNumber = new Map<number, Row[]>();
  for (const row of rows) byNumber.set(row.number.start, [...(byNumber.get(row.number.start) ?? []), row]);
  const ordered: Row[] = [];
  for (const start of [...byNumber.keys()].sort((left, right) => left - right)) {
    const parts = byNumber.get(start)!;
    if (parts.length === 1) {
      ordered.push(parts[0]!);
      continue;
    }
    const labels = parts.map((part) => part.number.startPart ?? part.number.endPart);
    if (!grouped || parts.length !== 2 || new Set(labels).size !== 2 || labels.some((label) => !label))
      throw new Error(`usfm-verse-repeated:${parts[0]!.verse.ref}`);
    parts.sort((left, right) =>
      (left.number.startPart ?? left.number.endPart)!.localeCompare(
        (right.number.startPart ?? right.number.endPart)!
      )
    );
    const [first, second] = parts as [Row, Row];
    ordered.push({
      verse: {
        ...first.verse,
        ...(first.verse.headings || second.verse.headings
          ? { headings: [...(first.verse.headings ?? []), ...(second.verse.headings ?? [])].map((heading, order) => ({ ...heading, order })) }
          : {})
      },
      markup: first.markup + second.markup,
      number: { ...first.number, end: Math.max(first.number.end, second.number.end), label: `${first.number.label}+${second.number.label}` }
    });
  }
  if (moved) {
    let depth = 0;
    for (const row of ordered) {
      for (const tag of row.markup.match(/<\/?p>/gu) ?? []) {
        depth += tag === "<p>" ? 1 : -1;
        if (depth < 0 || depth > 1)
          throw new Error(`usfm-moved-rows-unbalanced:${row.verse.ref}`);
      }
    }
    if (depth !== 0) throw new Error(`usfm-moved-rows-unbalanced:${ordered[0]!.verse.ref}`);
  }
  return ordered;
}

/** The text a reader sees: markup and notes removed, entities decoded. */
export const visibleText = (markup: string) =>
  markup
    .replace(/<note\b[\s\S]*?<\/note>/gu, "")
    .replace(/<[^>]*>/gu, "")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&amp;/gu, "&")
    .trim();

/**
 * One space between words wherever the lines of the file broke, none at either
 * end of the verse; the text of notes is left as it is.
 */
export function normalizeVerseMarkup(markup: string): string {
  const tokens = markup.match(/<[^>]*>|[^<]+/gu) ?? [];
  let inNote = 0;
  let lastWasSpace = true;
  const out: string[] = [];
  for (const token of tokens) {
    if (token.startsWith("<")) {
      if (/^<note\b/u.test(token)) inNote += 1;
      else if (token === "</note>") inNote -= 1;
      out.push(token);
      continue;
    }
    if (inNote > 0) {
      out.push(token);
      continue;
    }
    let text = token.replace(/\s+/gu, " ");
    if (lastWasSpace) text = text.replace(/^ /u, "");
    if (text !== "") lastWasSpace = text.endsWith(" ");
    out.push(text);
  }
  // No space at the end of the verse, wherever the last text token is.
  for (let index = out.length - 1; index >= 0; index--) {
    const token = out[index]!;
    if (token.startsWith("<")) {
      if (token === "</note>") {
        // Skip back over the note.
        while (index > 0 && !/^<note\b/u.test(out[index]!)) index--;
      }
      continue;
    }
    const trimmed = token.replace(/ +$/u, "");
    out[index] = trimmed;
    if (trimmed !== "") break;
  }
  return out.join("");
}

/**
 * The canonical Bible of these verses, as the Strong Bibles compile theirs
 * (`compileStrongBibleMobilePublication`) but with no Strong sidecar: layout
 * events in source order, the tags still open at each verse as its
 * `startTags`, reset at every chapter. `sourceSha256` names what it was read
 * from.
 */
export function buildUsfmCanonicalBible(options: {
  versionId: string;
  sourceVersion: string;
  verses: readonly StrongBibleJsonlVerse[];
  sourceSha256: string;
}): CanonicalBiblePublication {
  const { versionId, verses } = options;
  const canonical: CanonicalBiblePublication["verses"] = {};
  let active: CanonicalBibleActiveTag[] = [];
  let activeChapter = "";
  let noteCount = 0;
  let headingCount = 0;
  for (const verse of verses) {
    const parsed = parseStrongBibleMarkup(verse.text);
    if (parsed.occurrences.length > 0)
      throw new Error(`usfm-strong-word-left:${verse.ref}`);
    const layout = [...parsed.layout, ...parsed.runs]
      .sort((left, right) => left.order - right.order)
      .map((event) => ({
        offset: event.offset,
        order: event.order,
        type: event.type,
        tag: event.tag,
        ...(Object.keys(event.attributes).length > 0
          ? { attributes: event.attributes }
          : {})
      }));
    const chapterKey = `${verse.book}:${verse.chapter}`;
    if (chapterKey !== activeChapter) {
      active = [];
      activeChapter = chapterKey;
    }
    const headings = verse.headings ?? [];
    ((canonical[verse.book] ??= {})[verse.chapter] ??= {})[verse.verse] = {
      text: parsed.canonicalText,
      startTags: active.map((tag) => ({
        ...tag,
        ...(tag.attributes ? { attributes: { ...tag.attributes } } : {})
      })),
      layout,
      notes: parsed.notes.map(({ offset, order, kind, markup }) => ({
        offset,
        order,
        kind,
        markup
      })),
      headings
    };
    active = applyPresentationEvents(active, layout);
    noteCount += parsed.notes.length;
    headingCount += headings.length;
  }
  const textSha256 = hashCanonicalBibleVerses(canonical);
  const publication: CanonicalBiblePublication = {
    format: "bible-strong-canonical-bible",
    schemaVersion: CANONICAL_BIBLE_SCHEMA_VERSION,
    applicationVersionId: versionId,
    datasetId: `ordinary-bible-${versionId.toLowerCase()}`,
    sourceVersion: options.sourceVersion,
    textRevision: buildCanonicalBibleTextRevision(versionId, textSha256),
    textSha256,
    sourceSha256: options.sourceSha256,
    verseCount: verses.length,
    noteCount,
    headingCount,
    verses: canonical
  };
  verifyCanonicalBiblePublication(publication);
  return publication;
}

/** Adds a book's report to the Bible's. */
export function addUsfmReport(total: UsfmBookReport, book: UsfmBookReport) {
  for (const key of Object.keys(total) as Array<keyof UsfmBookReport>) {
    if (key === "emptyVerses" || key === "groupedRows") total[key].push(...book[key]);
    else total[key] += book[key];
  }
}
