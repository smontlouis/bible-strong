import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
  buildBookIntroductionsDatabase,
  buildBookIntroductionsResourcePublication,
  validateBookIntroductionsResourcePublication
} from "../src/packageBookIntroductionsResourcePublication.js";

const document = (book: number, language: "fr" | "en") => ({
  version: "book-intro-1",
  book,
  language,
  lead: language === "fr" ? "Un court billet." : "A short note.",
  who: {
    short: "L’ancien",
    text: "L’auteur se nomme l’ancien.",
    note: null,
    views: null
  },
  forWhom: { short: "Gaïus", text: "Un ami fidèle." },
  when: {
    short: "Fin du Ier siècle",
    story: "Une situation.",
    views: [{ claim: "Vers 90 apr. J.-C.", detail: "Par la tradition." }]
  },
  why: {
    short: "L’accueil",
    text: "Pour soutenir Gaïus.",
    setting: "Des frères itinérants.",
    quote: null
  },
  outline: [
    {
      start: { chapter: 1, verse: 1 },
      title: "Salut",
      summary: "L’ancien salue Gaïus."
    }
  ],
  themes: [
    {
      title: "La vérité",
      text: "Elle se voit.",
      chapters: [{ book, chapter: 1 }]
    }
  ],
  people: [{ id: "Gaius@3Jn.1.1", name: "Gaïus" }],
  places: [],
  events: [],
  writing: null,
  hero: null,
  reflection: "Quelle place votre table peut-elle faire ?"
});

const writeData = async (
  directory: string,
  languages: Record<string, unknown[]>
) => {
  for (const [language, documents] of Object.entries(languages))
    await writeFile(
      path.join(directory, `book-introductions.${language}.jsonl`),
      documents.map((item) => JSON.stringify(item)).join("\n") + "\n"
    );
};

describe("book introductions publication", () => {
  it("builds a database and a bundle that validates", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "book-introductions-"));
    try {
      await writeData(directory, {
        fr: [document(64, "fr"), document(63, "fr")],
        en: [document(63, "en"), document(64, "en")]
      });
      const database = await buildBookIntroductionsDatabase({
        dataDir: directory,
        outputPath: path.join(directory, "book-introductions.sqlite")
      });
      assert.deepEqual(database.counts, { books: 2, documents: 4 });
      assert.match(database.revision, /^book-introductions-[a-f0-9]{20}$/);
      const { manifest } = await buildBookIntroductionsResourcePublication({
        sqlitePath: database.outputPath,
        outputDir: path.join(directory, "bundle"),
        generatedAt: "2026-11-30T00:00:00.000Z"
      });
      assert.equal(manifest.identity.kind, "book-introductions");
      assert.equal(manifest.offlineArtifact.entry, "book-introductions.sqlite");
      assert.equal(manifest.revision, database.revision);
      await validateBookIntroductionsResourcePublication(
        path.join(directory, "bundle")
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("keeps the same revision for the same documents in any order", async () => {
    const one = await mkdtemp(path.join(tmpdir(), "book-introductions-"));
    const two = await mkdtemp(path.join(tmpdir(), "book-introductions-"));
    try {
      await writeData(one, { fr: [document(63, "fr"), document(64, "fr")] });
      await writeData(two, { fr: [document(64, "fr"), document(63, "fr")] });
      const [left, right] = await Promise.all([
        buildBookIntroductionsDatabase({
          dataDir: one,
          outputPath: path.join(one, "a.sqlite"),
          languages: ["fr"]
        }),
        buildBookIntroductionsDatabase({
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

  it("refuses a book missing in one language, and a document the domain refuses", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "book-introductions-"));
    try {
      await writeData(directory, { fr: [document(64, "fr")], en: [] });
      await assert.rejects(
        buildBookIntroductionsDatabase({
          dataDir: directory,
          outputPath: path.join(directory, "a.sqlite")
        }),
        /book-introductions-document-missing:64:en/
      );
      await writeData(directory, {
        fr: [{ ...document(64, "fr"), language: "en" }]
      });
      await assert.rejects(
        buildBookIntroductionsDatabase({
          dataDir: directory,
          outputPath: path.join(directory, "a.sqlite"),
          languages: ["fr"]
        }),
        /book-introductions-document-invalid:fr:1:BOOK_INTRODUCTION_IDENTITY/
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
