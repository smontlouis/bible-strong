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
import { DRA_BIBLE } from "./douayRheimsSource.js";
import {
  BLIVRE_BIBLE,
  LUTH1912_BIBLE,
  RIV1927_BIBLE,
  RV1909_BIBLE,
  SV1917_BIBLE
} from "./ebibleBibles.js";
import {
  buildEbibleCanonicalBible,
  ebibleArchiveUrl,
  ebibleBookFile,
  readEbibleUsfmBible,
  readEbibleUsfmSource,
  sha256Hex,
  type EbibleUsfmBible,
  type EbibleUsfmSource
} from "./ebibleUsfmSource.js";
import { NCL_BIBLE } from "./neoCramponLibreSource.js";
import {
  ORDINARY_BIBLE_SOURCES_PATH,
  readOrdinaryBibleSources
} from "./wordsOfJesusSources.js";

/** The Bibles read from eBible.org's USFM archives, by the name the command takes. */
export const EBIBLE_USFM_BIBLES: Readonly<Record<string, EbibleUsfmBible>> = {
  ncl: NCL_BIBLE,
  dra: DRA_BIBLE,
  luth1912: LUTH1912_BIBLE,
  riv1927: RIV1927_BIBLE,
  sv1917: SV1917_BIBLE,
  blivre: BLIVRE_BIBLE,
  rv1909: RV1909_BIBLE
};

const fileName = (bible: EbibleUsfmBible) =>
  `bible-${bible.versionId.toLowerCase()}.json`;
const builtDir = (bible: EbibleUsfmBible) =>
  `outputs/bible-sources/${bible.versionId.toLowerCase()}`;
const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

/**
 * A Bible from eBible.org's USFM archive (`ncl`, `dra`, `luth1912`…). The archive is downloaded and unpacked
 * by hand into a folder kept outside the repository; this command records the hashes of its
 * books, builds the canonical source, uploads it to R2 and points the source configuration at it.
 */
export async function runEbibleUsfmSourceCli(argv: readonly string[]) {
  const [name, command, ...rest] = argv;
  const bible = name ? EBIBLE_USFM_BIBLES[name] : undefined;
  if (!bible) {
    console.log(
      `usage: ebible-usfm-source <${Object.keys(EBIBLE_USFM_BIBLES).join("|")}> <record --usfm dir --archive zip --fetched-on YYYY-MM-DD --edition text | build --usfm dir | upload --usfm dir | adopt --sha256 hex>`
    );
    return;
  }
  const FILE_NAME = fileName(bible);
  const tag = `ebible-${bible.ebibleId}`;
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
        throw new Error(`${tag}-record-options`);
      const files = readdirSync(usfmDir);
      const books: Record<string, string> = {};
      for (const code of bible.books)
        books[code] = sha256Hex(
          await readFile(path.join(usfmDir, ebibleBookFile(bible, files, code)))
        );
      const source: EbibleUsfmSource = {
        schemaVersion: 1,
        archive: ebibleArchiveUrl(bible),
        archiveSha256: sha256Hex(await readFile(archive)),
        edition,
        fetchedOn,
        books
      };
      await writeFile(
        path.join(root, bible.sourcePath),
        `${JSON.stringify(source, null, 2)}\n`
      );
      console.log(`${Object.keys(books).length} books recorded`);
      return;
    }
    case "build": {
      if (!usfmDir) throw new Error(`${tag}-usfm-required`);
      console.log(JSON.stringify(await build(bible, root, usfmDir), null, 2));
      return;
    }
    case "upload": {
      if (!usfmDir) throw new Error(`${tag}-usfm-required`);
      const built = await build(bible, root, usfmDir);
      const location = await uploadR2Source({
        bucket,
        filePath: built.filePath,
        fileName: FILE_NAME,
        contentType: "application/json"
      });
      if (location !== builtLocation(bible, built.sha256, bucket))
        throw new Error(`${tag}-upload-mismatch`);
      console.log(location);
      return;
    }
    case "adopt": {
      const sha256 = option("--sha256");
      if (!sha256 || !/^[0-9a-f]{64}$/u.test(sha256))
        throw new Error(`${tag}-sha256-required`);
      const location = builtLocation(bible, sha256, bucket);
      const workDir = await mkdtemp(path.join(tmpdir(), `${tag}-adopt-`));
      try {
        // Proves the object reads back with this hash before it is adopted.
        await downloadR2Object(location, path.join(workDir, FILE_NAME));
      } finally {
        await rm(workDir, { recursive: true, force: true });
      }
      const sources = await readOrdinaryBibleSources(root);
      sources.bibles[bible.versionId] = {
        text: { sourceUrl: location, entry: FILE_NAME }
      };
      sources.bibles = Object.fromEntries(
        Object.entries(sources.bibles).sort(([left], [right]) =>
          left.localeCompare(right)
        )
      );
      await writeFile(
        path.join(root, ORDINARY_BIBLE_SOURCES_PATH),
        `${JSON.stringify(sources, null, 2)}\n`
      );
      console.log(`${bible.versionId} now reads ${location}`);
      return;
    }
    default:
      console.log(
        `usage: ebible-usfm-source ${name} <record --usfm dir --archive zip --fetched-on YYYY-MM-DD --edition text | build --usfm dir | upload --usfm dir | adopt --sha256 hex>\n` +
          `reviewed record: ${bible.sourcePath}`
      );
  }
}

const builtLocation = (
  bible: EbibleUsfmBible,
  sha256: string,
  bucket: string
) => `r2://${bucket}/sources/${sha256}/${fileName(bible)}`;

async function build(bible: EbibleUsfmBible, root: string, usfmDir: string) {
  const source = await readEbibleUsfmSource(root, bible);
  const files = readdirSync(usfmDir);
  const { verses, report } = readEbibleUsfmBible({
    bible,
    source,
    checkCounts: true,
    readBook: (code) =>
      readFileSync(
        path.join(usfmDir, ebibleBookFile(bible, files, code)),
        "utf8"
      )
  });
  const publication = buildEbibleCanonicalBible(
    bible,
    verses,
    sha256Hex(JSON.stringify(source.books))
  );
  const serialized = JSON.stringify(publication);
  const sha256 = sha256Hex(serialized);
  const dir = path.join(root, builtDir(bible), sha256);
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, fileName(bible));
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
  runEbibleUsfmSourceCli(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
