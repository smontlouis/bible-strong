import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  buildCanonicalBibleTextRevision,
  CANONICAL_BIBLE_SCHEMA_VERSION,
  hashCanonicalBibleVerses,
  type CanonicalBibleLayoutEvent,
  type CanonicalBiblePublication,
  type CanonicalBibleVerse
} from "./strongBibleMobilePublication.js";
import type { StrongBibleJsonlHeading } from "./strongBibleSqlite.js";
import { hashVerseText } from "./wordsOfJesus.js";

/**
 * The King James Française read from its translator's site, one page per
 * chapter (`GEN_001.html`), into a canonical Bible shaped like the KJV's: the
 * words the translation adds in italics, psalm titles and Psalm 119 acrostics
 * as headings, paragraph marks as `p` milestones, the subscriptions of the
 * epistles at the end of their last verse.
 *
 * The repository is public: the reviewed record holds page hashes and the
 * corrected characters, never Bible text.
 */
export const KJF_SITE_SOURCE_PATH = "config/king-james-francaise-source.json";
export const KJF_SITE = "https://www.kingjamesfrancaise.net/kjftext/";

/** Book page prefixes of the site, in canonical order (1 = Genesis). */
export const KJF_SITE_BOOKS = [
  "GEN", "EXOD", "LEV", "NUM", "DEUT", "JOSH", "JUDG", "RUTH", "SAM1", "SAM2",
  "KGS1", "KGS2", "CHR1", "CHR2", "EZRA", "NEH", "ESTH", "JOB", "PS", "PROV",
  "ECCL", "SONG", "ISA", "JER", "LAM", "EZEK", "DAN", "HOS", "JOEL", "AMOS",
  "OBAD", "JONAH", "MIC", "NAH", "HAB", "ZEPH", "HAG", "ZECH", "MAL", "MATT",
  "MARK", "LUKE", "JOHN", "ACTS", "ROM", "COR1", "COR2", "GAL", "EPH", "PHIL",
  "COL", "THESS1", "THESS2", "TIM1", "TIM2", "TITUS", "PHLM", "HEB", "JAS",
  "PET1", "PET2", "JOHN1", "JOHN2", "JOHN3", "JUDE", "REV"
] as const; // prettier-ignore

/**
 * A misprinted character of the site, fixed before anything else is read
 * from the verse: `from` at `offset` (UTF-16) becomes `to`. `expect` hashes the
 * verse as the page gives it.
 */
export interface KjfCorrection {
  /** `book-chapter-verse`. */
  ref: string;
  offset: number;
  from: string;
  to: string;
  expect: string;
  evidence: string;
}

export interface KjfSiteSource {
  schemaVersion: 1;
  site: typeof KJF_SITE;
  /** What the pages print of their edition. */
  edition: string;
  fetchedOn: string;
  /** SHA-256 of every page, by page name, in canonical order. */
  pages: Record<string, string>;
  corrections: KjfCorrection[];
}

export async function readKjfSiteSource(root: string): Promise<KjfSiteSource> {
  return JSON.parse(
    await readFile(path.join(root, KJF_SITE_SOURCE_PATH), "utf8")
  ) as KjfSiteSource;
}

export const sha256Hex = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");

/** Page name of a chapter: `PS_119`. */
export const kjfPageName = (book: number, chapter: number) => {
  const prefix = KJF_SITE_BOOKS[book - 1];
  if (!prefix) throw new Error(`kjf-book-unknown:${book}`);
  return `${prefix}_${String(chapter).padStart(3, "0")}`;
};

export const parseKjfPageName = (page: string) => {
  const match = /^([A-Z0-9]+?)_(\d{3})$/u.exec(page);
  const book = match ? KJF_SITE_BOOKS.indexOf(match[1] as never) + 1 : 0;
  if (!match || book === 0 || Number(match[2]) === 0)
    throw new Error(`kjf-page-invalid:${page}`);
  return { book, chapter: Number(match[2]) };
};

// --- Page reading -------------------------------------------------------------

/** Text of a cell with the spans of its italics, in UTF-16 units. */
export interface KjfCell {
  text: string;
  italics: Array<[number, number]>;
  /** `<i>` the page never closes, or opens again before closing: read as roman. */
  droppedItalics: number;
}

export interface KjfPage {
  /** The psalm title: an unnumbered row before the first verse. */
  title?: string;
  /** The subscription of an epistle: an unnumbered row after the last verse. */
  colophon?: KjfCell;
  verses: Array<{ number: number; cell: KjfCell; english: string }>;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0"
};

