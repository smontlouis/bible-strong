import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import {
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile
} from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import {
  buildMobileResourceCatalog,
  type MobileResourceCatalog
} from "./packageMobileResourceCatalog.js";
import {
  chapterIntroductionProblem,
  decodeChapterIntroductionDocument,
  type ChapterIntroductionDocument,
  type ChapterIntroductionLanguage
} from "@bible-strong/resource-domain/contracts/chapterIntroductionContract";
import { sha256ResourcePublicationFile } from "./resourcePublicationEnvelope.js";
import { commitResourcePublicationBundle } from "./resourcePublicationCommit.js";

const execFileAsync = promisify(execFile);
const archiveEntry = "chapter-introductions.sqlite" as const;
/**
 * The shape of this resource's SQLite, in its revision: the documents keep their own version.
 * 2: a rowid table on 16 KB pages, about half the size of 1 (a `WITHOUT ROWID` table on 4 KB
 * pages, whose 2.3 KB rows left most of each page empty).
 */
const CHAPTER_INTRODUCTIONS_SCHEMA = "chapter-introductions-2";
/** Large pages hold several documents each; set before the first table is written. */
const CHAPTER_INTRODUCTIONS_PAGE_SIZE = 16384;

export type ChapterIntroductionsCounts = {
  chapters: number;
  documents: number;
};

export type CanonicalChapterIntroductionsPublication = {
  format: "bible-strong-canonical-chapter-introductions";
  schemaVersion: 1;
  revision: string;
  contentSha256: string;
  counts: ChapterIntroductionsCounts;
};

export type ChapterIntroductionsResourcePublicationManifest = {
  format: "bible-strong-resource-publication";
  schemaVersion: 1;
  identity: {
    kind: "chapter-introductions";
    resourceId: "CHAPTER_INTRODUCTIONS";
    language: "mul";
  };
  revision: string;
  publicationRevision: string;
  canonical: {
    path: string;
    mediaType: "application/json";
    schemaVersion: 1;
    sha256: string;
    bytes: number;
  };
  offlineArtifact: {
    path: string;
    mediaType: "application/zip";
    entry: typeof archiveEntry;
    sha256: string;
    bytes: number;
    contentSha256: string;
  };
  provenance: {
    generator: "bible-lexicon-maker";
    sourceVersion: string;
    sourceSha256: string;
    generatedAt: string;
  };
  rights: {
    holder: string;
    termsReference: string;
    attribution: string;
    online: boolean;
    offline: boolean;
  };
  deliveryCapabilities: {
    onlineAccess: true;
    offlineDownload: true;
  };
  counts: ChapterIntroductionsCounts;
};

const quote = (value: string | number) =>
  typeof value === "number"
    ? String(value)
    : `'${value.replaceAll("'", "''")}'`;

const runSqlite = (databasePath: string, sql: string) =>
  new Promise<void>((resolve, reject) => {
    const child = spawn("sqlite3", [databasePath], {
      stdio: ["pipe", "ignore", "pipe"]
    });
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`sqlite3-exit-${code}:${stderr.trim()}`))
    );
    child.stdin.end(`${sql}\n`);
  });

/**
 * Reads the documents of one language (`chapter-introductions.<language>.jsonl`, one
 * ChapterIntroductionDocument per line) and refuses any that the domain refuses.
 */
export const readChapterIntroductionDocuments = async (
  dataDir: string,
  language: ChapterIntroductionLanguage
): Promise<ChapterIntroductionDocument[]> => {
  const lines = (
    await readFile(
      path.join(dataDir, `chapter-introductions.${language}.jsonl`),
      "utf8"
    )
  )
    .split("\n")
    .filter((line) => line.trim());
  return lines.map((line, index) => {
    const document = decodeChapterIntroductionDocument(JSON.parse(line));
    const problem = chapterIntroductionProblem(
      document,
      document.book,
      document.chapter,
      language
    );
    if (problem)
      throw new Error(
        `chapter-introductions-document-invalid:${language}:${index + 1}:${problem}`
      );
    return document;
  });
};

/**
 * Builds the SQLite of the resource: one row per chapter and language, every chapter in every language
 * given. Its revision is a digest of its content.
 */
