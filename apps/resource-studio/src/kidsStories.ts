import { createHash } from "node:crypto";

/**
 * The children's stories as the media host serves them (ADR-0133): one index of what no language
 * changes, two files of words per language, and a picture per address that holds its own hash.
 */
export const KIDS_FORMAT = "bible-strong-kids";
export const KIDS_VERSION = 1;
export const KIDS_LANGUAGES = ["fr", "en", "es", "pt", "de", "it", "nl"] as const;
export type KidsLanguage = (typeof KIDS_LANGUAGES)[number];

/** The workshop's own catalogue; its words come from the text files, not from here. */
export type SourceCatalog = {
  series: {
    k: string;
    h: { e: number; r: [string, string]; a: number; m: number; n: number; c: number; g: number[] }[];
  }[];
  people: { s: string }[];
  periods: { bg: unknown[] }[];
  objects: unknown;
  atlas: unknown;
  loops: unknown;
};

/** [hash, bytes, ThumbHash] of a picture, by its name without extension (`p/noel-1-3`). */
export type KidsFile = [hash: string, bytes: number, thumbhash?: string];

export const hashOf = (bytes: Buffer | string) =>
  createHash("sha256").update(bytes).digest("hex").slice(0, 12);

/** Painted pages and portraits are AVIF; the path and its loops, drawn while a finger scrolls, WebP. */
export const extensionOf = (name: string) => (/^[ptvd]\//.test(name) ? "avif" : "webp");
export const fileKey = (name: string, hash: string) =>
  `kids/files/${name}.${hash}.${extensionOf(name)}`;

type Line = { mark: string; text: string };
export type TextBlocks = Map<string, Line[]>;

/**
 * The text files of one language: `# id` opens a block, then one marked line per item. The marks:
 * T title, D description, W warning, P page, Q question or fact, `N slug` the words naming someone.
 */
export const parseTexts = (source: string, into: TextBlocks = new Map()): TextBlocks => {
  let block: Line[] | undefined;
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("# ")) {
      const id = line.slice(2);
      if (into.has(id)) throw new Error(`KIDS_TEXT_TWICE: ${id}`);
      into.set(id, (block = []));
      continue;
    }
    const match = /^([TDWPQ]|N [\w-]+): ?(.+)$/.exec(line);
    if (!match || !block) throw new Error(`KIDS_TEXT_LINE: ${line.slice(0, 80)}`);
    block.push({ mark: match[1], text: match[2] });
  }
  return into;
};