const decodeEntities = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/giu, (_, name: string) => {
    if (name.startsWith("#x") || name.startsWith("#X"))
      return String.fromCodePoint(parseInt(name.slice(2), 16));
    if (name.startsWith("#"))
      return String.fromCodePoint(Number(name.slice(1)));
    const character = ENTITIES[name];
    if (character === undefined) throw new Error(`kjf-entity-unknown:${name}`);
    return character;
  });

const WHITESPACE = /[\s\u00a0]/u;
const WHITESPACES = /[\s\u00a0]+/u;

/**
 * Reads one cell: `<i>` (the words the translation adds) become spans, `<br>` a
 * space, runs of white space one space, with no space at either end. `<em>`
 * only wraps a whole title or subscription and is dropped. An `<i>` the page
 * never closes, or opens again before closing it, is read as roman rather than
 * stretched to the end of the verse. Any other tag fails.
 */
export function readKjfCell(fragment: string): KjfCell {
  let raw = "";
  const marks: Array<[number, number]> = [];
  let open: number | undefined;
  let droppedItalics = 0;
  for (const token of fragment.split(/(<[^>]*>)/u)) {
    if (!token.startsWith("<")) {
      raw += decodeEntities(token);
      continue;
    }
    const tag = token.toLowerCase().replace(/\s+/gu, "");
    if (tag === "<i>") {
      if (open !== undefined) droppedItalics += 1;
      open = raw.length;
    } else if (tag === "</i>") {
      if (open === undefined) throw new Error("kjf-italic-unopened");
      if (raw.length > open) marks.push([open, raw.length]);
      open = undefined;
    } else if (tag === "<br>" || tag === "<br/>") raw += " ";
    else if (tag !== "<em>" && tag !== "</em>")
      throw new Error(`kjf-tag-unsupported:${token}`);
  }
  if (open !== undefined) droppedItalics += 1;
  // Collapses white space; `at[i]` is where raw offset i lands in the text.
  let text = "";
  const at: number[] = [];
  let pendingSpace = false;
  for (const character of raw) {
    const units = character.length;
    if (WHITESPACE.test(character)) {
      for (let unit = 0; unit < units; unit++) at.push(text.length);
      if (text.length > 0) pendingSpace = true;
      continue;
    }
    if (pendingSpace) text += " ";
    pendingSpace = false;
    for (let unit = 0; unit < units; unit++) at.push(text.length + unit);
    text += character;
  }
  at.push(text.length);
  const italics: Array<[number, number]> = [];
  for (const [start, end] of marks) {
    let from = at[start]!;
    // A span that opens on white space starts at the next word.
    while (from < text.length && text[from] === " ") from += 1;
    let to = Math.min(at[end]!, text.length);
    while (to > from && text[to - 1] === " ") to -= 1;
    // Round trip: the span reads as the italic words of the cell.
    const words = raw
      .slice(start, end)
      .split(WHITESPACES)
      .filter(Boolean)
      .join(" ");
    if (text.slice(from, to) !== words) throw new Error("kjf-italic-misplaced");
    if (to > from) italics.push([from, to]);
  }
  return { text, italics, droppedItalics };
}

/** Text of a cell without its markup, white space collapsed. */
const plainText = (fragment: string) =>
  decodeEntities(
    fragment.replace(/<br\s*\/?>/giu, " ").replace(/<[^>]*>/gu, "")
  )
    .split(WHITESPACES)
    .filter(Boolean)
    .join(" ");

const ROW =
  /<tr>\s*<td class="text_fr">([\s\S]*?)<\/td>\s*<td class="text_en">([\s\S]*?)<\/td>\s*<\/tr>/gu;
const NUMBERED = /^\s*<b>(\d+)<\/b>(?:&nbsp;|\s)*([\s\S]*)$/u;

/**
 * Reads one chapter page: rows of a French and an English cell. The verse
 * number opens each cell in bold and must be the same on both sides.
 */
export function parseKjfPage(html: string, page: string): KjfPage {
  const start = html.indexOf("<table oncopy");
  if (start < 0) throw new Error(`kjf-page-table-missing:${page}`);
  const result: KjfPage = { verses: [] };
  for (const [, french, english] of html.slice(start).matchAll(ROW)) {
    if (french!.includes("<h4>")) continue;
    const verse = NUMBERED.exec(french!);
    if (!verse) {
      const cell = readKjfCell(french!);
      if (result.verses.length > 0) {
        if (result.colophon) throw new Error(`kjf-page-rows-after:${page}`);
        result.colophon = cell;
      } else {
        if (result.title !== undefined)
          throw new Error(`kjf-page-titles:${page}`);
        result.title = cell.text;
      }
      continue;
    }
    if (result.colophon) throw new Error(`kjf-page-verse-after-row:${page}`);
    const englishVerse = NUMBERED.exec(english!);
    if (englishVerse?.[1] !== verse[1])
      throw new Error(`kjf-page-numbers-differ:${page}:${verse[1]}`);
    const number = Number(verse[1]);
    if (number !== result.verses.length + 1)
      throw new Error(`kjf-page-verse-order:${page}:${number}`);
    const cell = readKjfCell(verse[2]!);
    if (cell.text === "")
      throw new Error(`kjf-page-verse-empty:${page}:${number}`);
    result.verses.push({
      number,
      cell,
      english: plainText(englishVerse[2]!)
    });
  }
  if (result.verses.length === 0) throw new Error(`kjf-page-empty:${page}`);
  return result;
}