export async function buildChapterIntroductionsDatabase(options: {
  dataDir: string;
  outputPath: string;
  languages?: readonly ChapterIntroductionLanguage[];
}): Promise<{
  outputPath: string;
  revision: string;
  counts: ChapterIntroductionsCounts;
}> {
  const languages = options.languages ?? (["fr", "en"] as const);
  const documents = (
    await Promise.all(
      languages.map((language) =>
        readChapterIntroductionDocuments(options.dataDir, language)
      )
    )
  ).flat();
  const keys = new Set(
    documents.map(
      (document) => `${document.book}:${document.chapter}:${document.language}`
    )
  );
  if (keys.size !== documents.length)
    throw new Error("chapter-introductions-document-duplicate");
  // Every chapter introduced is introduced in every language.
  const chapters = [
    ...new Set(documents.map((document) => `${document.book}:${document.chapter}`))
  ];
  for (const chapter of chapters)
    for (const language of languages)
      if (!keys.has(`${chapter}:${language}`))
        throw new Error(
          `chapter-introductions-document-missing:${chapter}:${language}`
        );
  const rows = [...documents].sort(
    (left, right) =>
      left.book - right.book ||
      left.chapter - right.chapter ||
      left.language.localeCompare(right.language)
  );
  const content = rows
    .map(
      (document) =>
        `INSERT INTO chapter_introductions VALUES (${quote(document.book)},${quote(document.chapter)},${quote(document.language)},${quote(JSON.stringify(sortJsonValue(document)))});`
    )
    .join("\n");
  const revision = `chapter-introductions-${createHash("sha256").update(`${CHAPTER_INTRODUCTIONS_SCHEMA}\n${content}`).digest("hex").slice(0, 20)}`;
  const counts = { chapters: chapters.length, documents: rows.length };
  await mkdir(path.dirname(path.resolve(options.outputPath)), {
    recursive: true
  });
  await rm(options.outputPath, { force: true });
  await runSqlite(
    options.outputPath,
    [
      `PRAGMA page_size=${CHAPTER_INTRODUCTIONS_PAGE_SIZE};`,
      "PRAGMA journal_mode=DELETE;",
      "BEGIN;",
      `CREATE TABLE chapter_introductions (
         book INTEGER NOT NULL,
         chapter INTEGER NOT NULL,
         language TEXT NOT NULL,
         document TEXT NOT NULL,
         PRIMARY KEY (book, chapter, language)
       );`,
      content,
      `CREATE TABLE RESOURCE_METADATA (
         resource_id TEXT NOT NULL,
         revision TEXT NOT NULL,
         schema_version INTEGER NOT NULL,
         document_version TEXT NOT NULL,
         chapters_count INTEGER NOT NULL,
         documents_count INTEGER NOT NULL
       );`,
      `INSERT INTO RESOURCE_METADATA VALUES ('chapter-introductions', ${quote(revision)}, 1, ${quote(CHAPTER_INTRODUCTIONS_SCHEMA)}, ${counts.chapters}, ${counts.documents});`,
      "COMMIT;",
      "VACUUM;"
    ].join("\n")
  );
  return { outputPath: options.outputPath, revision, counts };
}

function sortJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJsonValue);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([key, item]) => [key, sortJsonValue(item)])
  );
}

function buildChapterIntroductionsPublicationRevision(
  manifest: Omit<
    ChapterIntroductionsResourcePublicationManifest,
    "publicationRevision"
  >
): string {
  const digest = createHash("sha256")
    .update(JSON.stringify(sortJsonValue(manifest)))
    .digest("hex");
  return `chapter-introductions-${digest.slice(0, 20)}`;
}

const queryChapterIntroductionsMetadata = async (sqlitePath: string) => {
  const { stdout } = await execFileAsync("sqlite3", [
    "-json",
    sqlitePath,
    `SELECT revision, chapters_count AS chapters, documents_count AS documents
     FROM RESOURCE_METADATA`
  ]);
  const rows = JSON.parse(stdout || "[]") as Array<
    ChapterIntroductionsCounts & { revision: string }
  >;
  const row = rows[0];
  if (
    rows.length !== 1 ||
    !row?.revision ||
    [row.chapters, row.documents].some(
      (count) => !Number.isSafeInteger(count) || count <= 0
    )
  ) {
    throw new Error("chapter-introductions-publication-metadata-invalid");
  }
  return row;
};

