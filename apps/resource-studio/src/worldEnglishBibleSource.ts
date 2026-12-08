import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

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

/** Paragraph markers: each opens a `<p>`. */
const PARAGRAPHS = new Set(["p", "m", "pi1", "mi", "li1"]);
/** Poetry line markers: each opens an `<l>` of its level. */
const LINES = new Set(["q1", "q2"]);
/** Book identification and titles, read as nothing. */
const BOOK_LINES = new Set([
  "id", "ide", "h", "toc1", "toc2", "toc3", "mt1", "mt2", "mt3", "cl"
]); // prettier-ignore
/** Character markers whose words are kept as plain text. */
const PLAIN_SPANS = new Set(["qs", "bk", "+wh", "wh"]);
/** Footnote markers: `fr` (the reference) is dropped, the others are read. */
const NOTE_TEXT = new Set(["ft", "fq", "fqa"]);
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

export interface WebBookReport {
  verses: number;
  psalmTitles: number;
  acrostics: number;
  bookHeadings: number;
  speakers: number;
  notes: number;
  /** Footnotes on a Psalm title, left out: titles carry no notes. */
  titleNotes: number;
  redLetterSpans: number;
  paragraphs: number;
  lines: number;
  /** Verses the edition numbers with no text, only a footnote (`Luke.17.36`). */
  emptyVerses: string[];
}

/**
 * Reads one book's USFM into one markup verse per numbered verse. Fails on a
 * marker it does not know, so that a new edition cannot drop text unseen.
 */
