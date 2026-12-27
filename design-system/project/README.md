Bible Strong is a Bible study app and its public site: Bibles, the Strong lexicon of Hebrew and Greek, dictionaries, commentaries and topics, read side by side. This system covers the public site, the videos, the share cards and the surfaces of the app. The app's two default themes take the site's palettes; its chapter below says how its other themes differ.

Read the rules below, then take every value from `tokens.json`. Never copy a colour, a size or a radius from a screenshot or from another surface.

## Content

- **Two languages, French first.** Every public page exists in French and in English. Write the French first: it is the product's first language.
- **Address the reader as « vous »**, in the imperative: « Lisez la Bible en ligne gratuitement ». In English, plain imperatives: “Read the Bible online”.
- **Sentence case everywhere**, titles and buttons included: « Ouvrir dans l’app », not « Ouvrir Dans L’App ». Only `eyebrow` labels are uppercase, and the CSS does it, not the text.
- **A reference is written as the page prints it**: « Jean 3:16 », book name in the page's language, a colon, no space. The version follows in brackets by its code: « Jean 3:16 (LSG) ».
- **Typographic punctuation.** Curly apostrophe (’), French quotes with their spaces (« … »), an en dash between a title and its qualifier: « Lire la Bible en ligne – versions, numéros Strong et interlinéaire ».
- **Name things by what the reader sees**: « numéros Strong », « interlinéaire », « concordance ». Never the name of a table, a route or a pipeline.
- **No emoji, no exclamation mark, no marketing superlative.** The tone is the one of a study tool: precise, calm, generous. « Un verset. Une étude entière. » is the headline of the home page and the most promotional line allowed; the 2019 tagline is retired.
- **Hebrew and Greek words keep their script**, followed by a transliteration in the sans family for readers who cannot read it.

## Colour

- **One ground, one ink.** Every public surface sits on `canvas`, a very pale blue, with text in `ink`, a midnight blue. Never pure white as a page ground, never pure black as text. `surface` is for cards on the canvas.
- **Blue is the only brand hue**, and it has three jobs that no single value can do. `brand` is for graphics and type of 24px and more: the logo dot, a rule, a progress bar. `cta` fills the one solid button of a view and may carry small text. `accent-ink` is for links and chip labels, on `canvas`, `surface` and `accent-soft`.
- **Never set small text in `brand`**: it reads at 3.3:1 on the canvas. On a `brand` fill, label in `ink`, never in white.
- **`muted` is for what supports the text**: eyebrows, verse numbers, captions. Body text is never muted.
- **`mark` is the only highlight**: a pale yellow behind a searched or examined word, whose text stays `ink`.
- **`words-of-jesus` is reserved** for the words of Jesus in reading text. It is not an error colour and not an accent.
- **The `universe-` colours identify a kind of resource in the app** (Strong, dictionary, topics, commentaries, references, Bible). Use them for an icon or a badge at a 12% tint, never for text on the canvas. The app defines their values per theme in `apps/expo/src/themes/`.
- **The `bible-part-` colours stand for a part of the Bible** (Pentateuch, history, poetry, prophets, Gospels, Acts and letters, Revelation) on the cover of the audio player: a ground, its ink, and an accent for the large chapter number and the progress bar. Each has a light and a dark value; the app reads them in `apps/expo/src/themes/bibleBookColors.ts`. They tint nothing else.
- **The `world-` tints are grounds for illustrations**: one per section of the landing page and per chapter of a video. They never tint an interface control. The illustration style itself is ruled by `docs/design/illustrations.md`.
- **The `kids-` colours belong to the children's section** (Bible Strong Kids, `/kids` on the site): warm paper, brown ink, an orange accent, and one colour per starting age. Nothing outside the section uses them. The site holds its copy in `apps/site/src/kids-pages.css`. The app's section shares the light colours in `apps/expo/src/features/kids/kidsTheme.ts` and looks the same by day and by night; the dark values serve the site only.
- **Both themes are designed.** Dark is not an inversion: the canvas turns to a deep blue-black, the blues lighten, and the button label turns dark. Take the dark value of each token; do not derive it.

