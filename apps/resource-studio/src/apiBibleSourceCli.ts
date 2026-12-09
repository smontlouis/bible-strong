import { readdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";


import {
  API_BIBLE_KEY_ENV,
  apiBibleGet,
  apiBibleSourcePath,
  bookContentHash,
  CHAPTER_QUERY,
  chapterRowOrgIds,
  chapterToUsfm,
  readApiBibleSource,
  sha256Hex,
  isTextChapter,
  stripTags,
  type ApiBibleChapter,
  type ApiBibleSource
} from "./apiBibleSource.js";
import {
  DEFAULT_R2_BUCKET,
  downloadR2Object,
  uploadR2Source
} from "./r2ArtifactSources.js";
import {
  addUsfmReport,
  buildUsfmCanonicalBible,
  emptyUsfmReport,
  readUsfmBook
} from "./usfmBibleReader.js";
import { WEB_USFM_BOOKS } from "./worldEnglishBibleSource.js";
import {
  ORDINARY_BIBLE_SOURCES_PATH,
  readOrdinaryBibleSources
} from "./wordsOfJesusSources.js";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

interface BookListing {
  id: string;
  chapters: Array<{ id: string; number: string }>;
}

/**
 * `download` saves every chapter of a Bible as API.Bible serves it, one JSON
 * file per chapter, in a folder kept outside the repository. `record` writes
 * the reviewed record of what was downloaded. The key is read from
 * `API_BIBLE_KEY`, never from an argument.
 */
export async function runApiBibleSourceCli(argv: readonly string[]) {
  const [command, ...rest] = argv;
  const option = (name: string) => {
    const index = rest.indexOf(name);
    return index === -1 ? undefined : rest[index + 1];
  };
  const versionId = option("--version");
  const dir = option("--dir");
  switch (command) {
    case "download": {
      const bibleId = option("--bible");
      if (!versionId || !bibleId || !dir) throw new Error("api-bible-download-options");
      const key = apiKey();
      const books = (
        await apiBibleGet<{ data: BookListing[] }>(
          key,
          `/bibles/${bibleId}/books?include-chapters=true`
        )
      ).data;
      await mkdir(dir, { recursive: true });
      const bible = (
        await apiBibleGet<{ data: Record<string, unknown> }>(key, `/bibles/${bibleId}`)
      ).data;
      await writeFile(
        path.join(dir, "bible.json"),
        `${JSON.stringify({ ...bible, books: books.map((book) => book.id) }, null, 2)}\n`
      );
      const chapterIds = books.flatMap((book) =>
        book.chapters.map((chapter) => chapter.id).filter(isTextChapter)
      );
      let done = 0;
      const queue = [...chapterIds];
      const worker = async () => {
        for (let id = queue.shift(); id; id = queue.shift()) {
          const data = (
            await apiBibleGet<{ data: ApiBibleChapter }>(
              key,
              `/bibles/${bibleId}/chapters/${id}?${CHAPTER_QUERY}`
            )
          ).data;
          const chapter: ApiBibleChapter = {
            id: data.id,
            bookId: data.bookId,
            number: data.number,
            content: data.content
          };
          const file = path.join(dir, `${id}.json`);
          await writeFile(`${file}.tmp`, JSON.stringify(chapter));
          await rename(`${file}.tmp`, file);
          done += 1;
          if (done % 100 === 0) console.error(`${done}/${chapterIds.length}`);
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      console.log(`${versionId}: ${chapterIds.length} chapters in ${books.length} books`);
      return;
    }
    case "record": {
      const fetchedOn = option("--fetched-on");
      if (!versionId || !dir || !fetchedOn) throw new Error("api-bible-record-options");
      const bible = JSON.parse(await readFile(path.join(dir, "bible.json"), "utf8")) as {
        id: string;
        abbreviation: string;
        name: string;
        copyright: string;
        updatedAt: string;
        books: string[];
      };
      const files = readdirSync(dir);
      const books: Record<string, string> = {};
      for (const code of bible.books)
        books[code] = bookContentHash(await readBookChapters(dir, code, files));
      const source: ApiBibleSource = {
        schemaVersion: 1,
        versionId,
        bibleId: bible.id,
        abbreviation: bible.abbreviation,
        name: bible.name,
        copyright: stripTags(bible.copyright),
        updatedAt: bible.updatedAt,
        fetchedOn,
        books
      };
      const target = path.join(repositoryRoot, apiBibleSourcePath(versionId));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, `${JSON.stringify(source, null, 2)}\n`);
      console.log(`${Object.keys(books).length} books recorded in ${apiBibleSourcePath(versionId)}`);
      return;
    }
    case "rows": {
      if (!versionId || !dir) throw new Error("api-bible-rows-options");
      const rows = await apiRows(versionId, dir);
      const target = path.join(dir, "..", `${versionId}.rows.json`);
      await writeFile(target, `${JSON.stringify(rows)}\n`);
      console.log(`${rows.rows.length} rows written to ${target}`);
      return;
    }
    case "build": {
      if (!versionId || !dir) throw new Error("api-bible-build-options");
      console.log(JSON.stringify(await build(versionId, dir), null, 2));
      return;
    }
    case "upload": {
      if (!versionId || !dir) throw new Error("api-bible-upload-options");
      const built = await build(versionId, dir);
      const location = await uploadR2Source({
        bucket: bucket(),
        filePath: built.filePath,
        fileName: fileName(versionId),
        contentType: "application/json"
      });
      if (location !== builtLocation(versionId, built.sha256))
        throw new Error("api-bible-upload-mismatch");
      console.log(location);
      return;
    }
    case "adopt": {
      const sha256 = option("--sha256");
      if (!versionId || !sha256 || !/^[0-9a-f]{64}$/u.test(sha256))
        throw new Error("api-bible-adopt-options");
      const location = builtLocation(versionId, sha256);
      const workDir = await mkdtemp(path.join(tmpdir(), "api-bible-adopt-"));
      try {
        // Proves the object reads back with this hash before it is adopted.
        await downloadR2Object(location, path.join(workDir, fileName(versionId)));
      } finally {
        await rm(workDir, { recursive: true, force: true });
      }
      const sources = await readOrdinaryBibleSources(repositoryRoot);
      sources.bibles[versionId] = {
        text: { sourceUrl: location, entry: fileName(versionId) }
      };
      sources.bibles = Object.fromEntries(
        Object.entries(sources.bibles).sort(([left], [right]) =>
          left.localeCompare(right)
        )
      );
      await writeFile(
        path.join(repositoryRoot, ORDINARY_BIBLE_SOURCES_PATH),
        `${JSON.stringify(sources, null, 2)}\n`
      );
      console.log(`${versionId} now reads ${location}`);
      return;
    }
    default:
      console.log(
        "usage: api-bible-source <download --version V --bible id --dir d | record --version V --dir d --fetched-on YYYY-MM-DD | build|upload --version V --dir d | adopt --version V --sha256 hex | rows --version V --dir d>\n" +
          `key: ${API_BIBLE_KEY_ENV}`
      );
  }
}

const fileName = (versionId: string) => `bible-${versionId.toLowerCase()}.json`;
const bucket = () => process.env.RESOURCE_R2_BUCKET?.trim() || DEFAULT_R2_BUCKET;
const builtLocation = (versionId: string, sha256: string) =>
  `r2://${bucket()}/sources/${sha256}/${fileName(versionId)}`;
const BUILT_DIR = "outputs/bible-sources";

/** Every book's chapters, checked against the reviewed record. */
async function recordedBooks(versionId: string, dir: string) {
  const source = await readApiBibleSource(repositoryRoot, versionId);
  const codes = Object.keys(source.books);
  if (codes.join(",") !== WEB_USFM_BOOKS.join(","))
    throw new Error(`api-bible-record-books:${versionId}`);
  const files = readdirSync(dir);
  const books: Array<{ code: string; book: number; chapters: ApiBibleChapter[] }> = [];
  for (const [index, code] of codes.entries()) {
    const chapters = await readBookChapters(dir, code, files);
    if (bookContentHash(chapters) !== source.books[code])
      throw new Error(`api-bible-book-mismatch:${versionId}:${code}`);
    books.push({ code, book: index + 1, chapters });
  }
  return { source, books };
}

async function build(versionId: string, dir: string) {
  const { source, books } = await recordedBooks(versionId, dir);
  const report = emptyUsfmReport();
  const verses = [];
  for (const { book, chapters } of books) {
    const read = readUsfmBook(chapters.map(chapterToUsfm).join(""), book, {
      sourceVersion: source.bibleId,
      groupedVerses: true
    });
    verses.push(...read.verses);
    addUsfmReport(report, read.report);
  }
  const publication = buildUsfmCanonicalBible({
    versionId,
    sourceVersion: source.bibleId,
    verses,
    sourceSha256: sha256Hex(JSON.stringify(source.books))
  });
  const serialized = JSON.stringify(publication);
  const sha256 = sha256Hex(serialized);
  const outDir = path.join(repositoryRoot, BUILT_DIR, versionId.toLowerCase(), sha256);
  await mkdir(outDir, { recursive: true });
  const filePath = path.join(outDir, fileName(versionId));
  await writeFile(filePath, serialized);
  const { groupedRows, emptyVerses, ...counts } = report;
  return {
    filePath,
    sha256,
    bytes: Buffer.byteLength(serialized),
    textRevision: publication.textRevision,
    verseCount: publication.verseCount,
    noteCount: publication.noteCount,
    headingCount: publication.headingCount,
    ...counts,
    groupedRows: groupedRows.length,
    emptyVerses
  };
}

interface RowRef {
  book: number;
  chapter: number;
  verse: number;
}

const parseOrgId = (id: string): RowRef => {
  const match = /^([0-9A-Z]{3})\.(\d+)\.(\d+)$/u.exec(id);
  const book = match ? WEB_USFM_BOOKS.indexOf(match[1] as (typeof WEB_USFM_BOOKS)[number]) + 1 : 0;
  if (!match || book === 0) throw new Error(`api-bible-org-id:${id}`);
  return { book, chapter: Number(match[2]), verse: Number(match[3]) };
};

/** Each row of the text with the org verses API.Bible gives it. */
async function apiRows(versionId: string, dir: string) {
  const { books } = await recordedBooks(versionId, dir);
  const rows: Array<{ ref: RowRef; org: RowRef[] }> = [];
  const lastRows: Record<string, number> = {};
  for (const { book, chapters } of books)
    for (const chapter of chapters) {
      const number = Number(chapter.number);
      const byRow = chapterRowOrgIds(chapter);
      const starts = [...byRow.keys()].sort((left, right) => left - right);
      lastRows[`${book}-${number}`] = starts[starts.length - 1] ?? 0;
      for (const start of starts)
        rows.push({
          ref: { book, chapter: number, verse: start },
          org: byRow.get(start)!.map(parseOrgId)
        });
    }
  return { rows, lastRows };
}

const apiKey = () => {
  const key = process.env[API_BIBLE_KEY_ENV]?.trim();
  if (!key) throw new Error(`api-bible-key-missing:${API_BIBLE_KEY_ENV}`);
  return key;
};

/** A book's chapters in order: `JHN.1.json` … `JHN.21.json`. */
export async function readBookChapters(
  dir: string,
  code: string,
  files: readonly string[] = readdirSync(dir)
): Promise<ApiBibleChapter[]> {
  const pattern = new RegExp(`^${code}\\.(\\d+)\\.json$`, "u");
  const numbered = files
    .map((file) => ({ file, match: pattern.exec(file) }))
    .filter((entry) => entry.match)
    .map((entry) => ({ file: entry.file, number: Number(entry.match![1]) }))
    .sort((left, right) => left.number - right.number);
  if (numbered.length === 0) throw new Error(`api-bible-book-missing:${code}`);
  numbered.forEach((entry, index) => {
    if (entry.number !== index + 1) throw new Error(`api-bible-chapter-gap:${code}.${index + 1}`);
  });
  return Promise.all(
    numbered.map(
      async (entry) =>
        JSON.parse(await readFile(path.join(dir, entry.file), "utf8")) as ApiBibleChapter
    )
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runApiBibleSourceCli(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
