# « Mon parcours » prototype on the iOS simulator

Captures of PR #637 (branch `claude/project-thread-i5z0j2`, commit `95bcd6b9b`) running natively, scenario « Lecteur fidèle ». Halved from 1320×2868 captures; the full-size ones and two screen recordings (tilt, flip) stay on the Mac in `output/journey-sim-2026-12-12/`.

- Device: simulator `bs-journey-proto` (iOS 27.0), cloned from `bs-template`.
- Dev client: `bible-strong-dev-28.1.10-simulator-5f0afc2.app`, from `~/Builds/bible-strong`. The worktree is at 28.3.19; the lane warned of the runtime gap. The prototype adds no native code, and every screen below ran.
- Metro: port 8084, dev mode.

| File | What |
|---|---|
| `steps-grid.png` | Étapes tab: the eight badges |
| `read-detail.png` | Lire opened, at rest |
| `read-tilt-1.png` … `read-tilt-3.png` | Lire while a finger drags on it (frames from a recording) |
| `read-back.png` | Lire turned over |
| `persevere-detail.png` | Persévérer opened |
| `meditate-detail.png` | Méditer opened (a bronze badge, to compare the ring) |
| `bible-before.png` | Ma Bible tab as first captured (Old/New switch) |
| `bible-after.png`, `bible-after-nt.png` | Ma Bible after the change below: top, and the join with the New Testament |
| `read-detail-lighter-foil.png` | Lire at rest after the cloud's lighter-foil commit `2728bb0fb` |
| `streak.png` | Série tab |

## What was seen

- **Hexagon clip.** The art fills the hexagon to its rounded edge in the grid and in the detail; nothing spills past it.
- **Ring.** The thin inset ring is drawn on every badge. Its colour follows the rank: silver on Lire and Persévérer, bronze on Méditer.
- **Layers.** Backdrop, light and object line up: no offset or seam at rest.
- **Parallax.** During the drag, the badge turns and the object moves against the ring and the backdrop.
- **Foil.** Fine white glitter covers the whole badge even at rest, most visible on light skies such as Lire's. During the drag, a pale sheen washes over the art and lowers its contrast. Neither is a fault; whether it is too strong is a matter of taste.
- **Flip.** A tap turns the badge over in about a quarter of a second, with no blank or doubled frame. The back is dark navy and shows the nine thresholds; the reached ones are tinted by metal and the next one is outlined.
- **Grid size.** In the grid, badges are about 72 pt wide. The objects remain recognisable, but the three table scenes (Garder, Annoter, Construire) are told apart mostly by their colours.
- **Errors.** No red box, no crash. Metro logged no error from the journey screens.

Not checked: the phone's own tilt sensor (a simulator has none), Android, the web build, and the other three scenarios.

## Ma Bible, changed on Stéphane's request

Commits `6d579ea20` and `4b8d3d937` on the local branch `issue/journey-proto`. They are merged there with `2728bb0fb` and are not pushed to the PR branch yet.

- No more Old/New switch: the Old Testament, then the New, each under a small heading with its count.
- Books stuck together: a book's line is as tall as its squares, and books sit one square gap (2 pt) apart.
- Squares grow from 9 to 11 pt and names from 10 to 12 pt. A name is laid over the first line of squares, so it is never clipped and never touches its neighbour.
- The legend and the hint under the map are removed, along with their fr and en keys and those of the removed switch.
- Checked on `bs-journey-proto`: the top of the Old Testament, the Psalms, the join with the New Testament, the end of the page, and opening Proverbs. Typecheck and lint pass.
- A one-line book's touch area is now 13 pt tall (11 pt square + 2 pt gap). It cannot grow without overlapping the next book.
