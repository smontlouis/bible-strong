import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import {
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile
} from "node:fs/promises";
import path from "node:path";
import { BIBLE_VERSIFICATIONS } from "@bible-strong/resource-domain/versification-declarations";
import { pathToFileURL } from "node:url";

import {
  publishedTextSourceUrl,
  readBibleSourcePatches
} from "./bibleSourcePatches.js";
import {
  applyLegacyPericope,
  buildCanonicalBibleFromLegacy
} from "./legacyBiblePublication.js";
import {
  createDeterministicZip,
  type MobileResourceCatalogEntry
} from "./packageMobileResourceCatalog.js";
import {
  buildBibleResourcePublication,
  type BibleResourcePublicationManifest
} from "./packageResourcePublication.js";
import { liftCanonicalHeadingNotes } from "./canonicalHeadingNotes.js";
import { verifyCanonicalBiblePublication } from "./strongBibleMobilePublication.js";
import type { CanonicalBiblePublication } from "./strongBibleMobilePublication.js";
import { applyWordsOfJesus } from "./wordsOfJesus.js";
import {
  loadBiblePericope,
  loadBibleText,
  readOrdinaryBibleSources,
  readWordsOfJesusDataset,
  wordsOfJesusDatasetPath
} from "./wordsOfJesusSources.js";

type BibleProvenanceSource = NonNullable<
  BibleResourcePublicationManifest["provenance"]["sources"]
>[number];
const PROTESTANT_BOOKS = Array.from({ length: 66 }, (_, index) => index + 1);
const CATHOLIC_BOOKS = [
  ...Array.from({ length: 16 }, (_, index) => index + 1),
  67,
  68,
  17,
  72,
  73,
  ...Array.from({ length: 5 }, (_, index) => index + 18),
  69,
  70,
  23,
  24,
  25,
  71,
  ...Array.from({ length: 14 }, (_, index) => index + 26),
  ...Array.from({ length: 27 }, (_, index) => index + 40)
];
const CLEMENTINE_BOOKS = [
  ...Array.from({ length: 16 }, (_, index) => index + 1),
  67,
  68,
  17,
  ...Array.from({ length: 5 }, (_, index) => index + 18),
  69,
  70,
  23,
  24,
  25,
  71,
  ...Array.from({ length: 14 }, (_, index) => index + 26),
  72,
  73,
  ...Array.from({ length: 27 }, (_, index) => index + 40)
];
const THEOTEX_BOOKS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 74, 15, 16, 17, 68, 67, 72, 73,
  75, 76, 19, 20, 21, 22, 18, 69, 70, 77, 28, 30, 33, 29, 31, 32, 34, 35, 36,
  37, 38, 39, 23, 24, 71, 25, 26, 27
];

type PublicationConfig = {
  schemaVersion: 1;
  rightsReviewedAt: string;
  bibles: Array<{
    id: string;
    language: string;
    attribution: string;
    publicOnline: boolean;
  }>;
};

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

/**
 * The canon and the versification of an ordinary Bible. The versification is the one the shared
 * module declares for it (ADR-0120); a Bible without one cannot be published.
 */
export const getOrdinaryBibleCanon = (versionId: string) => {
  const versification = BIBLE_VERSIFICATIONS[versionId];
  if (!versification)
    throw new Error(`ordinary-bible-versification-undeclared:${versionId}`);
  return { ...ordinaryBibleCanon(versionId), versification };
};

const ordinaryBibleCanon = (versionId: string) => {
  if (["BFC", "FRC97", "NFC", "PDV2017"].includes(versionId)) {
    return {
      id: "catholic-73",
      orderedBooks: CATHOLIC_BOOKS
    };
  }
  if (versionId === "BCC1923" || versionId === "NCL" || versionId === "DRA") {
    return {
      id: "catholic-73",
      orderedBooks: CATHOLIC_BOOKS
    };
  }
  if (versionId === "LXX") {
    return {
      id: "theotex-septuagint",
      orderedBooks: THEOTEX_BOOKS
    };
  }
  if (versionId === "VUL") {
    return {
      id: "clementine-vulgate",
      orderedBooks: CLEMENTINE_BOOKS
    };
  }
  if (versionId === "LAU") {
    return {
      id: "protestant-66",
      orderedBooks: PROTESTANT_BOOKS
    };
  }
  return {
    id: "protestant-66",
    orderedBooks: PROTESTANT_BOOKS
  };
};

