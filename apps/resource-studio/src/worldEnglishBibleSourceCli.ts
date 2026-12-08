import { readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_R2_BUCKET,
  downloadR2Object,
  uploadR2Source
} from "./r2ArtifactSources.js";
import {
  buildWebCanonicalBible,
  readWebBible,
  readWebSource,
  sha256Hex,
  WEB_ARCHIVE_URL,
  WEB_EXPECTED_COUNTS,
  WEB_SOURCE_PATH,
  WEB_SOURCE_VERSION,
  WEB_USFM_BOOKS,
  webBookFile,
  type WebSource
} from "./worldEnglishBibleSource.js";
import {
  ORDINARY_BIBLE_SOURCES_PATH,
  readOrdinaryBibleSources
} from "./wordsOfJesusSources.js";

const FILE_NAME = "bible-web.json";
const BUILT_DIR = "outputs/bible-sources/web";
const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

/**
 * The World English Bible from eBible.org's USFM archive. The archive is
 * downloaded and unpacked by hand into a folder kept outside the repository;
 * this command records the hashes of its books, builds the canonical source,
 * uploads it to R2 and points the source configuration at it.
 */
export async function runWebSourceCli(argv: readonly string[]) {
  const [command, ...rest] = argv;
  const option = (name: string) => {
    const index = rest.indexOf(name);
    return index === -1 ? undefined : rest[index + 1];
  };
  const root = repositoryRoot;
  const bucket = process.env.RESOURCE_R2_BUCKET?.trim() || DEFAULT_R2_BUCKET;
  const usfmDir = option("--usfm");
  switch (command) {
    case "record": {
      const archive = option("--archive");
      const fetchedOn = option("--fetched-on");
      const edition = option("--edition");
      if (!usfmDir || !archive || !fetchedOn || !edition)
        throw new Error("web-record-options");
      const files = readdirSync(usfmDir);
      const books: Record<string, string> = {};
      for (const code of WEB_USFM_BOOKS)
        books[code] = sha256Hex(
          await readFile(path.join(usfmDir, webBookFile(files, code)))
        );
      const source: WebSource = {
        schemaVersion: 1,
        archive: WEB_ARCHIVE_URL,
        archiveSha256: sha256Hex(await readFile(archive)),
        edition,
        fetchedOn,
        books
      };
      await writeFile(
        path.join(root, WEB_SOURCE_PATH),
        `${JSON.stringify(source, null, 2)}\n`
      );
      console.log(`${Object.keys(books).length} books recorded`);
      return;
    }
    case "build": {
      if (!usfmDir) throw new Error("web-usfm-required");
      console.log(JSON.stringify(await build(root, usfmDir), null, 2));
      return;
    }
    case "upload": {
      if (!usfmDir) throw new Error("web-usfm-required");
      const built = await build(root, usfmDir);
      const location = await uploadR2Source({
        bucket,
        filePath: built.filePath,
        fileName: FILE_NAME,
        contentType: "application/json"
      });
      if (location !== builtLocation(built.sha256, bucket))
        throw new Error("web-upload-mismatch");
      console.log(location);
      return;
    }
    case "adopt": {
      const sha256 = option("--sha256");
      if (!sha256 || !/^[0-9a-f]{64}$/u.test(sha256))
        throw new Error("web-sha256-required");
      const location = builtLocation(sha256, bucket);
      const workDir = await mkdtemp(path.join(tmpdir(), "web-adopt-"));
      try {
        // Proves the object reads back with this hash before it is adopted.
        await downloadR2Object(location, path.join(workDir, FILE_NAME));
      } finally {
        await rm(workDir, { recursive: true, force: true });
      }
      const sources = await readOrdinaryBibleSources(root);
      sources.bibles.WEB = { text: { sourceUrl: location, entry: FILE_NAME } };
      sources.bibles = Object.fromEntries(
        Object.entries(sources.bibles).sort(([left], [right]) =>
          left.localeCompare(right)
        )
      );
      await writeFile(
        path.join(root, ORDINARY_BIBLE_SOURCES_PATH),
        `${JSON.stringify(sources, null, 2)}\n`
      );
      console.log(`WEB now reads ${location}`);
      return;
    }
    default:
      console.log(
        "usage: web-source <record --usfm dir --archive zip --fetched-on YYYY-MM-DD --edition text | build --usfm dir | upload --usfm dir | adopt --sha256 hex>\n" +
          `reviewed record: ${WEB_SOURCE_PATH}`
      );
  }
}

const builtLocation = (sha256: string, bucket: string) =>
  `r2://${bucket}/sources/${sha256}/${FILE_NAME}`;

async function build(root: string, usfmDir: string) {
  const source = await readWebSource(root);
  const files = readdirSync(usfmDir);
  const { verses, report } = readWebBible({
    source,
    expected: WEB_EXPECTED_COUNTS,
    readBook: (code) =>
      readFileSync(path.join(usfmDir, webBookFile(files, code)), "utf8")
  });
  const publication = buildWebCanonicalBible(
    verses,
    sha256Hex(JSON.stringify(source.books))
  );
  const serialized = JSON.stringify(publication);
  const sha256 = sha256Hex(serialized);
  const dir = path.join(root, BUILT_DIR, sha256);
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, FILE_NAME);
  await writeFile(filePath, serialized);
  return {
    filePath,
    sha256,
    bytes: Buffer.byteLength(serialized),
    textRevision: publication.textRevision,
    verseCount: publication.verseCount,
    noteCount: publication.noteCount,
    headingCount: publication.headingCount,
    ...report
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runWebSourceCli(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
