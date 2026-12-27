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
  BOOK_INTRODUCTION_VERSION,
  bookIntroductionProblem,
  decodeBookIntroductionDocument,
  type BookIntroductionDocument,
  type BookIntroductionLanguage
} from "@bible-strong/resource-domain/contracts/bookIntroductionContract";
import { sha256ResourcePublicationFile } from "./resourcePublicationEnvelope.js";
import { commitResourcePublicationBundle } from "./resourcePublicationCommit.js";

const execFileAsync = promisify(execFile);
const archiveEntry = "book-introductions.sqlite" as const;

export type BookIntroductionsCounts = {
  books: number;
  documents: number;
};

export type CanonicalBookIntroductionsPublication = {
  format: "bible-strong-canonical-book-introductions";
  schemaVersion: 1;
  revision: string;
  contentSha256: string;
  counts: BookIntroductionsCounts;
};

export type BookIntroductionsResourcePublicationManifest = {
  format: "bible-strong-resource-publication";
  schemaVersion: 1;
  identity: {
    kind: "book-introductions";
    resourceId: "BOOK_INTRODUCTIONS";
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
  counts: BookIntroductionsCounts;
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
 * The transmission of each book (its oldest copy, its reception by the early
 * Church), written apart from the documents in
 * `../transmission/book-transmissions.<language>.jsonl`, next to the
 * documents' folder: one line per book, `{ book, language, transmission }`.
 * Without the file, the documents are published without it.
 */
const readBookTransmissions = async (
  dataDir: string,
  language: BookIntroductionLanguage
): Promise<Map<number, unknown> | undefined> => {
  const file = path.join(
    dataDir,
    "..",
    "transmission",
    `book-transmissions.${language}.jsonl`
  );
  if (!existsSync(file)) return undefined;
  const transmissions = new Map<number, unknown>();
  for (const line of (await readFile(file, "utf8")).split("\n")) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line) as {
      book: number;
      language: string;
      transmission: unknown;
    };
    if (entry.language !== language || transmissions.has(entry.book))
      throw new Error(
        `book-introductions-transmission-invalid:${language}:${entry.book}`
      );
    transmissions.set(entry.book, entry.transmission);
  }
  return transmissions;
};

/**
 * Reads the documents of one language (`book-introductions.<language>.jsonl`, one
 * BookIntroductionDocument per line) and refuses any that the domain refuses.
 */
export const readBookIntroductionDocuments = async (
  dataDir: string,
  language: BookIntroductionLanguage
): Promise<BookIntroductionDocument[]> => {
  const lines = (
    await readFile(
      path.join(dataDir, `book-introductions.${language}.jsonl`),
      "utf8"
    )
  )
    .split("\n")
    .filter((line) => line.trim());
  const transmissions = await readBookTransmissions(dataDir, language);
  return lines.map((line, index) => {
    const parsed = JSON.parse(line) as { book?: unknown };
    const transmission = transmissions?.get(Number(parsed.book));
    if (transmissions && !transmission)
      throw new Error(
        `book-introductions-transmission-missing:${language}:${String(parsed.book)}`
      );
    const document = decodeBookIntroductionDocument(
      transmission ? { ...parsed, transmission } : parsed
    );
    const problem = bookIntroductionProblem(document, document.book, language);
    if (problem)
      throw new Error(
        `book-introductions-document-invalid:${language}:${index + 1}:${problem}`
      );
    return document;
  });
};

/**
 * Builds the SQLite of the resource: one row per book and language, every book in every language
 * given. Its revision is a digest of its content.
 */