/**
 * A Bible delivers its source file as its Offline copy only while that file is
 * the copy readers already hold, so an unchanged Bible is not offered an empty
 * update. A Bible that gains presentation, was repaired, or whose text changed
 * is delivered as its canonical JSON, which names its own text revision.
 */
export const deliversSourceAsOfflineCopy = (bible: {
  gainsPresentation: boolean;
  sourceIsDeliverable: boolean;
  sourceSha256: string;
  deliveredContentSha256: string | undefined;
}) =>
  !bible.gainsPresentation &&
  bible.sourceIsDeliverable &&
  bible.sourceSha256 === bible.deliveredContentSha256;

type DeliveredCatalog = {
  resources: Record<
    string,
    { entry?: string; entries?: { canonical?: { sha256: string } } } | undefined
  >;
};

/**
 * The name readers' Offline copies give the canonical JSON. A republished
 * Bible keeps it, so the catalog entry and its installers do not change name
 * (BHS stays `bible-hebrew.json`, SBLGNT `bible-greek.json`).
 */
export const deliveredOfflineEntry = (
  deliveredCatalog: DeliveredCatalog,
  versionId: string
) =>
  deliveredCatalog.resources[`bible:${versionId}`]?.entry ??
  `bible-${versionId.toLowerCase()}.json`;

