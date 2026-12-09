import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Bibles read through API.Bible (American Bible Society's licensed texts and
 * others the key reads). Each chapter is downloaded as API.Bible's JSON, whose
 * nodes carry the USFM markers of the publisher's file; the chapter is turned
 * back into USFM and read by the same reader as the World English Bible.
 *
 * API.Bible's terms ask for every file to be downloaded again each month. The
 * repository is public: the reviewed record holds hashes and the publisher's
 * notice, never Bible text, and never the key.
 */
export const API_BIBLE_ORIGIN = "https://rest.api.bible/v1";
export const API_BIBLE_KEY_ENV = "API_BIBLE_KEY";
export const API_BIBLE_SOURCES_DIR = "config/api-bible-sources";

export const sha256Hex = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");

/** One chapter as kept on disk: API.Bible's content without its request meta. */
export interface ApiBibleChapter {
  id: string;
  bookId: string;
  number: string;
  content: ApiBibleNode[];
}

export interface ApiBibleNode {
  type: "tag" | "text";
  name?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  items?: ApiBibleNode[];
}

export interface ApiBibleSource {
  schemaVersion: 1;
  versionId: string;
  bibleId: string;
  abbreviation: string;
  name: string;
  /** The publisher's notice as API.Bible gives it, tags removed. */
  copyright: string;
  /** API.Bible's `updatedAt` for the Bible when it was downloaded. */
  updatedAt: string;
  fetchedOn: string;
  /** SHA-256 of each book's chapters (`chapterContentHash` joined), by USFM code, in order. */
  books: Record<string, string>;
}

export const apiBibleSourcePath = (versionId: string) =>
  `${API_BIBLE_SOURCES_DIR}/${versionId.toLowerCase()}.json`;

export async function readApiBibleSource(
  root: string,
  versionId: string
): Promise<ApiBibleSource> {
  const source = JSON.parse(
    await readFile(path.join(root, apiBibleSourcePath(versionId)), "utf8")
  ) as ApiBibleSource;
  if (source.schemaVersion !== 1 || source.versionId !== versionId)
    throw new Error(`api-bible-source-invalid:${versionId}`);
  return source;
}

/** The hash of what a chapter says, independent of how the file was written. */
export const chapterContentHash = (chapter: ApiBibleChapter) =>
  sha256Hex(JSON.stringify(chapter.content));

export const bookContentHash = (chapters: readonly ApiBibleChapter[]) =>
  sha256Hex(chapters.map(chapterContentHash).join("\n"));

// --- From API.Bible's JSON back to USFM -------------------------------------------

/** Note parts: written as a marker, never closed, as USFM files write them. */
const NOTE_PARTS = new Set(["fr", "ft", "fq", "fqa", "fk", "fl", "fv", "fp", "xo", "xt", "xq", "xk", "xta", "xdc", "xot", "xnt"]); // prettier-ignore

const attr = (node: ApiBibleNode, name: string) => {
  const value = node.attrs?.[name];
  return typeof value === "string" ? value : undefined;
};

/**
 * The USFM of one chapter: `\c` and its number, then every paragraph on its
 * own line. A verse's number is written as API.Bible gives it, a range such as
 * `23-24` included.
 */