export async function buildBookIntroductionsDatabase(options: {
  dataDir: string;
  outputPath: string;
  languages?: readonly BookIntroductionLanguage[];
}): Promise<{
  outputPath: string;
  revision: string;
  counts: BookIntroductionsCounts;
}> {
  const languages = options.languages ?? (["fr", "en"] as const);
  const documents = (
    await Promise.all(
      languages.map((language) =>
        readBookIntroductionDocuments(options.dataDir, language)
      )
    )
  ).flat();
  const keys = documents.map(
    (document) => `${document.book}:${document.language}`
  );
  if (new Set(keys).size !== keys.length)
    throw new Error("book-introductions-document-duplicate");
  const books = [...new Set(documents.map((document) => document.book))].sort(
    (left, right) => left - right
  );
  for (const book of books)
    for (const language of languages)
      if (!keys.includes(`${book}:${language}`))
        throw new Error(
          `book-introductions-document-missing:${book}:${language}`
        );
  const rows = [...documents].sort(
    (left, right) =>
      left.book - right.book || left.language.localeCompare(right.language)
  );
  const content = rows
    .map(
      (document) =>
        `INSERT INTO book_introductions VALUES (${quote(document.book)},${quote(document.language)},${quote(JSON.stringify(sortJsonValue(document)))});`
    )
    .join("\n");
  const revision = `book-introductions-${createHash("sha256").update(`${BOOK_INTRODUCTION_VERSION}\n${content}`).digest("hex").slice(0, 20)}`;
  const counts = { books: books.length, documents: rows.length };
  await mkdir(path.dirname(path.resolve(options.outputPath)), {
    recursive: true
  });
  await rm(options.outputPath, { force: true });
  await runSqlite(
    options.outputPath,
    [
      "PRAGMA journal_mode=DELETE;",
      "BEGIN;",
      `CREATE TABLE book_introductions (
         book INTEGER NOT NULL,
         language TEXT NOT NULL,
         document TEXT NOT NULL,
         PRIMARY KEY (book, language)
       ) WITHOUT ROWID;`,
      content,
      `CREATE TABLE RESOURCE_METADATA (
         resource_id TEXT NOT NULL,
         revision TEXT NOT NULL,
         schema_version INTEGER NOT NULL,
         document_version TEXT NOT NULL,
         books_count INTEGER NOT NULL,
         documents_count INTEGER NOT NULL
       );`,
      `INSERT INTO RESOURCE_METADATA VALUES ('book-introductions', ${quote(revision)}, 1, ${quote(BOOK_INTRODUCTION_VERSION)}, ${counts.books}, ${counts.documents});`,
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

function buildBookIntroductionsPublicationRevision(
  manifest: Omit<
    BookIntroductionsResourcePublicationManifest,
    "publicationRevision"
  >
): string {
  const digest = createHash("sha256")
    .update(JSON.stringify(sortJsonValue(manifest)))
    .digest("hex");
  return `book-introductions-${digest.slice(0, 20)}`;
}

const queryBookIntroductionsMetadata = async (sqlitePath: string) => {
  const { stdout } = await execFileAsync("sqlite3", [
    "-json",
    sqlitePath,
    `SELECT revision, books_count AS books, documents_count AS documents
     FROM RESOURCE_METADATA`
  ]);
  const rows = JSON.parse(stdout || "[]") as Array<
    BookIntroductionsCounts & { revision: string }
  >;
  const row = rows[0];
  if (
    rows.length !== 1 ||
    !row?.revision ||
    [row.books, row.documents].some(
      (count) => !Number.isSafeInteger(count) || count <= 0
    )
  ) {
    throw new Error("book-introductions-publication-metadata-invalid");
  }
  return row;
};

export async function buildBookIntroductionsResourcePublication(options: {
  sqlitePath: string;
  outputDir: string;
  generatedAt?: string;
}): Promise<{
  outputDir: string;
  manifestPath: string;
  manifest: BookIntroductionsResourcePublicationManifest;
}> {
  const sqlitePath = path.resolve(options.sqlitePath);
  const outputDir = path.resolve(options.outputDir);
  if (!existsSync(sqlitePath)) {
    throw new Error(
      `book-introductions-publication-source-missing:${sqlitePath}`
    );
  }
  if (existsSync(outputDir)) {
    throw new Error(
      `book-introductions-publication-output-exists:${outputDir}`
    );
  }
  const canonicalRelativePath = "canonical/book-introductions.json";
  const offlineRelativePath = "offline/book-introductions.sqlite.zip";

  return commitResourcePublicationBundle({
    outputDir,
    build: async (temporaryDir) => {
      const mobileReleaseDir = `${temporaryDir}-mobile`;
      const canonicalPath = path.join(temporaryDir, canonicalRelativePath);
      try {
        const metadata = await queryBookIntroductionsMetadata(sqlitePath);
        const contentSha256 = await sha256ResourcePublicationFile(sqlitePath);
        const counts: BookIntroductionsCounts = {
          books: metadata.books,
          documents: metadata.documents
        };
        const canonical: CanonicalBookIntroductionsPublication = {
          format: "bible-strong-canonical-book-introductions",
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
              id: "book-introductions",
              artifactUrl:
                "https://local.invalid/databases/book-introductions.sqlite.zip",
              sources: [
                {
                  role: "canonical",
                  sourceUrl:
                    "https://local.invalid/databases/book-introductions.sqlite",
                  sourcePath: sqlitePath,
                  entry: archiveEntry
                }
              ],
              strategy: "archive-extract",
              resourceRevision: metadata.revision
            }
          ],
          requiredIds: ["book-introductions"]
        });
        const catalog = JSON.parse(
          await readFile(mobile.catalogPath, "utf8")
        ) as MobileResourceCatalog;
        const artifact = catalog.resources["book-introductions"];
        if (!artifact)
          throw new Error("book-introductions-publication-offline-missing");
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
          BookIntroductionsResourcePublicationManifest,
          "publicationRevision"
        > = {
          format: "bible-strong-resource-publication",
          schemaVersion: 1,
          identity: {
            kind: "book-introductions",
            resourceId: "BOOK_INTRODUCTIONS",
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
            attribution: "Introductions des livres Bible Strong",
            online: true,
            offline: true
          },
          deliveryCapabilities: {
            onlineAccess: true,
            offlineDownload: true
          },
          counts
        };
        const manifest: BookIntroductionsResourcePublicationManifest = {
          ...manifestWithoutPublicationRevision,
          publicationRevision: buildBookIntroductionsPublicationRevision(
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
    validate: validateBookIntroductionsResourcePublication
  });
}

export async function validateBookIntroductionsResourcePublication(
  bundleDir: string
): Promise<BookIntroductionsResourcePublicationManifest> {
  const root = path.resolve(bundleDir);
  const manifest = JSON.parse(
    await readFile(path.join(root, "manifest.json"), "utf8")
  ) as BookIntroductionsResourcePublicationManifest;
  const { publicationRevision, ...manifestWithoutPublicationRevision } =
    manifest;
  if (
    manifest.format !== "bible-strong-resource-publication" ||
    manifest.schemaVersion !== 1 ||
    manifest.identity?.kind !== "book-introductions" ||
    manifest.identity.resourceId !== "BOOK_INTRODUCTIONS" ||
    manifest.identity.language !== "mul" ||
    manifest.offlineArtifact?.entry !== archiveEntry ||
    manifest.canonical?.schemaVersion !== 1 ||
    publicationRevision !==
      buildBookIntroductionsPublicationRevision(
        manifestWithoutPublicationRevision
      )
  ) {
    throw new Error("book-introductions-publication-manifest-invalid");
  }
  const canonicalPath = path.join(root, manifest.canonical.path);
  const offlinePath = path.join(root, manifest.offlineArtifact.path);
  if (
    !(await lstat(canonicalPath)).isFile() ||
    !(await lstat(offlinePath)).isFile()
  ) {
    throw new Error("book-introductions-publication-artifact-invalid");
  }
  if (
    (await sha256ResourcePublicationFile(canonicalPath)) !==
      manifest.canonical.sha256 ||
    (await sha256ResourcePublicationFile(offlinePath)) !==
      manifest.offlineArtifact.sha256
  ) {
    throw new Error("book-introductions-publication-checksum-invalid");
  }
  const canonical = JSON.parse(
    await readFile(canonicalPath, "utf8")
  ) as CanonicalBookIntroductionsPublication;
  if (
    canonical.format !== "bible-strong-canonical-book-introductions" ||
    canonical.schemaVersion !== 1 ||
    canonical.revision !== manifest.revision ||
    canonical.contentSha256 !== manifest.offlineArtifact.contentSha256 ||
    JSON.stringify(canonical.counts) !== JSON.stringify(manifest.counts)
  ) {
    throw new Error("book-introductions-publication-canonical-invalid");
  }
  const extractionDir = await mkdtemp(
    path.join(tmpdir(), "book-introductions-publication-")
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
      throw new Error("book-introductions-publication-content-invalid");
    }
    const metadata = await queryBookIntroductionsMetadata(sqlitePath);
    if (
      metadata.revision !== canonical.revision ||
      JSON.stringify({
        books: metadata.books,
        documents: metadata.documents
      }) !== JSON.stringify(canonical.counts)
    ) {
      throw new Error("book-introductions-publication-parity-invalid");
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
      `book-introductions-publication-cli-option-missing:${name}`
    );
  return value;
};

const main = async () => {
  const args = process.argv.slice(2);
  if (args[0] === "database") {
    const languages = (
      args.includes("--languages") ? readOption(args, "--languages") : "fr,en"
    ).split(",") as BookIntroductionLanguage[];
    console.log(
      JSON.stringify(
        await buildBookIntroductionsDatabase({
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
        await validateBookIntroductionsResourcePublication(
          readOption(args, "--bundle")
        )
      )
    );
    return;
  }
  const { manifest } = await buildBookIntroductionsResourcePublication({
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
