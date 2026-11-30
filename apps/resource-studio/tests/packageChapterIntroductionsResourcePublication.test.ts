import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";

import {
  buildChapterIntroductionsDatabase,
  buildChapterIntroductionsResourcePublication,
  validateChapterIntroductionsResourcePublication
} from "../src/packageChapterIntroductionsResourcePublication.js";

const document = (chapter: number, language: "fr" | "en") => ({
  version: "chapter-intro-1",
  book: 43,
  chapter,
  language,
  bible: language === "fr" ? "LSG" : "KJV",
  before: language === "fr" ? "Le chapitre ouvre l’Évangile." : "The chapter opens the Gospel.",
  movements: [
    { start: 1, title: "La Parole", summary: "Au commencement était la Parole." },
    { start: 19, title: "Le témoin", summary: "Jean rend témoignage." }
  ],
  notice: [{ text: "Le mot Parole.", keyword: null }],
  reflection: "Qu’est-ce qui vous éclaire ?",
  model: "anthropic/claude-sonnet-5-5",
  createdAt: "2026-11-29T00:00:00.000Z"
});

const execFileAsync = promisify(execFile);
const sqlite = async (databasePath: string, sql: string) =>
  JSON.parse(
    (await execFileAsync("sqlite3", ["-json", databasePath, sql])).stdout || "[]"
  ) as Array<Record<string, unknown>>;

const writeData = async (
  directory: string,
  languages: Record<string, unknown[]>
) => {
  for (const [language, documents] of Object.entries(languages))
    await writeFile(
      path.join(directory, `chapter-introductions.${language}.jsonl`),
      documents.map((item) => JSON.stringify(item)).join("\n") + "\n"
    );
};

describe("chapter introductions publication", () => {
  it("builds a database and a bundle that validates", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "chapter-introductions-"));
    try {
      await writeData(directory, {
        fr: [document(64, "fr"), document(63, "fr")],
        en: [document(63, "en"), document(64, "en")]
      });
      const database = await buildChapterIntroductionsDatabase({
        dataDir: directory,
        outputPath: path.join(directory, "chapter-introductions.sqlite")
      });
      assert.deepEqual(database.counts, { chapters: 2, documents: 4 });
      assert.match(database.revision, /^chapter-introductions-[a-f0-9]{20}$/);
      const { manifest } = await buildChapterIntroductionsResourcePublication({
        sqlitePath: database.outputPath,
        outputDir: path.join(directory, "bundle"),
        generatedAt: "2026-11-30T00:00:00.000Z"
      });
      assert.equal(manifest.identity.kind, "chapter-introductions");
      assert.equal(manifest.offlineArtifact.entry, "chapter-introductions.sqlite");
      assert.equal(manifest.revision, database.revision);
      await validateChapterIntroductionsResourcePublication(
        path.join(directory, "bundle")
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("writes a rowid table on 16 KB pages that answers the app's query", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "chapter-introductions-"));
    try {
      await writeData(directory, {
        fr: [document(63, "fr"), document(64, "fr")],
        en: [document(63, "en"), document(64, "en")]
      });
      const { outputPath } = await buildChapterIntroductionsDatabase({
        dataDir: directory,
        outputPath: path.join(directory, "chapter-introductions.sqlite")
      });
      assert.deepEqual(await sqlite(outputPath, "PRAGMA page_size"), [
        { page_size: 16384 }
      ]);
      const [table] = await sqlite(
        outputPath,
        "SELECT sql FROM sqlite_master WHERE name = 'chapter_introductions'"
      );
      assert.match(String(table?.sql), /PRIMARY KEY \(book, chapter, language\)/);
      assert.doesNotMatch(String(table?.sql), /WITHOUT ROWID/i);
      const rows = await sqlite(
        outputPath,
        "SELECT document FROM chapter_introductions WHERE book = 43 AND chapter = 64 AND language = 'en'"
      );
      assert.equal(rows.length, 1);
      const stored = JSON.parse(String(rows[0]?.document));
      assert.equal(stored.chapter, 64);
      assert.equal(stored.language, "en");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("keeps the same revision for the same documents in any order", async () => {
    const one = await mkdtemp(path.join(tmpdir(), "chapter-introductions-"));
    const two = await mkdtemp(path.join(tmpdir(), "chapter-introductions-"));
    try {
      await writeData(one, { fr: [document(63, "fr"), document(64, "fr")] });
      await writeData(two, { fr: [document(64, "fr"), document(63, "fr")] });
      const [left, right] = await Promise.all([
        buildChapterIntroductionsDatabase({
          dataDir: one,
          outputPath: path.join(one, "a.sqlite"),
          languages: ["fr"]
        }),
        buildChapterIntroductionsDatabase({
          dataDir: two,
          outputPath: path.join(two, "a.sqlite"),
          languages: ["fr"]
        })
      ]);
      assert.equal(left.revision, right.revision);
    } finally {
      await rm(one, { recursive: true, force: true });
      await rm(two, { recursive: true, force: true });
    }
  });

  it("refuses a chapter missing in one language, and a document the domain refuses", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "chapter-introductions-"));
    try {
      await writeData(directory, { fr: [document(64, "fr")], en: [] });
      await assert.rejects(
        buildChapterIntroductionsDatabase({
          dataDir: directory,
          outputPath: path.join(directory, "a.sqlite")
        }),
        /chapter-introductions-document-missing:43:64:en/
      );
      await writeData(directory, {
        fr: [{ ...document(64, "fr"), language: "en" }]
      });
      await assert.rejects(
        buildChapterIntroductionsDatabase({
          dataDir: directory,
          outputPath: path.join(directory, "a.sqlite"),
          languages: ["fr"]
        }),
        /chapter-introductions-document-invalid:fr:1:CHAPTER_INTRODUCTION_IDENTITY/
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