export function readWebBook(
  usfm: string,
  book: number
): { verses: StrongBibleJsonlVerse[]; report: WebBookReport } {
  const bookId = BOOK_IDS[book - 1];
  if (!bookId) throw new Error(`web-book-unknown:${book}`);
  const where = () => `${bookId}.${chapter}`;
  const report: WebBookReport = {
    verses: 0,
    psalmTitles: 0,
    acrostics: 0,
    bookHeadings: 0,
    speakers: 0,
    notes: 0,
    titleNotes: 0,
    redLetterSpans: 0,
    paragraphs: 0,
    lines: 0,
    emptyVerses: []
  };
  const verses: Array<{ verse: StrongBibleJsonlVerse; markup: string }> = [];
  let chapter = 0;
  let verseNumber = 0;
  let current: { verse: StrongBibleJsonlVerse; markup: string } | undefined;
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
  let note: { text: string; reading: boolean } | undefined;
  let crossReference = false;
  let heading:
    | { type: string; kind: StrongBibleJsonlHeading["kind"]; text: string }
    | undefined;
  let skipText = false;

  const emit = (markup: string) => {
    if (!current) throw new Error(`web-markup-before-verse:${where()}`);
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
    if (!text) throw new Error(`web-heading-empty:${where()}`);
    const open =
      heading.type === "psalm" || heading.type === "acrostic"
        ? `<title canonical="true" type="${heading.type}">`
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
  const startVerse = (number: number) => {
    if (number !== verseNumber + 1)
      throw new Error(`web-verse-order:${where()}.${number}`);
    verseNumber = number;
    if (current) suspendRed();
    const verse: StrongBibleJsonlVerse = {
      ref: `${bookId}.${chapter}.${number}`,
      version: WEB_SOURCE_VERSION,
      book,
      bookId,
      chapter,
      verse: number,
      text: "",
      ...(pendingHeadings.length > 0 ? { headings: pendingHeadings } : {})
    };
    pendingHeadings = [];
    current = { verse, markup: "" };
    verses.push(current);
    report.verses += 1;
    flushPending();
  };

  for (const token of tokenize(stripUsfmWords(usfm))) {
    if (token.text !== undefined) {
      let text = token.text;
      if (awaiting) {
        const number = /^\s*(\d+)\s?/u.exec(text);
        if (!number) throw new Error(`web-number-missing:${awaiting}:${where()}`);
        text = text.slice(number[0].length);
        if (awaiting === "c") {
          if (Number(number[1]) !== chapter + 1)
            throw new Error(`web-chapter-order:${where()}`);
          chapter += 1;
          verseNumber = 0;
        } else startVerse(Number(number[1]));
        awaiting = undefined;
      }
      if (skipText || crossReference) continue;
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
      if (!current) throw new Error(`web-text-before-verse:${where()}`);
      flushPending();
      emit(escapeText(text));
      continue;
    }
    const marker = token.marker!;
    if (awaiting) throw new Error(`web-number-missing:${awaiting}:${where()}`);
    if (crossReference) {
      if (marker === "x*") crossReference = false;
      continue;
    }
    if (note) {
      if (marker === "f*") {
        const text = collapse(note.text);
        if (!text) throw new Error(`web-note-empty:${where()}`);
        // A note on a title has no verse to go to: titles carry no notes.
        if (heading) report.titleNotes += 1;
        else {
          emit(
            `<note placement="foot" type="translation">${escapeText(text)}</note>`
          );
          report.notes += 1;
        }
        note = undefined;
      } else if (marker === "fr") note.reading = false;
      else if (NOTE_TEXT.has(marker)) note.reading = true;
      else if (!PLAIN_SPANS.has(marker.replace(/\*$/u, "")))
        throw new Error(`web-note-marker:${marker}:${where()}`);
      continue;
    }
    skipText = false;
    if (marker === "f") {
      note = { text: "", reading: false };
      continue;
    }
    if (marker === "x") {
      crossReference = true;
      continue;
    }
    if (PLAIN_SPANS.has(marker.replace(/\*$/u, ""))) continue;
    if (marker === "wj" || marker === "wj*") {
      if (heading) throw new Error(`web-red-in-heading:${where()}`);
      const opening = marker === "wj";
      if (opening === red) throw new Error(`web-red-unbalanced:${where()}`);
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
    // Every other marker ends the title being read.
    finishHeading();
    if (BOOK_LINES.has(marker)) {
      skipText = true;
      continue;
    }
    if (marker === "c") {
      if (red) throw new Error(`web-red-across-chapter:${where()}`);
      if (current) closeBlocks();
      pendingOpen = "";
      current = undefined;
      awaiting = "c";
      continue;
    }
    if (marker === "v") {
      if (chapter === 0) throw new Error(`web-verse-before-chapter:${bookId}`);
      awaiting = "v";
      continue;
    }
    if (PARAGRAPHS.has(marker)) {
      if (current) suspendRed();
      closeBlocks();
      pendingOpen += "<p>";
      block = "p";
      report.paragraphs += 1;
      continue;
    }
    if (LINES.has(marker)) {
      if (current) suspendRed();
      closeParagraph();
      closeLine();
      if (!lineGroup) {
        lineGroup = ++milestone;
        pendingOpen += `<lg sid="lg${lineGroup}"/>`;
      }
      line = ++milestone;
      lineLevel = marker.slice(1);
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
    if (marker === "ms1") {
      heading = { type: "majorSection", kind: "pericope", text: "" };
      report.bookHeadings += 1;
      continue;
    }
    if (marker === "sp") {
      heading = { type: "speaker", kind: "heading", text: "" };
      report.speakers += 1;
      continue;
    }
    throw new Error(`web-marker-unsupported:${marker}:${where()}`);
  }
  finishHeading();
  if (awaiting || note || crossReference)
    throw new Error(`web-book-unfinished:${bookId}`);
  if (red) throw new Error(`web-red-unclosed:${bookId}`);
  if (current) closeBlocks();
  if (pendingHeadings.length > 0) throw new Error(`web-heading-trailing:${bookId}`);

  const result: StrongBibleJsonlVerse[] = [];
  for (const entry of verses) {
    const text = normalizeVerseMarkup(entry.markup);
    // A number the edition keeps with no text, a footnote saying why
    // (Luke 17:36, Romans 16:25): kept, as the file gives it.
    if (visibleText(text) === "") report.emptyVerses.push(entry.verse.ref);
    result.push({ ...entry.verse, text });
  }
  return { verses: result, report };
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

export type WebBuildReport = Omit<WebBookReport, "emptyVerses"> & {
  emptyVerses: string[];
};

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
  const report: WebBuildReport = {
    verses: 0,
    psalmTitles: 0,
    acrostics: 0,
    bookHeadings: 0,
    speakers: 0,
    notes: 0,
    titleNotes: 0,
    redLetterSpans: 0,
    paragraphs: 0,
    lines: 0,
    emptyVerses: []
  };
  const verses: StrongBibleJsonlVerse[] = [];
  for (const [index, code] of WEB_USFM_BOOKS.entries()) {
    const usfm = options.readBook(code);
    if (sha256Hex(usfm) !== options.source.books[code])
      throw new Error(`web-book-mismatch:${code}`);
    const book = readWebBook(usfm, index + 1);
    verses.push(...book.verses);
    for (const key of Object.keys(report) as Array<keyof WebBuildReport>) {
      if (key === "emptyVerses") report.emptyVerses.push(...book.report.emptyVerses);
      else report[key] += book.report[key];
    }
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

/**
 * The canonical Bible of these verses, as the Strong Bibles compile theirs
 * (`compileStrongBibleMobilePublication`) but with no Strong sidecar: layout
 * events in source order, the tags still open at each verse as its
 * `startTags`, reset at every chapter. `sourceSha256` names what it was read
 * from.
 */
export function buildWebCanonicalBible(
  verses: readonly StrongBibleJsonlVerse[],
  sourceSha256: string
): CanonicalBiblePublication {
  const canonical: CanonicalBiblePublication["verses"] = {};
  let active: CanonicalBibleActiveTag[] = [];
  let activeChapter = "";
  let noteCount = 0;
  let headingCount = 0;
  for (const verse of verses) {
    const parsed = parseStrongBibleMarkup(verse.text);
    if (parsed.occurrences.length > 0)
      throw new Error(`web-strong-word-left:${verse.ref}`);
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
    applicationVersionId: "WEB",
    datasetId: "ordinary-bible-web",
    sourceVersion: WEB_SOURCE_VERSION,
    textRevision: buildCanonicalBibleTextRevision("WEB", textSha256),
    textSha256,
    sourceSha256,
    verseCount: verses.length,
    noteCount,
    headingCount,
    verses: canonical
  };
  verifyCanonicalBiblePublication(publication);
  return publication;
}
