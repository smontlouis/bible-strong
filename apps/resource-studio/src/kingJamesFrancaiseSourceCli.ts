import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildKjfCanonicalBible,
  KJF_EXPECTED_COUNTS,
  KJF_SITE_SOURCE_PATH,
  kjfPageName,
  readKjfSiteSource,
  sha256Hex,
  type KjfSiteSource
} from "./kingJamesFrancaiseSource.js";
import {
  DEFAULT_R2_BUCKET,
  downloadR2Object,
  uploadR2Source
} from "./r2ArtifactSources.js";
import {
  ORDINARY_BIBLE_SOURCES_PATH,
  readOrdinaryBibleSources
} from "./wordsOfJesusSources.js";

const FILE_NAME = "bible-kjf.json";
const BUILT_DIR = "outputs/bible-sources/kjf";
const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

/**
 * The King James Française from its translator's site (ADR-0120). The pages
 * are fetched by hand into a folder kept outside the repository; this command
 * records their hashes, builds the canonical source, uploads it to R2 and
 * points the source configuration at it.
 */
export async function runKjfSourceCli(argv: readonly string[]) {
  const [command, ...rest] = argv;
  const option = (name: string) => {
    const index = rest.indexOf(name);
    return index === -1 ? undefined : rest[index + 1];
  };
  const root = repositoryRoot;
  const bucket = process.env.RESOURCE_R2_BUCKET?.trim() || DEFAULT_R2_BUCKET;
  const pagesDir = option("--pages");
  switch (command) {
    case "record": {
      if (!pagesDir) throw new Error("kjf-pages-required");
      const source = await readKjfSiteSource(root);
      const fetchedOn = option("--fetched-on");
      if (!fetchedOn) throw new Error("kjf-fetched-on-required");
      source.pages = await recordPages(pagesDir, Object.keys(source.pages));
      source.fetchedOn = fetchedOn;
      await writeSource(root, source);
      console.log(`${Object.keys(source.pages).length} pages recorded`);
      return;
    }
    case "build": {
      if (!pagesDir) throw new Error("kjf-pages-required");
      const built = await build(root, pagesDir);
      console.log(JSON.stringify(built, null, 2));
      return;
    }
    case "upload": {
      if (!pagesDir) throw new Error("kjf-pages-required");
      const built = await build(root, pagesDir);
      const location = await uploadR2Source({
        bucket,
        filePath: built.filePath,
        fileName: FILE_NAME,
        contentType: "application/json"
      });
      if (location !== builtLocation(built.sha256, bucket))
        throw new Error("kjf-upload-mismatch");
      console.log(location);
      return;
    }
    case "adopt": {
      const sha256 = option("--sha256");
      if (!sha256 || !/^[0-9a-f]{64}$/u.test(sha256))
        throw new Error("kjf-sha256-required");
      const location = builtLocation(sha256, bucket);
      const workDir = await mkdtemp(path.join(tmpdir(), "kjf-adopt-"));
      try {
        // Proves the object reads back with this hash before it is adopted.
        await downloadR2Object(location, path.join(workDir, FILE_NAME));
      } finally {
        await rm(workDir, { recursive: true, force: true });
      }
      const sources = await readOrdinaryBibleSources(root);
      const configured = sources.bibles.KJF;
      if (!configured) throw new Error("kjf-source-unknown");
      configured.text = { sourceUrl: location, entry: FILE_NAME };
      await writeFile(
        path.join(root, ORDINARY_BIBLE_SOURCES_PATH),
        `${JSON.stringify(sources, null, 2)}\n`
      );
      console.log(`KJF now reads ${location}`);
      return;
    }
    default:
      console.log(
        "usage: kjf-source <record --pages dir --fetched-on YYYY-MM-DD | build --pages dir | upload --pages dir | adopt --sha256 hex>\n" +
          `reviewed record: ${KJF_SITE_SOURCE_PATH}`
      );
  }
}

const builtLocation = (sha256: string, bucket: string) =>
  `r2://${bucket}/sources/${sha256}/${FILE_NAME}`;

/** Hashes every chapter page, in canonical order, all present. */
async function recordPages(pagesDir: string, known: readonly string[]) {
  const pages: Record<string, string> = {};
  const names =
    known.length > 0
      ? known
      : // First record: every page of the site's books, chapter 1 onwards.
        allPageNames(pagesDir);
  for (const page of names)
    pages[page] = sha256Hex(
      await readFile(path.join(pagesDir, `${page}.html`))
    );
  return pages;
}

const allPageNames = (pagesDir: string) => {
  const names: string[] = [];
  for (let book = 1; book <= 66; book++)
    for (let chapter = 1; ; chapter++) {
      const page = kjfPageName(book, chapter);
      if (!existsSync(path.join(pagesDir, `${page}.html`))) {
        if (chapter === 1) throw new Error(`kjf-page-missing:${page}`);
        break;
      }
      names.push(page);
    }
  return names;
};

async function writeSource(root: string, source: KjfSiteSource) {
  await writeFile(
    path.join(root, KJF_SITE_SOURCE_PATH),
    `${JSON.stringify(source, null, 2)}\n`
  );
}

async function build(root: string, pagesDir: string) {
  const source = await readKjfSiteSource(root);
  const { publication, report } = buildKjfCanonicalBible({
    source,
    expected: KJF_EXPECTED_COUNTS,
    readPage: (page) =>
      readFileSync(path.join(pagesDir, `${page}.html`), "utf8")
  });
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
    ...report,
    colophons: report.colophons.length
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runKjfSourceCli(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
