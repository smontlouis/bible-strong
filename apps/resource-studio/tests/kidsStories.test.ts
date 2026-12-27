import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildIndex,
  buildTexts,
  fileKey,
  localizeReference,
  parseTexts,
  type SourceCatalog
} from "../src/kidsStories";

const catalog: SourceCatalog = {
  series: [
    { k: "samuel", h: [{ e: 1, r: ["1Samuel 3:1-21", ""], a: 4, m: 3, n: 2, c: 1, g: [0] }] }
  ],
  people: [{ s: "samuel" }],
  periods: [{ bg: [] }],
  objects: {},
  atlas: {},
  loops: []
};
const words = `# period-1
T: Zeit
D: 1. Samuel

# series-samuel
T: Samuel

# samuel
T: Samuel
D: Der Junge
P: Er schläft im Tempel.

# samuel-1
T: Wer ruft?
P: Samuel schläft.
P: Er wacht auf.
Q: Hörst du gut zu?
N samuel: Samuel | Samuels
`;
const books = { "1 Samuel": "1. Samuel", Genèse: "1. Mose" };

test("writes the words of one language, its references in its own book names", () => {
  const { titles, pages } = buildTexts(catalog, parseTexts(words), "de", books);
  assert.deepEqual(titles.stories["samuel-1"], { t: "Wer ruft?", r: "1. Samuel 3:1-21" });
  assert.deepEqual(pages.stories["samuel-1"], {
    p: ["Samuel schläft.", "Er wacht auf."],
    q: "Hörst du gut zu?",
    x: [["samuel", "Samuel", "Samuels"]]
  });
  assert.deepEqual(pages.people.samuel, { t: ["Er schläft im Tempel."] });
});

test("refuses a story that lost a page, and words nobody reads", () => {
  assert.throws(
    () => buildTexts(catalog, parseTexts(words.replace("P: Er wacht auf.\n", "")), "de", books),
    /KIDS_PAGES: samuel-1/
  );
  assert.throws(
    () => buildTexts(catalog, parseTexts(`${words}\n# samuel-2\nT: Mehr`), "de", books),
    /KIDS_TEXT_UNKNOWN: samuel-2/
  );
});

test("reads one psalm, several books and French spaces", () => {
  assert.equal(localizeReference("Psaume 23", "nl", {}), "Psalm 23");
  assert.equal(localizeReference("Genèse 1:1-2:3", "de", books), "1. Mose 1:1-2:3");
  assert.equal(localizeReference("1Samuel 18:17 à 19:7", "fr", {}), "1 Samuel 18:17-19:7");
  assert.throws(() => localizeReference("Inconnu 3", "de", books), /KIDS_BOOK_NAME/);
});

test("names every picture by its content, and refuses an index with one missing", () => {
  assert.equal(fileKey("p/samuel-1-2", "abc"), "kids/files/p/samuel-1-2.abc.avif");
  assert.equal(fileKey("b/low/03", "abc"), "kids/files/b/low/03.abc.webp");
  const files = { "t/samuel-1": ["a", 1], "p/samuel-1-1": ["b", 1], "v/samuel": ["c", 1] } as const;
  assert.throws(
    () => buildIndex(catalog, {}, files as never),
    /KIDS_PICTURE_MISSING: p\/samuel-1-2/
  );
});