export async function buildOrdinaryBiblePublications(options: {
  root?: string;
  outputDir?: string;
  generatedAt: string;
  sourceOverridesPath?: string;
  versionIds?: readonly string[];
  /** The catalog readers hold; the delivered one by default. */
  deliveredCatalogPath?: string;
}) {
  const root = path.resolve(options.root ?? process.cwd());
  const outputDir = path.resolve(
    root,
    options.outputDir ?? "outputs/releases/ordinary-bible-publications-current"
  );
  if (existsSync(outputDir))
    throw new Error(
      `ordinary-bible-publications-output-already-exists:${outputDir}`
    );
  const config = JSON.parse(
    await readFile(
      path.join(root, "config/ordinary-bible-publications.json"),
      "utf8"
    )
  ) as PublicationConfig;
  if (config.bibles.length !== 52) {
    throw new Error("ordinary-bible-publications-config-invalid");
  }
  const requestedVersionIds = options.versionIds?.map((id) => id.toUpperCase());
  const selectedBibles = requestedVersionIds
    ? config.bibles.filter((bible) => requestedVersionIds.includes(bible.id))
    : config.bibles;
  if (
    selectedBibles.length === 0 ||
    (requestedVersionIds &&
      (new Set(requestedVersionIds).size !== requestedVersionIds.length ||
        selectedBibles.length !== requestedVersionIds.length))
  ) {
    throw new Error("ordinary-bible-publications-version-invalid");
  }
  const sourceOverrides = options.sourceOverridesPath
    ? (JSON.parse(
        await readFile(path.resolve(root, options.sourceOverridesPath), "utf8")
      ) as Record<string, Record<string, string>>)
    : {};
  const textOverrides: Record<string, string> = {};
  for (const [resourceId, roles] of Object.entries(sourceOverrides)) {
    for (const [role, overridePath] of Object.entries(roles ?? {})) {
      if (!resourceId.startsWith("bible:") || role !== "canonical") {
        throw new Error(
          `ordinary-bible-publications-source-override-unsupported:${resourceId}:${role}`
        );
      }
      textOverrides[resourceId.slice("bible:".length)] = path.resolve(
        root,
        overridePath
      );
    }
  }
  const sourceOptions = { root, textOverrides };
  const deliveredCatalog = JSON.parse(
    await readFile(
      options.deliveredCatalogPath ??
        path.join(
          root,
          "../../packages/resource-catalog/src/mobile-resource-catalog.json"
        ),
      "utf8"
    )
  ) as DeliveredCatalog;
  const configuredSources = (await readOrdinaryBibleSources(root)).bibles;
  const sourcePatches = (await readBibleSourcePatches(root)).bibles;
  const stagingDir = `${outputDir}.tmp-${process.pid}-${randomUUID()}`;
  const canonicalDir = `${stagingDir}-canonical`;

  try {
    await mkdir(canonicalDir, { recursive: true });
    const publications = [];

    for (const metadata of selectedBibles) {
      const resourceId = `bible:${metadata.id}`;
      const configured = configuredSources[metadata.id];
      if (!configured)
        throw new Error(`ordinary-bible-publication-missing:${resourceId}`);
      let canonical: CanonicalBiblePublication;
      let offlineArtifact:
        | { path: string; catalogEntry: MobileResourceCatalogEntry }
        | undefined;
      const provenanceSources: BibleProvenanceSource[] = [];
      try {
        const [text, pericope, wordsOfJesus] = await Promise.all([
          loadBibleText(metadata.id, sourceOptions),
          loadBiblePericope(metadata.id, sourceOptions),
          readWordsOfJesusDataset(root, metadata.id)
        ]);
        // A patched source read from a local file, before it is adopted, is
        // recorded under the content-addressed key it is uploaded to.
        const textSourceUrl = publishedTextSourceUrl({
          configuredUrl: configured.text.sourceUrl,
          sourceSha256: text.sourceSha256,
          patch: sourcePatches[metadata.id]
        });
        provenanceSources.push({
          role: "canonical",
          sourceUrl: textSourceUrl,
          sha256: text.sourceSha256
        });
        // Pericopes complete legacy text, and canonical sources without headings.
        const appliesPericope =
          pericope !== undefined &&
          (!text.canonicalSource || text.publication.headingCount === 0);
        if (pericope?.repairs.length && !appliesPericope)
          throw new Error(`legacy-pericope-repairs-not-applied:${resourceId}`);
        if (pericope && appliesPericope) {
          provenanceSources.push({
            role: "pericope",
            sourceUrl: pericope.location,
            sha256: pericope.sha256
          });
        }
        canonical = text.canonicalSource
          ? appliesPericope
            ? applyLegacyPericope(
                text.publication,
                pericope!.pericope,
                pericope!.repairs
              )
            : text.publication
          : buildCanonicalBibleFromLegacy({
              versionId: metadata.id,
              sourceVersion: textSourceUrl,
              sourceSha256: text.sourceSha256,
              bible: text.legacyBible,
              ...(pericope
                ? {
                    pericope: pericope.pericope,
                    pericopeRepairs: pericope.repairs
                  }
                : {})
            });
        const withHeadingNotes = canonical;
        canonical = liftCanonicalHeadingNotes(canonical);
        const liftsHeadingNotes = canonical !== withHeadingNotes;
        if (wordsOfJesus) {
          canonical = applyWordsOfJesus(canonical, wordsOfJesus).publication;
          const datasetPath = wordsOfJesusDatasetPath(root, metadata.id);
          provenanceSources.push({
            role: "redWords",
            sourceUrl: path.relative(root, datasetPath),
            sha256: sha256(await readFile(datasetPath, "utf8"))
          });
        }
        // An unchanged Bible keeps its delivered archive byte for byte. Such
        // Bibles never had side files.
        if (
          deliversSourceAsOfflineCopy({
            gainsPresentation:
              Boolean(wordsOfJesus) || appliesPericope || liftsHeadingNotes,
            sourceIsDeliverable: text.sourceIsDeliverable,
            sourceSha256: text.sourceSha256,
            deliveredContentSha256:
              deliveredCatalog.resources[resourceId]?.entries?.canonical?.sha256
          })
        ) {
          const archivePath = path.join(
            canonicalDir,
            `bible-${metadata.id.toLowerCase()}.json.zip`
          );
          if (text.sourceFilePath.endsWith(".zip")) {
            await copyFile(text.sourceFilePath, archivePath);
          } else {
            await createDeterministicZip({
              inputs: [
                { inputPath: text.sourceFilePath, entryName: text.sourceEntry }
              ],
              archivePath,
              stagingRoot: path.join(
                canonicalDir,
                `.zip-${metadata.id.toLowerCase()}`
              )
            });
          }
          offlineArtifact = {
            path: archivePath,
            catalogEntry: {
              entry: text.sourceEntry,
              entries: {
                canonical: {
                  entry: text.sourceEntry,
                  sha256: text.sourceSha256,
                  bytes: text.sourceEntryBytes
                }
              }
            } as MobileResourceCatalogEntry
          };
        }
      } catch (cause) {
        throw new Error(
          `ordinary-bible-canonical-build-failed:${metadata.id}:${cause instanceof Error ? cause.message : String(cause)}`,
          { cause }
        );
      }
      try {
        verifyCanonicalBiblePublication(canonical);
      } catch (cause) {
        throw new Error(
          `ordinary-bible-canonical-verify-failed:${metadata.id}:${cause instanceof Error ? cause.message : String(cause)}`,
          { cause }
        );
      }
      const canonicalPath = path.join(
        canonicalDir,
        `${metadata.id.toLowerCase()}.json`
      );
      await writeFile(canonicalPath, `${JSON.stringify(canonical)}\n`);
      const canon = getOrdinaryBibleCanon(metadata.id);
      // Without an existing artifact, the bundle zips the canonical JSON alone:
      // headings and words of Jesus travel inside it, never as side files.
      const result = await buildBibleResourcePublication({
        canonicalPath,
        outputDir: path.join(stagingDir, metadata.id.toLowerCase()),
        generatedAt: options.generatedAt,
        provenanceSources,
        identity: { versionId: metadata.id, language: metadata.language },
        rights: {
          holder: metadata.attribution,
          termsReference: `config/ordinary-bible-publications.json#${metadata.id}`,
          attribution: metadata.attribution,
          reviewedAt: config.rightsReviewedAt,
          online: metadata.publicOnline === true,
          offline: true
        },
        deliveryCapabilities: {
          onlineAccess: metadata.publicOnline === true,
          offlineDownload: true,
          localDevelopmentAccess: true
        },
        canon: { id: canon.id, orderedBooks: canon.orderedBooks },
        versification: canon.versification,
        offlineEntry: deliveredOfflineEntry(deliveredCatalog, metadata.id),
        ...(offlineArtifact ? { offlineArtifact } : {})
      }).catch((cause: unknown) => {
        throw new Error(
          `ordinary-bible-publication-build-failed:${metadata.id}:${cause instanceof Error ? cause.message : String(cause)}`,
          { cause }
        );
      });
      publications.push({
        id: metadata.id,
        revision: result.manifest.revision,
        publicationRevision: result.manifest.publicationRevision,
        textRevision: result.manifest.revision,
        onlineAccess: result.manifest.deliveryCapabilities.onlineAccess
      });
    }

    await writeFile(
      path.join(stagingDir, "ordinary-bibles.json"),
      `${JSON.stringify({ format: "bible-strong-ordinary-bible-publications", schemaVersion: 1, generatedAt: options.generatedAt, resourceCount: publications.length, publications }, null, 2)}\n`
    );
    await rm(canonicalDir, { recursive: true, force: true });
    await mkdir(path.dirname(outputDir), { recursive: true });
    await rename(stagingDir, outputDir);
    return { outputDir, resourceCount: publications.length, publications };
  } catch (error) {
    await rm(stagingDir, { recursive: true, force: true });
    throw error;
  } finally {
    await rm(canonicalDir, { recursive: true, force: true });
  }
}

