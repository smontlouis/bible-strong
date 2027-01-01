# ADR-0137: Lay Tabs of a Group Side by Side

## Status

Accepted. Behind a hidden setting: on the web, and in the applications on in development only.

## Context

On a computer the study workspace shows one Tab at a time, as a phone does. Comparing John 6 with
Matthew 4, or with a commentary, means going back and forth. Tabs and Tab groups are synchronized
between devices, and older applications read the same documents.

Two models were weighed. In the first, a Tab holds several panes: a phone would receive a composite
Tab it has to unfold, applications already installed could not show it, and the History, the audio
and Strobi would all have to look inside Tabs. In the second, the Tab stays the only unit, and a Tab
group remembers which of its Tabs stand side by side.

## Decision

- A Tab group may hold **Tab tables**: `tables?: { id, cols: { w, tabs }[] }[]`, the columns of
  Tabs laid side by side, with their widths. They refer to Tabs by id. `TabGroup.tabs` stays flat.
- The Tabs of a table are neighbours in the group's order, so that a phone goes from one to the next.
- One Tab stays the **active** one, the one the reader works in: shortcuts, Strobi, the selection
  menu, the History and the Reading journal follow it. Tabs are also **visible** when they stand
  beside it. Pressing a column makes its Tab active. The cache of Tabs always keeps the visible ones.
- A Tab changes place by its position alone. It never changes place in the React tree: it would
  load again, and lose its scroll.
- Several Bible pages then share one document on the web. Each marks its own root
  (`data-bible-page`), looks up its verses under it and carries its own `--header-height`.
- The width of the window never changes a stored table. A column is at least 320 px wide, so that
  two still hold beside the side panel on a 1440 px screen. For want of room the last columns take
  turns in one place, with their names above it, and come back once the reader is wide enough.
- In reading mode the active Tab fills the window as a book. The one beside it keeps its page and
  its width out of sight, and so its place.
- Each Tab side by side is a tile of its own, with the canvas showing between them, rather than one
  frame cut in two. With the setting on, the side panel beside a Tab is a tile too. A page alone
  keeps the workspace's frame.
- A table holds four columns at most. A column may stack Tabs, one above another; too low, they take
  turns as well.
- A group whose last table goes writes an empty list, not a missing field: Firestore merges what it
  is sent, and a missing field would leave the former tables.
- « Table » is a word of the code. The interface says « Ouvrir à côté » and « Séparer ».

- A Tab joins those on screen without leaving them: the « + » of the bar under them, or of the
  sidebar's row, opens a new Tab there, and what is chosen in it takes its place, on the passage read
  beside it. « Ouvrir dans un nouvel onglet » opens behind them.
- A Tab enlarged says so: « Réafficher les 2 autres » stands in its header and the others wait by name
  in the bar, as Tabs put away do. A double click on a header enlarges it and brings the others back.
- A bar stands under the Tabs, be there one or several (`ReaderBar.web.tsx`): the « + », the names of the
  Tabs out of sight, and at its right « Annuler » for ten seconds once Tabs were closed, separated or
  taken off the screen. It takes its height from the Tabs and never covers them: a message over the
  text, and names floating above its buttons, were in the way. ⌘Z outside a field brings them back too,
  one action after another (`utils/tabUndo.ts`). There is no bar where nothing can be laid side by side.

### Tabs that float, Tabs put away

- A Tab may leave the columns for a window above them, moved by its header and resized by its edges.
  The others take its room. It is still a Tab of the table, in `cols`: `floats` only gives its window,
  as shares of the reader, so « Remettre en place » finds its column again. It leads or follows as before.
- « Réduire » puts a Tab away, floating or not (`small`): its name waits in the bar under the reader and
  brings it back where it was. It keeps its page and its width, and goes on following. A Tab selected
  any other way comes back too: the active Tab is always on screen.
- One Tab at least stays laid under the windows, whatever is stored (`getLaidColumns`).
- The last window worked in is in front. That order stays on the device; the place of a window does not.
- Under the width of two columns there are no windows: these Tabs take their turn like the others. A
  phone ignores both fields.
- A Tab glides from its column to its window, and shrinks into its name (`useTabMotion.web.ts`). Only
  the transform and the opacity move, so the text is laid out once.

### Following the text being read

- One text of a table leads: the Bible text last pressed. It alone has a blue frame. Pressing a
  commentary, a study or a Strong tab does not change it, and scrolling a text on another passage
  moves nothing.
- The verses selected in it drive the commentaries. None selected, they show its whole chapter and
  the reader goes through them freely: scrolling the text changes nothing there. With one verse or
  several, they show only what bears on these, until the verses are deselected in the text or by the
  cross beside their reference in the commentary. Going to the next verse in the commentary
  selects it in the text. A chapter opened in the text brings them to it.
  A comparison takes the verses selected and keeps the last ones.
- The other Bibles linked to the text show where the verses selected stand in them: a blue bar beside
  each run of verses, in the numbering of that Bible, at the left of its lines or at the right of
  Hebrew. Without a selection there is no bar, and scrolling moves none. Linked texts have one
  selection: verses selected in one replace those selected in the other.