export async function buildChapterIntroductionsResourcePublication(options: {
  sqlitePath: string;
  outputDir: string;
  generatedAt?: string;
}): Promise<{
  outputDir: string;
  manifestPath: string;
  manifest: ChapterIntroductionsResourcePublicationManifest;
}> {
  const sqlitePath = path.resolve(options.sqlitePath);
  const outputDir = path.resolve(options.outputDir);
  if (!existsSync(sqlitePath)) {
    throw new Error(
      `chapter-introductions-publication-source-missing:${sqlitePath}`
    );
  }
  if (existsSync(outputDir)) {
    throw new Error(
      `chapter-introductions-publication-output-exists:${outputDir}`
    );
  }
  const canonicalRelativePath = "canonical/chapter-introductions.json";
  const offlineRelativePath = "offline/chapter-introductions.sqlite.zip";

  return commitResourcePublicationBundle({
    outputDir,
    build: async (temporaryDir) => {
      const mobileReleaseDir = `${temporaryDir}-mobile`;
      const canonicalPath = path.join(temporaryDir, canonicalRelativePath);
      try {
        const metadata = await queryChapterIntroductionsMetadata(sqlitePath);
        const contentSha256 = await sha256ResourcePublicationFile(sqlitePath);
        const counts: ChapterIntroductionsCounts = {
          chapters: metadata.chapters,
          documents: metadata.documents
        };
        const canonical: CanonicalChapterIntroductionsPublication = {
          format: "bible-strong-canonical-chapter-introductions",
          schemaVersion: 1,
          revision: metadata.revision,
          contentSha256,
          counts
        };
        await mkdir(path.dirname(canonicalPath), { recursive: true });
        await writeFile(
          canonicalPath,
          `${JSON.stringify(canonical)}\n`,
          "utf8"
        );
        const mobile = await buildMobileResourceCatalog({
          outputDir: mobileReleaseDir,
          generatedAt: options.generatedAt,
          inventory: [
            {
              id: "chapter-introductions",
              artifactUrl:
                "https://local.invalid/databases/chapter-introductions.sqlite.zip",
              sources: [
                {
                  role: "canonical",
                  sourceUrl:
                    "https://local.invalid/databases/chapter-introductions.sqlite",
                  sourcePath: sqlitePath,
                  entry: archiveEntry
                }
              ],
              strategy: "archive-extract",
              resourceRevision: metadata.revision
            }
          ],
          requiredIds: ["chapter-introductions"]
        });
        const catalog = JSON.parse(
          await readFile(mobile.catalogPath, "utf8")
        ) as MobileResourceCatalog;
        const artifact = catalog.resources["chapter-introductions"];
        if (!artifact)
          throw new Error("chapter-introductions-publication-offline-missing");
        const offlineArtifactPath = path.join(
          temporaryDir,
          offlineRelativePath
        );
        await mkdir(path.dirname(offlineArtifactPath), { recursive: true });
        await copyFile(
          path.join(mobileReleaseDir, artifact.file),
          offlineArtifactPath
        );
        const [canonicalStat, offlineStat] = await Promise.all([
          stat(canonicalPath),
          stat(offlineArtifactPath)
        ]);
        const manifestWithoutPublicationRevision: Omit<
          ChapterIntroductionsResourcePublicationManifest,
          "publicationRevision"
        > = {
          format: "bible-strong-resource-publication",
          schemaVersion: 1,
          identity: {
            kind: "chapter-introductions",
            resourceId: "CHAPTER_INTRODUCTIONS",
            language: "mul"
          },
          revision: metadata.revision,
          canonical: {
            path: canonicalRelativePath,
            mediaType: "application/json",
            schemaVersion: 1,
            sha256: await sha256ResourcePublicationFile(canonicalPath),
            bytes: canonicalStat.size
          },
          offlineArtifact: {
            path: offlineRelativePath,
            mediaType: "application/zip",
            entry: archiveEntry,
            sha256: await sha256ResourcePublicationFile(offlineArtifactPath),
            bytes: offlineStat.size,
            contentSha256
          },
          provenance: {
            generator: "bible-lexicon-maker",
            sourceVersion: metadata.revision,
            sourceSha256: contentSha256,
            generatedAt: options.generatedAt ?? new Date().toISOString()
          },
          rights: {
            holder: "Bible Strong",
            termsReference: "Introductions écrites par Bible Strong.",
            attribution: "Introductions des chapitres Bible Strong",
            online: true,
            offline: true
          },
          deliveryCapabilities: {
            onlineAccess: true,
            offlineDownload: true
          },
          counts
        };
        const manifest: ChapterIntroductionsResourcePublicationManifest = {
          ...manifestWithoutPublicationRevision,
          publicationRevision: buildChapterIntroductionsPublicationRevision(
            manifestWithoutPublicationRevision
          )
        };
        await writeFile(
          path.join(temporaryDir, "manifest.json"),
          `${JSON.stringify(manifest, null, 2)}\n`,
          "utf8"
        );
        return {
          outputDir,
          manifestPath: path.join(outputDir, "manifest.json"),
          manifest
        };
      } finally {
        await rm(mobileReleaseDir, { recursive: true, force: true });
      }
    },
    validate: validateChapterIntroductionsResourcePublication
  });
}