const parseArgs = (args: readonly string[]) => {
  const values = new Map<string, string>();
  const allowed = new Set([
    "--generated-at",
    "--output",
    "--source-overrides",
    "--version"
  ]);
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!key || !allowed.has(key))
      throw new Error(
        `ordinary-bible-publications-cli-option-unknown:${key ?? ""}`
      );
    if (!value || value.startsWith("--"))
      throw new Error("ordinary-bible-publications-cli-invalid");
    if (values.has(key))
      throw new Error(
        `ordinary-bible-publications-cli-option-duplicate:${key}`
      );
    values.set(key, value);
  }
  return values;
};

export const parseOrdinaryBiblePublicationArgs = (
  raw: readonly string[]
): {
  generatedAt: string;
  outputDir?: string;
  sourceOverridesPath?: string;
  versionIds?: string[];
} => {
  const args = parseArgs(raw);
  const generatedAt = args.get("--generated-at");
  if (!generatedAt)
    throw new Error("ordinary-bible-publications-generated-at-required");
  return {
    generatedAt,
    ...(args.get("--output") ? { outputDir: args.get("--output") } : {}),
    ...(args.get("--source-overrides")
      ? { sourceOverridesPath: args.get("--source-overrides") }
      : {}),
    // One version, or several separated by commas: a release of the Bibles a
    // change affects.
    ...(args.get("--version")
      ? { versionIds: args.get("--version")!.toUpperCase().split(",") }
      : {})
  };
};

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const firstOption = process.argv.findIndex((argument) =>
    argument.startsWith("--")
  );
  const options = parseOrdinaryBiblePublicationArgs(
    firstOption === -1 ? [] : process.argv.slice(firstOption)
  );
  buildOrdinaryBiblePublications(options)
    .then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    });
}