- The lists of the reader's notes and studies keep to the same passage: the notes attached to it, the
  studies that cite it, and those of both that the reader related to it, for the verses selected or for the whole chapter. Nothing is written in the
  Tab: the list is filtered as it is shown (`useReadPassage`). Its chain cut, it shows everything, and
  so does the cross beside the chapter named above it. A note or a study open in a Tab follows nothing.
  A study citing a verse in a Bible numbered otherwise is found; a note is not converted, as in the
  text, where it marks its number in every Bible.
- A Strong tab follows the word pressed in it. Another Bible
  follows only on the same chapter displayed otherwise (version, interlinear, Strong, parallel): the
  two stay level whichever one is scrolled, clicked or not, and change chapter together. A verse
  stands at the same place in both, a third down each tile, whatever its height; towards the start and the end of
  the chapter that height moves little by little, so that both open and end together however long
  each one is (`linkedScroll.ts`). A verse pressed in one brings the others to it, as far down their
  tile as in the one pressed, which stays still. The next scroll goes on from there: the gap with
  the common place closes little by little, and is gone at both ends of the chapter. The
  introduction of a book and a few verses taken out of a chapter do not follow. The rest
  (dictionary, Nave, plans, timeline, search) shows no chain.
- `TabTable.off` lists the Tabs whose chain is cut: they stay where they are. A Tab laid there keeps
  what it shows, so an exact copy and a commentary open elsewhere come with their chain cut. A page
  set aside with « Garder » comes linked, by the same rules: its chain is there to cut. A text that arrives on a chapter already open beside it leaves that one independent.
- `state/tabFollowing.ts` holds these rules, without React. `TabFollowing.web.tsx` applies them:
  linked Bibles align in the document at each frame, without going through the state.

- A commentary beside a text that shows its verse does not repeat it: the chip with the passage has the
  arrows to the next verse instead. The verse comes back once the text no longer shows that chapter in
  that version.
- What follows a change received from another device is not sent back: two devices would answer each other.

### The side panel is for what is passing by

- A link opens in the side panel, which each press reuses. It is one more column, no wider than the
  others. « Garder » lays what it shows beside the others as a Tab; already a Tab, « Voir l’onglet »
  goes to it. A page that no Tab can show has neither.
- A word opens there too, unless a Strong tab follows the text. A verse of a chapter on screen is
  shown in that text, unless it is asked in a version the text does not display. ⌘ or Ctrl with a press opens a Tab behind. `tabRoutes.answer` is where the
  workspace takes a route before it is pushed.
- A note being written is never lost to the next press: it is saved and stays as a Tab.

### A list gives up its place, a text keeps its own

- What is chosen in the list of a Tab (lexicon, dictionary, Nave, studies, notes, commentaries) takes
  the place of the list in that Tab (`state/tabLists.ts`), a study just made as well. A link in a text
  still opens beside it. This replaces ADR-0043 on the web with the setting on; elsewhere an entry
  still opens over the list, with the way back of the system.
- The list stays mounted under the entry (`TabPages.web.tsx`): search, letter and scroll are found
  again as they were, which is what ADR-0043 was made for.
- The way back is the name of the list before the title, « Lexique › Logos ». Without the setting and
  in the application, where such a Tab arrives by sync, the header has its back arrow.

### Verses, quotations and entries sent to a Study on screen

- With a Study on screen, the bar of the verses writes them in it, and so does the key that added them
  to a Study: after the line of its cursor, or at its end while it is only read. The verses already
  selected can be dragged as well, from the text or from the bar, to the gap between two lines
  (`features/studies/drag/`). Text not selected keeps its own drag, which annotates words. The verses
  stay selected, since they lead the Tabs beside.
- An open Study is written by its editor alone (`studyEditors.ts`), not in the store behind it. What
  reaches the store otherwise, from another page or device, joins what is being typed
  (`mergeStudyContent.ts`): the editor used to save its own content over it.
- What is prepared for a Study (its quotations brought up to date) is applied as a change too, never as
  the whole content.
- Everything put in a Study goes there the same way and arrives as a block: what it says or is called,
  where it comes from, and what opens it again. Words selected in a Bible, a commentary, a dictionary
  or Nave article, a Strong definition, a Note or an answer of Strobi make the block of a verse, whose
  `source` names their author (`studyQuotes.ts`). An older application, which does not know it, shows
  the same block named « Matthew Henry, Jean 6:1 » and opens the passage. Words of a Bible have dots
  where their verses are cut. Quotations used to be lines of text, which the editor still opens.
- A whole commentary section arrives by its first words only: some are under copyright, and a
  published Study shows them to everyone. Strong words, Notes, articles and Studies arrive as cards.
- With a mouse a Study has no reading mode: it is written in where its text is pressed, its blocks and
  links open when pressed, and what removes a block shows under the pointer. The cursor is not put in
  it when it opens, and leaves it when another Tab is pressed, so that the keys go to the text read.
  By touch, reading and writing stay apart, and an empty Study opens ready to be written.