export function chapterToUsfm(chapter: ApiBibleChapter): string {
  const out: string[] = [`\\c ${Number(chapter.number)}\n`];
  // A number the chapter already gave (the GNT's shorter ending of Mark,
  // numbered 9 and 10 again after verse 20) starts an appendix: it stays with
  // the last verse, its numbers are not written and its headings become
  // paragraphs, as the printed page sets it after the text.
  const seen = new Set<number>();
  let appendix = false;
  let headingsSinceVerse: number[] = [];
  const walk = (node: ApiBibleNode, inNote: boolean) => {
    if (node.type === "text") {
      out.push(node.text ?? "");
      return;
    }
    const style = attr(node, "style");
    const children = (nested: boolean) => {
      for (const item of node.items ?? []) walk(item, nested);
    };
    switch (node.name) {
      case "para":
        if (!style) throw new Error(`api-bible-para-unstyled:${chapter.id}`);
        if (/^(?:s\d?|r|ms\d?)$/u.test(style)) headingsSinceVerse.push(out.length);
        out.push(appendix && /^(?:s\d?|r|ms\d?)$/u.test(style) ? "\n\\p " : `\n\\${style} `);
        children(false);
        return;
      case "verse": {
        const number = attr(node, "number");
        if (!number) throw new Error(`api-bible-verse-unnumbered:${chapter.id}`);
        const start = Number(/^\d+/u.exec(number)?.[0]);
        if (!appendix && seen.has(start) && !/[ab]/u.test(number)) {
          appendix = true;
          for (const index of headingsSinceVerse) out[index] = "\n\\p ";
        }
        headingsSinceVerse = [];
        if (appendix) return;
        seen.add(start);
        out.push(`\\v ${number} `);
        return;
      }
      case "verse-span":
      case "ref":
      case "table":
        children(inNote);
        return;
      // An optional line break in a heading: the words around it keep their spaces.
      case "optbreak":
        return;
      case "row":
        out.push(`\n\\tr `);
        children(false);
        return;
      case "cell":
        if (!style) throw new Error(`api-bible-cell-unstyled:${chapter.id}`);
        out.push(`\\${style} `);
        children(false);
        return;
      case "note":
        if (style !== "f" && style !== "x" && style !== "fe")
          throw new Error(`api-bible-note-style:${style}:${chapter.id}`);
        out.push(`\\${style} + `);
        children(true);
        out.push(`\\${style}*`);
        return;
      case "char":
        if (!style) throw new Error(`api-bible-char-unstyled:${chapter.id}`);
        if (inNote && NOTE_PARTS.has(style)) {
          out.push(`\\${style} `);
          children(true);
          return;
        }
        out.push(`\\${style} `);
        children(inNote);
        out.push(`\\${style}*`);
        return;
      default:
        throw new Error(`api-bible-node-unknown:${node.name}:${chapter.id}`);
    }
  };
  for (const node of chapter.content) walk(node, false);
  return `${out.join("")}\n`;
}

/** Chapters API.Bible lists that hold no verses: a book's introduction. */
export const isTextChapter = (id: string) => !/\.intro$/u.test(id);

// --- Downloading ----------------------------------------------------------------

export type ApiBibleFetch = (url: string, init: { headers: Record<string, string> }) => Promise<Response>;

/**
 * Reads one API.Bible path, waiting and trying again on 429 and server errors
 * (1,000 requests per 10 s per key). The key never appears in an error.
 */
export async function apiBibleGet<T>(
  key: string,
  route: string,
  fetcher: ApiBibleFetch = fetch
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetcher(`${API_BIBLE_ORIGIN}${route}`, {
      headers: { "api-key": key }
    });
    if (response.ok) return (await response.json()) as T;
    if ((response.status === 429 || response.status >= 500) && attempt < 6) {
      await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
      continue;
    }
    throw new Error(`api-bible-http-${response.status}:${route}`);
  }
}

export const CHAPTER_QUERY =
  "content-type=json&include-notes=true&include-titles=true&include-chapter-numbers=false&include-verse-numbers=true&include-verse-spans=true";

export const stripTags = (html: string) =>
  html.replace(/<[^>]*>/gu, " ").replace(/\s+/gu, " ").trim();

/**
 * The `org` verses API.Bible gives for each row of a chapter, by the row's
 * first number (`ROM.16.23-ROM.16.24` → 23 → `ROM.16.23`, `ROM.16.24`). The
 * two halves of a verse the text moves apart share their number.
 */
export function chapterRowOrgIds(chapter: ApiBibleChapter): Map<number, string[]> {
  const rows = new Map<number, string[]>();
  const walk = (node: ApiBibleNode) => {
    if (node.type !== "tag") return;
    if (node.name === "verse-span") {
      const verseId = attr(node, "verseId") ?? "";
      const match = /^[0-9A-Z]{3}\.\d+\.(\d+)[ab]?(?:-|$)/u.exec(verseId);
      if (!match) throw new Error(`api-bible-verse-id:${verseId}`);
      const org = node.attrs?.verseOrgIds;
      if (!Array.isArray(org)) throw new Error(`api-bible-org-ids:${verseId}`);
      const number = Number(match[1]);
      const known = rows.get(number) ?? [];
      for (const id of org as string[]) if (!known.includes(id)) known.push(id);
      rows.set(number, known);
    }
    for (const item of node.items ?? []) walk(item);
  };
  for (const node of chapter.content) walk(node);
  return rows;
}