// --- Building -----------------------------------------------------------------

/** Replaces `length` units at `offset` and moves the italics after it. */
export function editKjfCell(
  cell: KjfCell,
  offset: number,
  length: number,
  insert: string
): KjfCell {
  const end = offset + length;
  if (offset < 0 || end > cell.text.length)
    throw new Error("kjf-edit-out-of-range");
  const delta = insert.length - length;
  const italics = cell.italics.map(([start, stop]): [number, number] => {
    if (stop <= offset) return [start, stop];
    if (start >= end) return [start + delta, stop + delta];
    if (start <= offset && stop >= end) return [start, stop + delta];
    throw new Error("kjf-edit-crosses-italic");
  });
  return {
    text: cell.text.slice(0, offset) + insert + cell.text.slice(end),
    italics: italics.filter(([start, stop]) => stop > start),
    droppedItalics: cell.droppedItalics
  };
}

/** A paragraph mark opening a verse, with or without its space. */
const PARAGRAPH = /^\u00b6 ?/u;
const ACROSTIC = /^([\u05d0-\u05ea] \([A-Z]+\)\.) /u;
/** Characters a published verse must not keep. */
const MISPRINTS = /[\u00b6\u00b8`\u0114]/u;

const escapeMarkup = (text: string) =>
  text
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");

const titleHeading = (
  type: "psalm" | "acrostic",
  text: string,
  order: number
): StrongBibleJsonlHeading => ({
  offset: 0,
  order,
  kind: "heading",
  type,
  text,
  markup: `<title canonical="true" type="${type}">${escapeMarkup(text)}</title>`
});

export interface KjfExpectedCounts {
  verses: number;
  psalmTitles: number;
  acrostics: number;
  colophons: number;
}

/** The KJV source has the same verses, psalm titles and acrostics. */
export const KJF_EXPECTED_COUNTS: KjfExpectedCounts = {
  verses: 31102,
  psalmTitles: 116,
  acrostics: 22,
  colophons: 14
};

export interface KjfBuildReport {
  verseCount: number;
  psalmTitles: number;
  acrostics: number;
  colophons: string[];
  paragraphs: number;
  corrections: number;
  droppedItalics: number;
}

/**
 * The canonical KJF from its pages, read in the order of `source.pages`.
 * Fails on a page whose hash is not the recorded one, on a correction that no
 * longer finds its character, and on any misprint left in a verse.
 */
export function buildKjfCanonicalBible(options: {
  source: KjfSiteSource;
  readPage: (page: string) => string;
  /** Counts the whole Bible must reach; the KJV's are `KJF_EXPECTED_COUNTS`. */
  expected?: KjfExpectedCounts;
}): { publication: CanonicalBiblePublication; report: KjfBuildReport } {
  const { source } = options;
  const corrections = new Map<string, KjfCorrection[]>();
  for (const correction of source.corrections)
    corrections.set(correction.ref, [
      ...(corrections.get(correction.ref) ?? []),
      correction
    ]);
  const applied = new Set<KjfCorrection>();
  const verses: CanonicalBiblePublication["verses"] = {};
  const report: KjfBuildReport = {
    verseCount: 0,
    psalmTitles: 0,
    acrostics: 0,
    colophons: [],
    paragraphs: 0,
    corrections: 0,
    droppedItalics: 0
  };
  const lastChapterOfBook = new Map<number, number>();
  for (const page of Object.keys(source.pages)) {
    const { book, chapter } = parseKjfPageName(page);
    lastChapterOfBook.set(
      book,
      Math.max(lastChapterOfBook.get(book) ?? 0, chapter)
    );
  }
  for (const [page, expected] of Object.entries(source.pages)) {
    const html = options.readPage(page);
    if (sha256Hex(html) !== expected)
      throw new Error(`kjf-page-mismatch:${page}`);
    const { book, chapter } = parseKjfPageName(page);
    const parsed = parseKjfPage(html, page);
    const chapterVerses: Record<string, CanonicalBibleVerse> = {};
    for (const [index, { number, cell: pageCell }] of parsed.verses.entries()) {
      const ref = `${book}-${chapter}-${number}`;
      let cell = pageCell;
      const fixes = [...(corrections.get(ref) ?? [])].sort(
        (left, right) => right.offset - left.offset
      );
      for (const fix of fixes) {
        if (hashVerseText(pageCell.text) !== fix.expect)
          throw new Error(`kjf-correction-drift:${ref}`);
        if (
          cell.text.slice(fix.offset, fix.offset + fix.from.length) !== fix.from
        )
          throw new Error(`kjf-correction-missing:${ref}:${fix.offset}`);
        cell = editKjfCell(cell, fix.offset, fix.from.length, fix.to);
        applied.add(fix);
      }
      const headings: StrongBibleJsonlHeading[] = [];
      if (number === 1 && parsed.title !== undefined) {
        headings.push(titleHeading("psalm", parsed.title, headings.length));
        report.psalmTitles += 1;
      }
      const acrostic =
        book === 19 && chapter === 119 ? ACROSTIC.exec(cell.text) : null;
      if (acrostic) {
        headings.push(titleHeading("acrostic", acrostic[1]!, headings.length));
        cell = editKjfCell(cell, 0, acrostic[0].length, "");
        report.acrostics += 1;
      }
      let order = headings.length;
      const layout: CanonicalBibleLayoutEvent[] = [];
      const paragraph = PARAGRAPH.exec(cell.text);
      if (paragraph) {
        cell = editKjfCell(cell, 0, paragraph[0].length, "");
        layout.push(
          { offset: 0, order: order++, type: "open", tag: "p" },
          { offset: 0, order: order++, type: "close", tag: "p" }
        );
        report.paragraphs += 1;
      }
      if (index === parsed.verses.length - 1 && parsed.colophon) {
        if (lastChapterOfBook.get(book) !== chapter)
          throw new Error(`kjf-colophon-not-last:${page}`);
        let colophon = parsed.colophon;
        const mark = PARAGRAPH.exec(colophon.text);
        if (mark) colophon = editKjfCell(colophon, 0, mark[0].length, "");
        const shift = cell.text.length + 1;
        cell = {
          droppedItalics: cell.droppedItalics + colophon.droppedItalics,
          text: `${cell.text} ${colophon.text}`,
          italics: [
            ...cell.italics,
            ...colophon.italics.map(([start, end]): [number, number] => [
              start + shift,
              end + shift
            ])
          ]
        };
        report.colophons.push(ref);
      }
      if (MISPRINTS.test(cell.text))
        throw new Error(`kjf-misprint-left:${ref}`);
      report.droppedItalics += cell.droppedItalics;
      for (const [start, end] of cell.italics)
        layout.push(
          {
            offset: start,
            order: order++,
            type: "open",
            tag: "i",
            attributes: { type: "added", "data-osis-tag": "transChange" }
          },
          { offset: end, order: order++, type: "close", tag: "i" }
        );
      chapterVerses[number] = {
        text: cell.text,
        startTags: [],
        layout,
        notes: [],
        headings
      };
      report.verseCount += 1;
    }
    (verses[book] ??= {})[chapter] = chapterVerses;
  }
  const unused = source.corrections.filter((fix) => !applied.has(fix));
  if (unused.length > 0)
    throw new Error(
      `kjf-correction-unused:${unused.map((fix) => fix.ref).join(",")}`
    );
  report.corrections = applied.size;
  if (options.expected) {
    const found = {
      verses: report.verseCount,
      psalmTitles: report.psalmTitles,
      acrostics: report.acrostics,
      colophons: report.colophons.length
    };
    for (const [name, count] of Object.entries(options.expected))
      if (found[name as keyof typeof found] !== count)
        throw new Error(
          `kjf-count-mismatch:${name}:${found[name as keyof typeof found]}`
        );
  }
  const textSha256 = hashCanonicalBibleVerses(verses);
  const publication: CanonicalBiblePublication = {
    format: "bible-strong-canonical-bible",
    schemaVersion: CANONICAL_BIBLE_SCHEMA_VERSION,
    applicationVersionId: "KJF",
    datasetId: "ordinary-bible-kjf",
    sourceVersion: KJF_SITE,
    textRevision: buildCanonicalBibleTextRevision("KJF", textSha256),
    textSha256,
    sourceSha256: sha256Hex(JSON.stringify(source.pages)),
    verseCount: report.verseCount,
    noteCount: 0,
    headingCount: report.psalmTitles + report.acrostics,
    verses
  };
  return { publication, report };
}
