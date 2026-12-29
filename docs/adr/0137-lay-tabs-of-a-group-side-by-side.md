# ADR-0137: Lay Tabs of a Group Side by Side

## Status

Accepted. First step on the web, behind a hidden setting.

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
  two still hold beside the side panel on a 1440 px screen. A reader too narrow for two shows the
  active Tab alone, and both again once it is wide enough.
- In reading mode the active Tab fills the window as a book. The one beside it keeps its page and
  its width out of sight, and so its place.
- Each Tab side by side is a tile of its own, with the canvas showing between them, rather than one
  frame cut in two. With the setting on, the side panel beside a Tab is a tile too. A page alone
  keeps the workspace's frame.
- This version shows two columns with one Tab each. A table written by a later version keeps the
  columns it does not show.
- A group whose last table goes writes an empty list, not a missing field: Firestore merges what it
  is sent, and a missing field would leave the former tables.
- « Table » is a word of the code. The interface says « Ouvrir à côté » and « Séparer ».

It stays off until the reader types « Côte à côte » (or its translation) in the command palette and
turns it on, on that browser alone. A web development server starts with it on.

## Consequences

- An application that does not know tables shows their Tabs one at a time, and keeps the field when
  it writes the group back.
- Two devices with windows of different sizes share the same table and its widths.
- Code that asks « is this Tab on screen? » must choose between active and visible.
- The native applications share one Bible page between Tabs on Android: showing two at once there
  is separate work. Nothing changes on iOS and Android.
- Next: the panel for what is only passing by, Tabs that follow the text being read, more columns.