export async function validateChapterIntroductionsResourcePublication(
  bundleDir: string
): Promise<ChapterIntroductionsResourcePublicationManifest> {
  const root = path.resolve(bundleDir);
  const manifest = JSON.parse(
    await readFile(path.join(root, "manifest.json"), "utf8")
  ) as ChapterIntroductionsResourcePublicationManifest;
  const { publicationRevision, ...manifestWithoutPublicationRevision } =
    manifest;
  if (
    manifest.format !== "bible-strong-resource-publication" ||
    manifest.schemaVersion !== 1 ||
    manifest.identity?.kind !== "chapter-introductions" ||
    manifest.identity.resourceId !== "CHAPTER_INTRODUCTIONS" ||
    manifest.identity.language !== "mul" ||
    manifest.offlineArtifact?.entry !== archiveEntry ||
    manifest.canonical?.schemaVersion !== 1 ||
    publicationRevision !==
      buildChapterIntroductionsPublicationRevision(
        manifestWithoutPublicationRevision
      )
  ) {
    throw new Error("chapter-introductions-publication-manifest-invalid");
  }
  const canonicalPath = path.join(root, manifest.canonical.path);
  const offlinePath = path.join(root, manifest.offlineArtifact.path);
  if (
    !(await lstat(canonicalPath)).isFile() ||
    !(await lstat(offlinePath)).isFile()
  ) {
    throw new Error("chapter-introductions-publication-artifact-invalid");
  }
  if (
    (await sha256ResourcePublicationFile(canonicalPath)) !==
      manifest.canonical.sha256 ||
    (await sha256ResourcePublicationFile(offlinePath)) !==
      manifest.offlineArtifact.sha256
  ) {
    throw new Error("chapter-introductions-publication-checksum-invalid");
  }
  const canonical = JSON.parse(
    await readFile(canonicalPath, "utf8")
  ) as CanonicalChapterIntroductionsPublication;
  if (
    canonical.format !== "bible-strong-canonical-chapter-introductions" ||
    canonical.schemaVersion !== 1 ||
    canonical.revision !== manifest.revision ||
    canonical.contentSha256 !== manifest.offlineArtifact.contentSha256 ||
    JSON.stringify(canonical.counts) !== JSON.stringify(manifest.counts)
  ) {
    throw new Error("chapter-introductions-publication-canonical-invalid");
  }
  const extractionDir = await mkdtemp(
    path.join(tmpdir(), "chapter-introductions-publication-")
  );
  try {
    await execFileAsync("unzip", [
      "-qq",
      offlinePath,
      archiveEntry,
      "-d",
      extractionDir
    ]);
    const sqlitePath = path.join(extractionDir, archiveEntry);
    if (
      (await sha256ResourcePublicationFile(sqlitePath)) !==
      canonical.contentSha256
    ) {
      throw new Error("chapter-introductions-publication-content-invalid");
    }
    const metadata = await queryChapterIntroductionsMetadata(sqlitePath);
    if (
      metadata.revision !== canonical.revision ||
      JSON.stringify({
        chapters: metadata.chapters,
        documents: metadata.documents
      }) !== JSON.stringify(canonical.counts)
    ) {
      throw new Error("chapter-introductions-publication-parity-invalid");
    }
  } finally {
    await rm(extractionDir, { recursive: true, force: true });
  }
  return manifest;
}

const readOption = (args: string[], name: string) => {
  const index = args.indexOf(name);
  const value = index >= 0 ? args[index + 1] : undefined;
  if (!value)
    throw new Error(
      `chapter-introductions-publication-cli-option-missing:${name}`
    );
  return value;
};

const main = async () => {
  const args = process.argv.slice(2);
  if (args[0] === "database") {
    const languages = (
      args.includes("--languages") ? readOption(args, "--languages") : "fr,en"
    ).split(",") as ChapterIntroductionLanguage[];
    console.log(
      JSON.stringify(
        await buildChapterIntroductionsDatabase({
          dataDir: readOption(args, "--data"),
          outputPath: readOption(args, "--output"),
          languages
        })
      )
    );
    return;
  }
  if (args[0] === "validate") {
    console.log(
      JSON.stringify(
        await validateChapterIntroductionsResourcePublication(
          readOption(args, "--bundle")
        )
      )
    );
    return;
  }
  const { manifest } = await buildChapterIntroductionsResourcePublication({
    sqlitePath: readOption(args, "--sqlite"),
    outputDir: readOption(args, "--output-dir")
  });
  console.log(
    JSON.stringify({ revision: manifest.revision, counts: manifest.counts })
  );
};

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
