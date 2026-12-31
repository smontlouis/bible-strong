# The films of the guide

Seven short films (18 s, 1080 × 1920, French and English) shown by the cards of the guide
(`packages/help-guide`): study a verse, search, the daily meditation, the timeline, the keyboard,
« Mon parcours » and Strobi. They keep the lettering, the pale backgrounds and Strobi of the films
that present the features (design-system README, « A vertical film »).

| File         | What it is                                                                |
| ------------ | ------------------------------------------------------------------------- |
| `shoot.mjs`  | Films the web app frame by frame on a stopped clock                       |
| `shots/`     | One script per film: what is touched, and when                            |
| `films.js`   | The words, the times and the framing of each film                         |
| `film.js`    | The montage they share, drawn by `index.html`                             |
| `render.mjs` | Draws the frames, mixes the music and encodes a film and its poster         |

The five others and most pictures were taken on the public web app, as a guest, on 31 December 2026.

## Making a film again

1. A project folder, outside the repository, with `assets/`: the two Pulp Display fonts (ExtraBold,
   SemiBold), `gsap.min.js` and `strobi-rig.js` (built from `design/video/strobi-rig`).
2. The shots: `node shots/<id>.mjs <fr|en> <project>/plans/<fr|en>`. `strobi-ask`, `reading-map` and
   `cards` need an account: they run on a local web app (port 9191) with `shots/film.patch` applied,
   which plays an example reader and a prepared answer. **Never commit the patched files**:
   `git apply -R --directory=apps/expo design/video/help-guide/shots/film.patch` once the shots are taken.
3. A look at a few moments: `node render.mjs <project> <id> <fr|en> stills 1.5 6 9 12 17`.
4. The film: `node render.mjs <project> <id> <fr|en>` writes `out/<fr|en>/<id>.mp4` and `.webp`.

`shots/cards.mjs` takes the still pictures of the cards that need an account; those that read John 3 take
its answers from a recording of the public app (`HAR=<folder>`). The media host serves
everything under `help/v1/<fr|en>/<card id>.<webp|mp4>`; a file keeps its name for good, so a new
picture of a card already shown needs a new version of the path (`packages/help-guide/src/media.ts`).

The music is cut from the pieces of `design/video/orchestra`, on the bar. Credit: « Piano :
Salamander Grand Piano, Alexander Holm, CC BY 3.0 ».