/** French puts a space before its double punctuation: one that never starts a line. */
const typeset = (language: KidsLanguage, text: string) =>
  language === "fr" ? text.replace(/ ([»:;?!])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : text;

/** One psalm is not the book of Psalms. */
const PSALM: Record<KidsLanguage, string> = {
  fr: "Psaume",
  en: "Psalm",
  es: "Salmo",
  pt: "Salmo",
  de: "Psalm",
  it: "Salmo",
  nl: "Psalm"
};

/** « 1Samuel 4:1-22 » in the names of the application's own books, from its translation file. */
export const localizeReference = (
  reference: string,
  language: KidsLanguage,
  books: Record<string, string>
) =>
  // One range is written in words in the workshop's catalogue (« 18:17 à 19:7 »).
  reference.replace(/ à (?=\d)/g, "-").replace(/(?:([123]) ?)?(\p{Lu}[\p{L}]+)/gu, (_, number: string | undefined, name: string) => {
    if (name === "Psaume") return PSALM[language];
    const book = number ? `${number} ${name}` : name;
    if (language === "fr") return book;
    const translated = books[book];
    if (!translated) throw new Error(`KIDS_BOOK_NAME: ${book} (${language})`);
    return translated;
  });

const oneOf = (lines: Line[], mark: string) => lines.find(line => line.mark === mark)?.text;
const allOf = (lines: Line[], mark: string) =>
  lines.filter(line => line.mark === mark).map(line => line.text);

/** What the path, the lists and the search read, then what a story or a person's card reads. */
export const buildTexts = (
  catalog: SourceCatalog,
  blocks: TextBlocks,
  language: KidsLanguage,
  books: Record<string, string>
) => {
  const used = new Set<string>();
  const block = (id: string) => {
    const lines = blocks.get(id);
    if (!lines) throw new Error(`KIDS_TEXT_MISSING: ${id} (${language})`);
    used.add(id);
    return lines.map(line => ({ ...line, text: typeset(language, line.text) }));
  };
  const title = (id: string) => {
    const text = oneOf(block(id), "T");
    if (!text) throw new Error(`KIDS_TITLE_MISSING: ${id} (${language})`);
    return text;
  };
  const header = { format: KIDS_FORMAT, version: KIDS_VERSION, language };
  const stories = catalog.series.flatMap(series => series.h.map(story => ({ series, story })));
  const slugs = new Set(catalog.people.map(person => person.s));

  const titles = {
    ...header,
    periods: catalog.periods.map((_, index) => {
      const id = `period-${index + 1}`;
      return { t: title(id), d: oneOf(block(id), "D") ?? "" };
    }),
    series: Object.fromEntries(
      catalog.series.map(series => [series.k, title(`series-${series.k}`)])
    ),
    stories: Object.fromEntries(
      stories.map(({ series, story }) => {
        const id = `${series.k}-${story.e}`;
        const w = oneOf(block(id), "W");
        const r = localizeReference(story.r[0], language, books);
        return [id, { t: title(id), r, ...(w && { w }) }];
      })
    ),
    people: Object.fromEntries(
      catalog.people.map(({ s }) => [s, { n: title(s), d: oneOf(block(s), "D") ?? "" }])
    )
  };
  const pages = {
    ...header,
    stories: Object.fromEntries(
      stories.map(({ series, story }) => {
        const id = `${series.k}-${story.e}`;
        const lines = block(id);
        const p = allOf(lines, "P");
        if (p.length !== story.n) throw new Error(`KIDS_PAGES: ${id} (${language}) ${p.length}`);
        const q = oneOf(lines, "Q");
        if (!q) throw new Error(`KIDS_QUESTION: ${id} (${language})`);
        const x = lines.flatMap(({ mark, text }) => {
          if (!mark.startsWith("N ")) return [];
          const slug = mark.slice(2);
          if (!slugs.has(slug)) throw new Error(`KIDS_PERSON: ${slug} in ${id}`);
          return [[slug, ...text.split("|").map(word => word.trim())]];
        });
        return [id, { p, q, x }];
      })
    ),
    people: Object.fromEntries(
      catalog.people.map(({ s }) => {
        const q = oneOf(block(s), "Q");
        return [s, { t: allOf(block(s), "P"), ...(q && { q }) }];
      })
    )
  };
  const unused = [...blocks.keys()].filter(id => !used.has(id));
  if (unused.length) throw new Error(`KIDS_TEXT_UNKNOWN: ${unused.slice(0, 5)} (${language})`);
  return { titles, pages };
};

/** The index: ages, pages, people met, the painted path, and every picture's address. */
export const buildIndex = (
  catalog: SourceCatalog,
  entities: Record<string, { u?: string | null }>,
  files: Record<string, KidsFile>
) => {
  for (const { k, h } of catalog.series)
    for (const { e, n } of h)
      for (const name of [`t/${k}-${e}`, ...Array.from({ length: n }, (_, i) => `p/${k}-${e}-${i + 1}`)])
        if (!files[name]) throw new Error(`KIDS_PICTURE_MISSING: ${name}`);
  return {
    format: KIDS_FORMAT,
    version: KIDS_VERSION,
    series: catalog.series.map(({ k, h }) => ({
      k,
      h: h.map(({ e, a, m, n, c, g }) => ({ e, a, m, n, c, g }))
    })),
    people: catalog.people.map(({ s }) => {
      if (!files[`v/${s}`]) throw new Error(`KIDS_PICTURE_MISSING: v/${s}`);
      const entity = entities[s]?.u;
      return entity ? { s, u: entity } : { s };
    }),
    periods: catalog.periods.map(({ bg }) => ({ bg })),
    objects: catalog.objects,
    atlas: catalog.atlas,
    loops: catalog.loops,
    files
  };
};