- Every block is drawn by one component (`StudyCard.tsx`): the words quoted, then the icon, the name and
  the detail of where they come from, in the color of its universe.
- What is chosen in the command palette opens in a Tab of its own or beside those on screen; the palette
  remembers which, and Shift with Enter goes the other way once.
- The key takes, in this order, the words selected, what the page of the active Tab is about, then the
  verses still selected in a Bible when the Study was pressed after them.
- Every drag has its click, and nothing shows without a Study on screen.

### Headers and the list of Tabs

- With the setting on, every page header is a window's (`WindowHeader.web.tsx`): the icon of what it
  shows, its name, then the chain, the « … » and a cross at the right. There is no back arrow: the
  browser has its own. In the side panel « Garder » stands beside the cross, and the name is in
  italics until the page is kept. `HeaderSurface` says whether a header stands in a Tab, in the
  panel or on a page; sheets and dialogs keep the header they had.
- The cross of a Tab takes it off the screen and leaves it in the list. A Tab alone has none; an empty
  new Tab is closed.
- A Tab moves by its header or by its name in a strip (`TabDrag.web.tsx`), to the same places as
  from the sidebar.
- The sidebar gives one row to the Tabs side by side, which move together from there.
- On a computer a selection shows a thin bar above its first line (`selectionBar/`), which covers one
  line of text where the former menu covered eleven: verses are now also selected for what the Tabs
  beside show of them. The bar takes no focus and leaves the selection when its panel closes, so
  that a note is written and a commentary read with the verses still selected. A chevron on a button
  means another bar behind it, which replaces the first and bears its name; « … » and the forms open
  a panel. Words being annotated have the same bar. A narrow Tab keeps the colors behind one button.
  It is there as long as the selection: in each Tab beside another, though only the active one answers
  the keys, and at the edge of its Tab once the verse is scrolled out of view. It only goes away while
  the selection is being drawn.
  A resource that already follows the text beside it is marked with a dot, and a press points it out
  rather than opening it again.
- A verse pressed stays where it is on a computer: the text only scrolls to a selected verse that is
  out of sight.
- On a computer the versions of a parallel reading keep the normal text size and share the page,
  each up to the width of a chapter read alone; they scroll sideways only once they would be too
  narrow. A window under 768 px and a very narrow tile keep the smaller columns of a phone.
- In a parallel reading each version keeps its own direction: Hebrew from the right in its column,
  a translation from the left, whichever comes first. The page itself, then, stays left to right.
- A button without a text shows its label as the browser's tooltip (`buttonTitle.web.ts`).
- In a browser the Tabs keep one order in the document, whatever their place in the group: an
  element moved among its siblings loses its scroll.

A new Tab offers arrangements ready to use, each drawn as the screen in small: read, two Bibles, a
verse studied, word by word, commentary, sermon (signed in only), everything. The « Nouvel onglet »
button of the sidebar only opens a new Tab. A small screen shows no arrangement.

It stays off until the reader types « Côte à côte » (or its translation) in the command palette and
turns it on, on that browser alone. A web development server starts with it on.

### On a phone, one Tab at a time

- The same Tabs, tables and chains, with no column. Everything here is behind the same setting, on by
  default in development only.
- « Garder » stands in the header of a sheet opened from a Tab: a page, the commentaries or versions of
  a verse, the entry of a word. The sheet closes, the reader stays on the text, and the Tab waits
  behind it. Already kept, or followed by a linked Tab: « Voir l'onglet ». A page opened from the home
  or from a page of its own cannot be kept beside anything, and only opens in a new Tab.
- The names of the Tabs kept with the active one form a row above the tab bar. The bar grows and
  folds with it, as it does for the small audio player.
- A cut chain shows beside the name in that row: a text already open on the chapter the other one goes
  to keeps its place, and its chain is cut without a press.
- « Garder » in the sheet of a Bible keeps what the sheet shows, in the version and at the chapter chosen
  there, not what it was opened on.
- A word pressed always opens its preview; the Strong tab that follows goes to the word behind it. A
  verse pressed in a Tab that follows opens too, and the text goes to it behind the sheet.
- A linked Bible waits at the verse last selected in the one read. The commentaries stay on the last
  verse selected once it no longer is: on a phone a selection ends with its sheet.
- « Suivre le texte » and « Séparer » are in the « … » of the Tab.
- In the list of Tabs, those kept together stand in a pale frame named after the first of them, on
  whole rows. The cells left empty are items of the list without a Tab: the place of a Tab in the
  group and in the list differ (`gridCells.ts`).

## Consequences

- An application that does not know tables shows their Tabs one at a time, and keeps the field when
  it writes the group back.
- Two devices with windows of different sizes share the same table and its widths.
- Code that asks « is this Tab on screen? » must choose between active and visible.
- The native applications share one Bible page between Tabs on Android: showing two at once there
  is separate work. On a phone they show one Tab at a time.
- Following writes the Tabs that follow, so it synchronizes like any other change of a Tab. The
  word pressed stays on the device.
- Next: two columns on iPad and iPhone Duo.
