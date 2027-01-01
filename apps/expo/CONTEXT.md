# Study workspace context

## Glossary

**Bible version** — A translation or source text identified by a stable code, such as `LSG`, `KJV`, `BHS`, or `SBLGNT`.

**Bible resource kind** — The nature of a Bible version: translation, original-language text, or interlinear resource.

**Verse key** — The identifier of one verse, read in a named versification: the same key can name
different verses in two Bibles that number them differently.

**Versification** — How a Bible or a verse-keyed resource numbers its chapters and verses. Keys of
two versifications are converted through `org` (ADR-0120).

**Book introduction** — The page before the first chapter of a book: what the book is, who wrote it, for whom, when and why, its outline, themes, people, places and events. A reader position, not a chapter: no verse belongs to it (ADR-0121).

**Chapter introduction** — Strobi's introduction at the head of one chapter. Not to be confused with a Book introduction. Read from the installed copy when a Bible is installed, else from the study assistant (ADR-0122).

**Selected verses** — The current verse selection on which the reader can perform study actions.

**Reader intent** — What the reader asks of the study workspace from the Bible text (open a study object, select verses, annotate words, change chapter, install a Bible version), independent of the gesture that expressed it and of how the text is drawn.

**Highlight** — A verse-level visual mark owned by the user.

**Word annotation** — A user-owned visual or semantic mark attached to a word or word range.

**Note** — User-authored text that can stand alone or be connected to other study objects.

**Annotation note** — A Note that belongs to one Word annotation and follows its lifecycle.

**Tag** — A reusable user-owned label for organizing study objects.

**Bookmark** — A named marker for one Bible location.

**Relation** — A typed connection between two openable study objects.

**Relation endpoint** — An openable study object that can participate in a Relation, such as a verse, Note, Study, Strong entry, or external link.

**Study** — A rich-text document authored by the user and connected to their wider study material.

**Reading plan** — An ordered program of Bible readings, meditations, media, or teaching units.

**Custom plan** — A Reading plan the reader builds in the plan creator, from whole books or passage by passage; its participation keeps the recipe it is rebuilt from on every device, and may read only on some weekdays (ADR-0126).

**Plan participation** — A reader's progress through a Reading plan, with a chosen start date and a fixed calendar when scheduled.

**Plan streak** — The days of a Plan participation's calendar read in a row up to today, or up to yesterday while today's reading is still ahead.

**Meditation collection** — An editorial book of daily readings assigned to calendar dates rather than to a reader's start date.

**Daily-reading source** — The reader's choice between the verse meditation of the day and one Meditation collection.

**Verse meditation** — A meditation written for Bible Strong on one passage of up to three verses: a hook, two parts with an original-language word, a prayer and two or three open questions, in French on the Louis Segond and in English on the BSB. One a day, from a calendar of 366 days and a reserve for « Changer de verset ».

**Daily-reading file** — One collection of daily readings (the verse meditations of a language, or one Meditation collection cut into cards) as published on the media host and kept by the device (ADR-0118).

**Plan slice** — One reading or teaching unit inside a Reading plan.

**Plan element** — One passage, text, image, or video of a Plan slice, opened and read on its own.

**Plan mode** — The Bible reader held within the passage of a Plan element until the reader leaves the mode.

**Strong entry** — A Hebrew or Greek lexical entry identified by a Strong number.

**Strong verse context** — The passage, selected surface word, and optional morphology carried when a Strong entry is opened from Bible reading.

**Interlinear** — An original-language Bible presentation aligned with lexical, grammatical, or translated information.

**Nave topic** — A topical Bible entry from Nave's Topical Bible.

**Resource identity** — The durable identifier of one independently distributable editorial resource.

**Resource revision** — The immutable content-derived identifier of one published edition of a Resource identity.

**Offline copy** — Complete resource content deliberately installed on the device for use without a network connection. iOS, Android and the desktop app install them; the browser does not.

**Desktop app** — The study workspace on macOS, Windows and Linux: the web interface run by the desktop shell (`apps/desktop`), with Offline copies (ADR-0107).

**Query cache** — Temporary reuse of resource query results; it is not an Offline copy.

**Resource availability** — The user-relevant state of a resource across independent online-access and Offline-copy dimensions.

**Tab** — One open working surface in the study workspace.

**Bible audio player** — The one player of the app that voices a Bible chapter, with one of the version's Bible recordings or the device's voice. It holds its own passage, whatever the Tabs show; a Bible Tab starts it on the passage it shows and turns its pages with it until its reader goes elsewhere (ADR-0116).

**Bible recording** — One voicing of a Bible version streamed from its publisher, such as the LSG read or the LSG dramatized. A version has none or many; a catalog on the media host lists them, with the books each covers. The device's voice is not a Bible recording (ADR-0117).

