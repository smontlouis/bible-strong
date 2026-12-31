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
| `render.mjs` | Draws the frames, mixes the music and encodes: `node render.mjs <id> <fr\|en>` |

The music is cut from the pieces of `design/video/orchestra`, on the bar. Credit: « Piano :
Salamander Grand Piano, Alexander Holm, CC BY 3.0 ».