The blues were settled in October 2026: `blue-brand` for graphics, `blue-button` for what carries text, `blue-ink` for links. Three older values remain in code and are to be replaced when their file is next touched: `#496fda` (`--resource-accent` and `--landing-accent` on the site, now `blue-brand`), and `#385dae` and `#315fcf` (text accents in the videos' `frame.md`, now `blue-button`).

## Type

- **Two families in fixed roles.** The serif family (Literata) is for what is read: page titles, Bible text, definitions, articles. The sans family (Pulp Display) is for what is operated or scanned: navigation, buttons, chips, labels, numbers, and every heading of a video.
- **On a page, titles are not bold.** A page title is `title` at weight 400; the size does the work. On a share card and in a video, titles are sans at weight 800. Inside a page, a section heading is `heading`, sans at weight 600.
- **Reading text is `prose`**, at a line height of 1.75, in a column of `measure` at most. A verse shown alone takes `passage`. Never justify it and never set it in the sans family.
- **The children's section has its own letters**: Grandstander for titles (`kids-title`) and Andika, drawn for children who learn to read, for everything else (`kids-text`). Nothing outside the section uses them.
- **What is set inside the text but is not the text switches family**: verse numbers and Strong references are sans, 0.72em, weight 600 (`verse-number`).
- **Weights in use**: 400 and 600 on pages, 500 for eyebrows, 800 for the headings of videos and the reference of a share card. Emphasis in prose is weight 600, never 700.
- **Eyebrows** are `eyebrow`: uppercase, tracked at 0.14em, in `muted`, above a title.
- **Until Pulp Display arrives**, the site falls back on Arial scaled to its width, so that lines do not move. Keep that fallback when adding a page.

## Shape, depth and layout

- **Round, never sharp.** Cards take `radius-xl`, buttons and chips `radius-pill`, a Strong reference `radius-sm`, a highlight `radius-mark`. No square corner anywhere.
- **Flat.** Depth comes from the lighter `surface` and a 1px `line` border. The only shadow is `shadow-reference`, the halo of a Strong reference in the text. The header is the canvas at 88% over a 12px blur.
- **One column.** A reading page is a single column of `measure` under a sticky header of `header-height`, with a side gutter of `space-5`. Spacing follows the 4px steps of the `space-` scale.
- **One solid element per view**: the `Button`. Everything else is text, a chip or a card.
- **Motion is short and serves reading**: 180ms with an ease-out curve on a control, nothing that loops, nothing on the text.

## The mark

The mark is a white disc, a grey ring lit from the top and a dot in `brand`. It carries its own disc and reads on any ground. Rules and files are in the `Logo` card and in `assets/Logos/README.md`. The 2019 icon, whose dot is `blue-legacy-logo`, is retired: the header of the site shows the mark, and its favicon (`icon-144.png`) is drawn from it.

## Icons

Icons are outline icons from Lucide, in the colour of the text beside them. Small inline arrows (a menu chevron, a back arrow) are drawn inline as SVG at a 1.8px stroke with round caps and joins. No filled icon, no emoji, no icon without a visible or spoken label. One exception: the transport of the audio player (play, pause, the chapter before and after) uses Ionicons' filled glyphs, as media players do.

## The app

The app shares the site's shape and depth, and its default themes take the site's palettes: Blanc the light one, Sombre the dark one, both with `blue-brand` as their `primary`, the blue of the mark and of every button. Noir keeps the same blue on pure black for OLED screens; Sépia, Nature, Soleil couchant, Mauve and Forêt keep an accent of their own. Two values depart from the site, because a card of the app carries no outline: Sombre sets its cards on the site's `surface-raised`, and sets its text a notch softer than `ink` for long reading at night. The eight themes live in `apps/expo/src/themes/` and nowhere else: the store keeps no palette, only the highlight colours a reader repaints, so a change of a palette reaches every reader. Every rule below holds in each theme.

- **Three levels.** `canvas` is the ground of a page. `surface` is a card on the canvas. `surfaceRaised` is what floats above the page: a popover, a floating bar. The surface is the lighter one in every theme, dark ones included; take each palette's values, never derive one level from another.
- **Text in the accent hue is `link`.** Each theme's `primary` (blue in Blanc, Sombre and Noir, teal in Mauve, green in Forêt, pink in Nature) is for fills, icons, rules and type of 24px and more: as small text it reads at 2:1 to 3.5:1 in the light themes. A link, « Voir tout », the label of a selected chip or tab, a link in HTML or in an answer of the assistant take `link` (`text-link`), which keeps the theme's hue and reads at 4.5:1 or more on `canvas`, `surface` and `surfaceRaised` in every theme. In Blanc and Sombre it is the site's `blue-button` of that theme.
- **Three kinds of page.** A hub or a settings page (home, More, profile, FAQ, downloads, theme, plans) sits on `canvas`, its content grouped in cards. A study page (a Strong entry, a commentary, a biblical figure) sits on `canvas` too: each section is a section title above its card, the controls between sections (anchors, filters, a level switch) stay on the canvas, and no card holds another. The studies are the one grid: each study is a card on the canvas that shows its first lines, as a document would. A continuous list (lexicon, dictionary, topics, notes, highlights, bookmarks, history, search results, the full concordance of a word) runs full width on the page ground, `background`, with no card. The page's root container (`Container`, `SafeAreaBox`, `FormSheetScreen`) carries that ground, so the status bar and the space above the tab bar follow it.
- **A wide page sets two columns, and keeps one in place.** On the Web, a page that gets 1000 points or more may split: what the reader came for scrolls in one column, and what goes with it stays beside it while it fits in the window. The home and the plans keep the reader's own part on the left; a Strong entry sets its concordance on the right; a Nave topic, a dictionary article and a timeline event set their study links on the right; a person or a place keeps its portrait on the left, a commentary its verse, a commentary's chapter its presentation. The page's header takes the width of the two columns. The page measures itself, not the window, so a side panel or a second tab beside it brings it back to one column, and the native apps always keep one. Build it with `useWidePage`, `WidePageFrame` and `SplitColumns` of `apps/expo/src/common/ui/`; nothing between the columns and the scroll view may clip its overflow.
- **The sidebar button keeps its corner.** On a tablet, the button that shows and hides the sidebar sits over the top left of every page. A page header is `Header` or `FiltersHeader`, which leave it its 44 points; a header of its own, or anything set at a page's top left, pads its left with `useWorkspaceHeaderInset()`. A sheet or a side panel opens away from that button and clears the room with `WithoutWorkspaceHeaderInset`.
- **A sheet is glass.** It sets no background, so that on iOS the system glass shows the page through it while it covers part of the screen. What it holds sits in translucent wells (`SheetWell`: `lightGrey` at 50%, radius 12, no outline), never in opaque cards, and rows inside a well are split by hairlines. Only a sheet that holds a long list, such as a selector of books or versions, may set the opaque `reverse` so that its rows stay legible at full height.
- **A page that scrolls runs to the bottom edge.** Its content slides under the home indicator and the tab bar; the scroll view keeps that space at the end of its content (`usePageBottomInset()`), the page does not reserve it. Only a page with fixed content at its bottom, such as a form or a toolbar, reserves it (`reserveBottom`).
- **A card's edge is its contrast.** A card in the flow takes no border and no shadow. Rows, in a card or in a list, are split by a `separator` hairline that starts where the row's text starts.
- **A border carries a meaning**: a text field, a selected item, a drop zone in dashes. It never outlines a card.
- **One shadow**, `floatingShadow`, and only for what floats: a floating button or bar, a popover, a tab preview.
- **Radii come from one scale**: 4 for a mark, 8 for a tile (icon tile, thumbnail), 12 for a field or an inner panel, 16 for a card, 24 for a sheet or a hub's large card, and the pill for buttons and chips.
- **One section title**: 13px in `grey`, sentence case, regular weight, set on the canvas above its card. In a continuous list it heads its rows from their 20px margin; an alphabetical index letter is such a title. A hub may open with a large title in the title family, and group its sections under large headings in that family (home, new tab, plans); inside a group, each section keeps the small title.
- **Icon tiles** are 30px squares at radius 8, filled with the icon's colour at 12%. A resource takes its universe colours.
- **An item of a resource looks the same everywhere.** A dictionary article, a Nave topic, a timeline event or a Strong entry wears the mark of its resource, wherever it is listed: `ResourceTile` on a row, the icon at the head of a pill in a dense place such as the study of a verse. A person or a place wears its portrait. What the reader makes keeps the icon of `personalContent`. Nothing under the title repeats what the mark says.
- **One article per word.** A list names a dictionary article once, whichever dictionaries hold it: the article opens on the others. The name of a dictionary only appears to tell apart two articles of one name.
- **The interface is set in Pulp Display**, as on the site: the theme's `text` and `title` faces, and the reader's labels and titles (`INTERFACE_FONT`). What is read keeps the reader's chosen face, Literata by default, and so do Hebrew and Greek words. A transliteration (ʾĕlōhîm) is set in Literata (`transliterationTextStyle`), which holds the half rings, breves and macrons that Pulp Display lacks. The app's files come from a kit that lost the metrics, weights and italic flags of the site's originals, which place the text in a pill and let iOS pick a face: write them with `apps/expo/scripts/pulp-display-metrics.py`, never copy a file of the kit as it is. The native apps build the font in (`app.config.ts`) and the shared `Text` and `TextInput` (`~common/ui/InterfaceTextInput`) set it; a text nested in another inherits its parent's face. The web serves it from `apps/expo/public/fonts` with the site's width-matched Arial fallback, and a DOM component loads it in the native web view with `useInterfaceFontInDOM`.
- **Literata Book is built into both native apps under that name** (`app.config.ts`), so the first screen already has it; on Android it used to wait for a deferred load and the onboarding came out in Roboto. The app ships a single upright regular face: a Literata title takes no weight or style, and never spreads `titleFontStyle`, whose bold iOS ignores.
- **Build with the shared pieces** of `apps/expo/src/common/ui/`: `Card`, `ListSection` and `ListRow`, `IconTile`, `ResourceTile`, `SheetWell`, and `radii` and `floatingShadow` in `surfaces.ts`. `yarn agents:styles:check` refuses a radius off the scale, a hand-written shadow, text in `primary` and a back button (`~common/Back`) in a file that neither reads nor clears the sidebar button's room; the departures that remain are counted per file in `scripts/agents-surface-baseline.json`, and the counts only go down.

## The other surfaces

- **A page of the site.** The rules above are its rules. Its styles live in `apps/site/src/resource-pages.css` (`--resource-*` variables) and `apps/site/src/styles.css` (`--landing-*` variables). A chip of a resource takes the marks of the app through `ResourceMark`; Nave lightens in the dark theme like the app's dark palettes.
- **A video frame.** 1920 by 1080, on `canvas`, in two columns: the explanation on the left, the real screen on the right. Headings are `frame-heading`, text is `frame-body` in a block of 740px at most. One `brand` accent, no second hue, no shadow. Screens are real captures, never redrawn.
- **A share card.** 1200 by 630, the image shown when a link is shared. One frame serves every kind of page; the `ShareCardBible`, `ShareCardStrong`, `ShareCardStudy`, `ShareCardTimeline` and `ShareCardSite` cards show each of them. The generator cannot read the site's CSS: it takes its values from `tokens.json`.

## When a value changes

`tokens.json` is the reference. The site and the videos do not read it yet: they hold their own copies of these values, in the files named above and in each video's `frame.md`. When a value changes here, change it there in the same pull request, and the other way round.