**Tab group** — A persisted collection of Tabs with one active Tab.

**Tab table** — Tabs of one group laid side by side in the wide web workspace, with the width of each column. The Tabs stay ordinary Tabs of the group: one is active, the others are only visible, and a phone shows them one at a time. The interface never says « table » (ADR-0137).

**Leading text** — The Bible text of a Tab table the reader last pressed, framed in blue. The Tabs whose chain is on follow it: commentaries and comparisons its verse, a Strong tab the word pressed, the same chapter in another version its scroll. Scrolling another text or pressing another kind of Tab does not change it (ADR-0137).

**Side panel** — What is only passing by beside the Tabs of the web workspace: a word, a reference, a note. The next press reuses it, unless « Garder » makes a Tab of it (ADR-0137).

**Incoming link** — The address a browser page of the workspace was opened on from elsewhere (another site, a message, the address bar), not by a reload. When it names a resource a Tab can show, it opens as a Tab, or selects the Tab already showing it, and leaves the address (ADR-0108).

**Timeline stage** — The whole timeline drawn on one axis, as the public site draws it: the thirteen periods with their scenes, every dated event of the publication on a lane above the axis, and the strip of the periods to go anywhere. An event opens in its sheet, and the stage under the sheet follows the event it shows (ADR-0097).

**Timeline painting** — The picture of a timeline event or period, painted for the application. It stands in for the pictures of the publication, whose real documents stay beside it; the rest of the publication's pictures are no longer shown. Paintings are artwork: a catalog on the media host says which exist, not the Timeline resource, and they have no Offline form (ADR-0096).

**History** — A device-local list of the entities that open in a Tab and that the reader has had on screen: Bible chapters, Strong, dictionary and Nave entries, commentaries, timeline events, Studies, Notes, Reading plans and meditations. It keeps one entry per entity (per chapter whatever its version) and a separate bound per kind; deleted Studies and Notes drop out of it. It is independent from Tab persistence and from the Expo Router back stack, and is cleared when the current account session ends. The home shows its latest entries. The History page also shows it as a calendar, one tile per day, from the **Visit log** and everything else that is dated (ADR-0135).

**Visit log** — What was on screen, kept by civil day on the device: the same entities as the **History**, once per day instead of once in all, so that a chapter opened on Monday and again on Friday stays on both. It starts from what the History still knew, has no retention limit, and is erased with the History. It feeds the History's calendar only; it says nothing of what was read, which is the **Reading journal**'s.

**Reading journal** — The dated record of what the reader did with the Word, by civil day: chapters read (detected from coverage and time on the page, or 80 % heard), meditations completed, plan days completed. It grows only, is synced per year for an account, and is the ground of « Mon parcours »: Ma Bible, the Série and its lamp are computed from it, never stored (ADR-0128). It also holds the chapters the reader marks as read outside the application (« J'ai lu ailleurs »), the only part that can be taken back (ADR-0132). Distinct from **History**, which lists what was on screen.

**Guest session** — A period without an authenticated account in which locally created study data belongs to the device user.

**Guest adoption** — The one-time assignment of eligible Guest-session data to a genuinely new account before account hydration.

**Assistant conversation** — A private account-owned sequence of complete question/answer turns, synchronized through Firestore independently of the assistant model service.

**Premium** — The one paid plan of Bible Strong, held by an account rather than by a device or a store account: bought on one surface, it applies wherever the account signs in. It frees the study assistant from its daily limit. Former sponsorships and donors' grants are Premium too (ADR-0110).

**Sales channel** — Where a surface sells Premium: the App Store in the iOS app and the Mac App Store build, Google Play in the Android app, and a web checkout run by Stripe on the Web, in installer builds and from the public site. A surface offers only its own channel.

## Avoid

- Use **Book introduction**, not “chapter 0”, for the page before the first chapter: no data names a chapter 0.
- Use **Offline copy**, not “offline cache”, for a deliberately installed complete resource.
- Use **History**, not “recently viewed content”, for the list of consulted chapters and entries.
- Use **Strong entry**, not “Strong word”, when referring to the lexical object.
- Use **Relation endpoint**, not “relation item” or “linkable thing”.
- Use **Reader intent**, not “bridge action”, “dispatch action” or “DOM message”.
- Use **Bible version** for a readable Bible source; reserve **Resource identity** for publication and delivery lifecycle discussions.
- Use **Premium**, not “Pro”, “Plus”, “sponsor tier” or “subscription”, for the paid plan; a subscription is one way of holding it.

Detailed product invariants and implementation references live in `../../docs/study-workspace-domain-reference.md`.
