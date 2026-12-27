# pagecurl (vendored)

The curl geometry of [pagecurl](https://github.com/deebov/pagecurl) by Dilshod Turobov, MIT
licence (`LICENSE`), copied from commit `5c8eb6b`: `packages/core/src/animation.ts` and
`packages/core/src/geometry/{drive,mesh,float}.ts`, unchanged but for the `.js` import suffixes.

The package is not on npm, and its React Native component turns one React view per page, while
the reader is a single web view: `../curlBook.ts` and `../drawCurl.ts` adapt its book logic and
Skia drawing (`packages/react-native/src/{book,draw}.ts`) to captures of the reader.

Leave these files as they are, so a later version can be copied over them.
