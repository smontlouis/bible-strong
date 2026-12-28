# Study assistant

The assistant has one conversation core and two presentations: the web modal described
below and the native sheet. Both are opened by the Strobi avatar.

## Native sheet (iOS, Android)

Entry: `AssistantLauncher.tsx`, mounted in `FullAppRuntime.tsx`; the web launcher is its `.web`
counterpart. It uses `@assistant-ui/react-native` (pinned to the release that shares
`@assistant-ui/core` with the web package) with the same external-store runtime, the same
`useAssistantSession` hook and the same Firestore repository as the web modal. A conversation
started on one platform continues on the other.

What is shared and what is not:

- Shared: `useAssistantSession.ts` (history, the single cancellable run, the reading-context
  preference), `conversationRun.ts`, `conversations.ts`, `conversationMemory.ts`,
  `conversationRepository.ts`, `client.ts`, `assistantActions.ts`, `resourceContext.ts`,
  `readingContextSources.ts`, `toolActivity.ts`, `dictationAdapter.ts`, the widget data helpers
  and `packages/ai-contract`. Presentation state (open sheet, history view, dictation,
  diagnostics) stays in each launcher.
- Native only: the sheet, composer, history, message renderer, tool timeline and one native
  file per study widget, next to its `.web.tsx` counterpart. The two presentations of a widget
  repeat its query; change both when a widget's data rule changes.
- Not on native: the development diagnostics panel and the widget playground.

Presentation. The sheet is a `Sheet` (TrueSheet) at full height: header, conversation list and
a composer footer that rides the keyboard. It stays mounted while hidden, so a running answer
survives closing it and the avatar shows it is still thinking. The avatar sits above the
reader's chapter controls. `MoreScreen` opens the same sheet; the `/study-assistant` route
only opens it over the previous screen.

Navigation. A native sheet cannot stay above a pushed screen. `PushRouteGateContext`
(`~navigation/pushRouteGate`) lets `usePushRouteOnce` wait for the sheet to close, so shared
components used inside widgets (Strong card, Nave preview, reference paragraphs) navigate
correctly without knowing about the sheet. Tab actions close the sheet the same way. There is
no reference preview popover on native: a passage link opens the passage, and a cited source
opens `SourceExcerptSheet` with its excerpt and a way to the full resource.

Markdown. `AssistantMessageMarkdown.tsx` renders with `react-native-streamdown`: `remend` closes
Markdown that is still streaming on a worklet thread, and `react-native-enriched-markdown` draws
it. The native renderer takes text, not a syntax tree, so `linkifyBibleReferences.ts` writes
Bible references as links in the source itself (code, existing links and a link still being
streamed are left alone).

Reading pace (2026-11-08, both presentations). The model writes far faster than anyone reads, so
`answerReveal.ts` sits between the run and the screen and shows the answer word by word: slowly
for its first seconds (`answerPace.slowCharactersPerSecond` for `slowStartMs`, counted from the
first word, card pauses left out), then fast after a smooth ramp (`fastCharactersPerSecond`), so a
long answer takes about ten seconds rather than a minute. The received text is never held back: it
is saved as soon as it is complete, only the screen waits, and the session counts as busy until the
answer is fully shown. A card link is shown at once and the text then waits while the card comes
in from the top down (`widgets/WidgetReveal`: a cover sliding off on native, a `clip-path` on the
web), longer at the slow pace than at the fast one (`widgetPauseMs`, `widgetRevealMs`); a link that
may still become a card is never shown in halves, and a card waits for its place in the text
instead of showing at the end of the message. Stop shows at once everything received, and so does
a new question; an error or an interruption shows what was received without waiting; reduced
motion turns the pace off. Tune it in `answerPace` only. The tool activity is open while the
assistant searches and folds as soon as the first word shows; a tap opens it again.

Progress (2026-11-12, both presentations). The thread's progress line names the step the service
is at (`studySteps.ts`): reading the question, searching the library, thinking, reading, going over
what it read, preparing the answer; a service that names no step shows resources being read. Each
activity line says what its read found when the service sends a summary (`toolActivityDetail`):
how many texts for a library search, never their works or traditions (a debated point is arranged
by understanding, not by church), otherwise the work or entry read.
The summary is saved with the call; older versions of the app ignore it.

Scrolling (2026-11-08, both presentations). The page never follows the text being written. A
question just asked rises to the top of the page and its answer is written below it: on the web
with assistant-ui's `turnAnchor="top"`, on native in `AssistantThread.tsx`, which measures its
cells, keeps room under a short answer so its question can reach the top, holds the question there
until the reader scrolls, and keeps the end in view when the keyboard opens on it. Opening a
conversation shows its last question at the top. A floating button goes to the end of the answer.

Scripted answers (development). App Check refuses the assistant service in simulators, so
`playground/scriptedAnswers.ts` can answer instead, through the whole real path (run, pace, cards,
scrolling): turn it on from the cards playground (`/ai-widgets`, « Réponses scriptées ») or from
a debugger with `__BIBLE_STRONG_SCRIPTED_ANSWERS__([{ answer, widgets }])`.

Bundle Mode. A worklet can only call an npm module such as `remend` when
`react-native-worklets` runs in Bundle Mode. It is enabled for native bundles in two places:
`babel.config.js` (the Worklets plugin with `bundleMode` and `importForwarding` for `remend`; the
preset's own copy of the plugin is turned off) and `metro.config.js` (`getBundleModeMetroConfig`,
skipped for a web-only run). The two Yarn patches on `metro` and `metro-runtime` belong to it:
they index the worklet modules written while Metro runs and send Fast Refresh updates to the
worklet runtimes. Keep the four together. With the patches but without Bundle Mode, every Fast
Refresh update fails on native with `Property '__d' doesn't exist`. `metro.config.js` also keeps
one exception: Bundle Mode redirects every `react-native` import to its shim and Uniwind
redirects the shim's own import to its components, so Uniwind's import goes straight to React
Native; without it the two form a cycle and the app does not start.

Strobi's experiences (2026-11-30, both presentations). A conversation pinned to a context of kind
`experience` opens on the experience's opening and answers instead of the welcome
(`src/features/strobi-experiences/`, its README): the opening is the app's, never sent; the
reader's first answer goes through `session.answerOpening`, which may swap the pin for one holding
the passage it names. An older Worker refusing the kind gets the question again without the active
context (`client.ts`).

Reading context. `useReadingContext.ts` follows the active tab at the workspace root and the
route pushed over it elsewhere. Native screens publish their context through the same
`useAssistantResourceContext` registry as the web. The preference to follow the reading is
stored in MMKV under the web's per-account key.

Avatar. `StrobiAvatar.tsx` draws `strobi.avatar.json` with `@bible-strong/avatar-react-native`
1.x, which renders with `react-native-svg` and runs the avatar's engine on the UI thread, in a
Reanimated frame callback (Bundle Mode forwards `@bible-strong/avatar-core` there, see
`babel.config.js`). The file is of the first format: the package keeps only its character, and
each of its animation names is a state of the shared catalogue, passed as `state`. The avatar
always moves (`idle` plays its clips round and round); the callback stops while the app is not
active, and once `settleAfterMs` has passed with the eyes open. Left alone 5 s, the floating button's
Strobi falls asleep in colour; 3 s later the button greys out and the avatar, muted, is paused in
its sleeping pose (settling would not hold it, since it waits for the eyes to be open). Do not run the
avatar on the JS thread again: a `requestAnimationFrame` loop there cost 12–19 % CPU at rest and,
with the app in background where nothing paces `requestAnimationFrame`, spun at 100 % CPU while
the heap grew by about 40 MB a minute until taps no longer reached JavaScript (2026-10-21). A
Strobi set in a row or a card (More's Premium row, the Premium pages, the card of the daily limit)
passes `settleAfterMs`: it holds its pose that long after a change, eyes open, and its frame
callback stops; a new animation plays again. `StrobiAvatar.web.tsx` draws the same character with
`@bible-strong/avatar-react`, under the same props, `muted` and `settleAfterMs` included.

Strobi in the conversation (mobile, 2026-11-14). The page header has no Strobi: `ThreadStrobi`
stands at the end of the conversation, in the place of the spinners, and plays a state of the
catalogue for each moment of a run (`strobiMood.ts`): listening before the service names a step,
`curious` while it analyses and searches, `reading` for a resource being read (named on the
line beside it), `suspicious` (eyes narrowed) while it thinks, then `writing` while the answer shows; `confused` for a moment when a
read fails, `finished`, then it rests under the last answer, still (its row never goes, so the
page does not jump when an answer ends). It keeps its face for as long as the run works: only
`writing` turns the body into a pattern, the pen (the catalogue's `searching` and `thinking` are a
radar and dots, which hid it for most of a run). Strobi is 40 pt in a row of 48, its line in 16 px. Each state plays at least 0.9 s. While its row is below the screen, the
same Strobi shows in a pill over the composer, in the place of the way down, and a tap on it goes
there. The error card shows it `failed` (`working` while it retries). The mobile answer no longer
lists the tools it used: Strobi's line names each resource while it is read. In development, `/ai-widgets` → « Ouvrir dans l'assistant » plays a scripted run
for any question; one that mentions an error plays a failed read, then a refusal.

Dictation. `dictationAudio.ts` captures mono PCM16 with `expo-audio`'s native audio stream and
feeds the same `LiveDictationAdapter` as the web. The microphone is requested on first use and
the audio mode returns to playback when the capture ends.

Verification (2026-10-13, iOS simulator, development build 28.0.0). Checked on screen with the
signed-in beta account: avatar and its states, sheet, cloud history (load, switch, delete),
new conversation and context shortcuts, context chip, streaming Markdown with Bible and source
links, tool timeline, source excerpt, passage navigation, tab action, stop, error and retry,
keyboard, the entry in the More menu, microphone refusal, and all study widgets with published
content. Bundle Mode was then restored and checked on the same simulator: start, stored
Markdown through Streamdown, Fast Refresh, the reader's DOM components, and a production export
for iOS and Android. The answers came from a scripted local transport, removed afterwards: the simulator
has no registered App Check debug token, so the hosted service refused the app
(`exchangeDebugToken` 403). Not verified: a real request to the service from a native build,
dictation with the microphone allowed, and Android.

# Web assistant modal

## Live dictation

The web composer uses the official assistant-ui Dictate/StopDictation primitives with
`LiveDictationAdapter`. A mono PCM16 AudioWorklet streams microphone audio; partial
transcripts replace the preview and the final transcript is committed once. Stop
waits for the last words before unlocking Enter. Send works while listening: it stops the
microphone, waits for the last words, then sends (`stopAndSend`); after a failure nothing is
sent and the partial text stays. Closing the modal, showing
history, changing/deleting the conversation, signing out or leaving the page releases
the microphone and ignores late results. Browser microphone permission and a secure
context (HTTPS or localhost) are required. Native capture is described above.
The single icon button owns every visible state: microphone at rest, spinner while
connecting or finalizing, filled Stop while listening, and an error icon after failure.
Errors also use the app error toast; no dictation status or error copy is placed below
the composer. The button remains the same 28px size as Send in every state.

`POST /v1/study-assistant/dictation` uses the existing Firebase ID token and App Check
headers. The private service returns `{ token, url, providerOptions }` for a short-lived transcription
session; permanent credentials and model selection remain private. Audio and tokens
are not persisted in conversations. Deploy this backend route before releasing the
client. No new client environment variable or dependency is needed.

Transport matches the transcription-stream v1 protocol in `@ai-sdk/gateway` 4.0.86
and `@ai-sdk/provider-utils` 5.0.44. Capture stops after two minutes or at the composer
character limit; connection/finalization timeouts unlock the editor and preserve its
partial text. These client limits are UX bounds, not server-enforced spending limits.

Validation: live Grok STT via Vercel accepted a synthetic French recording and emitted
partial, final and finish frames. Unit tests cover stop/finalization, cancellation,
disconnects, timeouts, interim replacement and microphone denial. The microphone
button was visually checked in the signed-in localhost app. A real microphone session
through the authenticated app remains a manual check after backend rollout.

Entry: `AssistantLauncher.web.tsx`, mounted in `FullAppRuntime.web.tsx`. Uses `@assistant-ui/react` 0.15.21 AssistantModal/Thread/Composer primitives with a custom external-store runtime and the existing authenticated Worker SSE client.

The assistant shows when `EXPO_PUBLIC_AI_API_URL` is set and Firebase Remote Config lets the
account in (`~helpers/assistantOpening`). It is open to everyone since 2026-11-30, and so is
Premium: `assistant_open` is `true` and is the default before Remote Config answers. Setting it
to `false` in the Firebase console hides both again at once, with no build, except for the uids
of `beta_uids` (comma-separated). This only hides the launcher,
the settings entry and Premium: it is not an authorization boundary. The Worker independently
authenticates Firebase Auth and App Check and counts each account's questions.

Beta, actions and opinions (2026-11-24, both presentations). Strobi is open to everyone since
2026-11-30 and still says it is in beta: a mark beside the conversation's title and on More's
Strobi row (`BetaChip`), and a sentence on an empty conversation. Under each finished answer sits
assistant-ui's action bar (`AnswerActions`): copy, share (native), write the last answer again, and
two thumbs. Copy and share send the answer without the links that only work in the conversation
(`answerText.ts`), which is why the web copy button is ours and not the library's. Writing again is
the runtime's `onReload`, given only while `session.regenerate` exists: it asks the last question
again in the place of its turn, and counts as a question of the day. The thumbs are the library's
feedback buttons: `adapters.feedback` (`useAssistantFeedback().adapter`) keeps the thumb and opens
the form of a thumb down (a sheet on native, a form in the answer's flow on the web), and
`convertRatedMessage` gives each message the thumb this device remembers, so the buttons show it.
Strobi's settings page and the conversation's menu take an opinion on the assistant as a whole, in
a sheet as tall as what it holds (on the web the conversation's window closes first: one dialog
at a time). Readers also write their questions there, where nobody answers: under the field, « Posez-la
à Strobi » closes the sheet and puts what they wrote in the conversation's composer, unsent
(`handedQuestion.ts`), after the draft already there if any. The line is left out while a card stands in the
composer's place (address to verify, questions spent). Opinions are documents of
`users/{uid}/assistantFeedback` (the answer's message id, so a new thumb replaces the old one): the
account's own folder, which the rules already open to its owner and which deleting the account
erases. Read them across accounts as the collection group `assistantFeedback`. An opinion on an
answer carries the question and the answer, since the conversation may be gone; the form and the
privacy policy say so. The thumbs shown are remembered per device, never read back from the
account: no Firestore read per answer.

Daily quota (2026-11-10): the Worker counts the questions of an account without Premium per UTC
day, checks Premium itself (ADR-0110) and asks for a verified address before the free questions.
The app only shows what it is told. `useAssistantQuotaSync` reads the quota route when the
assistant opens, after a failed answer and when the day's questions come back; a question then
declares the `quota` capability and its stream begins with the quota; a refusal carries it in its
body. The line above the composer counts what is left for an account without Premium, the limit
card names the daily number, and a verification card names the address the link went to, mentions
the spam folder, resends the link (`useVerificationEmail`) and opens the questions once the address
is verified (`assistantAuthHeaders` refreshes a token issued before the verification).
The capability is declared only after the service has shown it counts questions, because an older
Worker refuses it as unknown. Sending stays open at zero: the Worker checks Premium again before it
refuses.

The service may also pause the free questions of every account until the first of next month (a
`paused` quota, refusal `FREE_PAUSED`): the limit card and the composer line then say until when.
It runs one question at a time per account; a second one meanwhile, from another device, is refused
with `QUESTION_IN_PROGRESS` and can be retried.

Web messages use the official `ThreadPrimitive.Messages`, `MessagePrimitive.Root` and
`MessagePrimitive.Parts` pipeline. `LocalMessage` remains the validated application format;
`messageRuntime.ts` converts it at the runtime boundary without rewriting stored conversations.
Text becomes a text part, while reading context, tool timelines,
routing decisions, sources and widgets become named Bible Strong data parts. Tool activity
uses native `tool-call` parts with stable call IDs, parsed arguments, results and terminal
error state. The custom part renderer keeps source citations and study widgets while the
official `StreamdownTextPrimitive` renders the active text part.
Assistant message status maps streaming/completion/interruption/error into assistant-ui's
runtime status; user messages intentionally omit status because the runtime forbids it.

Conversation selection and management use an `ExternalStoreThreadListAdapter` plus
`ThreadListPrimitive`, `ThreadListItemPrimitive.Trigger`, `Delete` and `New`. Bible Strong
owns account-scoped persistence in Firestore; the adapter bridges subscribed application state
to assistant-ui.

`useReadingContext.web.ts` observes active Bible selection/chapter and Strong tab/route context. The current context goes with each question like an attachment; its cross takes it off the next questions until the reader is somewhere else, and a dashed chip puts it back (2026-11-08: this replaced a « follow my reading » preference and a pin). `conversations.ts` validates and limits the persisted model, while `conversationRepository.ts` owns Firestore subscriptions and writes. `conversationRun.ts` owns one cancellable streaming operation, snapshots context and refuses late updates from an obsolete session. No keys or tokens are stored in conversations. Streaming stays in memory; one terminal turn and its conversation metadata are committed together. Opening the modal or history does not trigger inference.

Cloud limits: 50 conversations and 300 messages each. The index is subscribed independently from the selected conversation's turns. There is no local-history import or fallback. The UI shows storage failures. Backend authentication and the beta allowlist remain enforced.

## Verification (2026-09-17)

- Real web UI on localhost:9090, using the existing signed-in beta session: selected Luke 3:4, sent a question, received a complete streamed answer and saw its original context stored on the message.
- Pin held Luke 3:4 while switching to 2 Corinthians 8; unpin followed the new chapter.
- New conversation/history navigation worked. Reload restored the previous response and its original reference independently from the current reading context.
- Stop retained the partial answer with an explicit incomplete status and restored composer controls.
- Nine feature tests pass: local account isolation, malformed/full storage handling, bounded model history, context snapshot, cancellation, obsolete-session events and Markdown safety. Eleven Worker tests pass, including preservation of text before tool calls.
- Root typecheck and root build passed. Web export passed. Targeted ESLint passed. Style/architecture checks passed (architecture retains its existing warnings).
- Broad Expo tests: 5 failing suites, 394 passing, with 1 failing assertion and import/environment failures already present in the earlier baseline. Full source lint (excluding generated .scratch output) reports 5 unrelated existing errors. Site tests and Resource service tests passed separately because root test stops on the Expo failures.
- React Doctor on the new code: no errors after extraction of the async runner; remaining warnings are component size/complexity and browser-storage hydration in an effect.

Additional browser checks: Strong-tab identity was normalized using the existing lexical route helper (G2839H, not an unprefixed number); removing the context switched to free conversation. The avatar and modal stay above the non-modal verse-selection sheet. The local conversation tests now include the extracted request runner, making nine feature tests in total.

## Conversation memory update

`conversationMemory.ts` now replaces the short fixed window for the web modal. It keeps all eligible complete exchanges until memory exceeds 32,000 characters, then retains whole recent pairs around 12,000 characters and requests a summary capped at 3,000. The versioned checkpoint is stored alongside the full transcript, validated by a prefix hash, and reused across reloads. Summaries are generated through the authenticated Worker, not in the browser. The legacy standalone screen retains a bounded recent window for compatibility.

Preparation has a visible status. Failure/cancellation preserves the full transcript and does not send an incomplete memory to chat. Existing very large histories are processed in bounded batches, up to four per attempt; a remaining backlog is explicit and resumable. A compaction counts toward the account's daily cap of requests that are not questions, never toward its free questions. No automatic retries. See ADR-0050 for limits and exceptional large-pair handling.

## Resource-aware context

The assistant also recognizes commentary chapter/section views, dictionary articles and Nave topics. Resource views publish their current metadata to a shared registry; dictionary source switches and commentary section changes update the same context without requiring a route change. Commentaries include the actual catalog author and biblical location; dictionary context keeps the work/article identity; Nave keeps the actual topic identifier and resource language. The chip and saved-message caption show a readable label, while the bounded provider context carries identifiers for subsequent tool reads.

Metadata is not the full resource text. No editorial content is automatically scraped or attached; the prompt explicitly says to read the indicated source before explaining it. Existing server tool/catalog restrictions still apply, including unavailable resources. Context publication does not make additional resource or model requests.

Workspace reader/panel surfaces identify pointer, keyboard-focus and wheel interactions. A newly opened route panel becomes the proposed context. Interacting with the reader switches back to its context; interacting with the panel switches to its current resource. Assistant controls are ignored by this focus tracking. Closing/unfocusing panels removes their publications; taking the context off and per-message snapshots continue to work independently.

Verified in the browser: Aquifer commentary tab, Clarke Jean 15:4 panel, alternation between Luc 3 and Clarke through scrolling, Bost article switched to Westphal in the same panel, and Patience in Nave. Context-specific shortcuts are available for each kind. Unit checks cover source identity, bounded context, persistence, surface selection and publication cleanup. 24 targeted tests pass, as do Expo typecheck, web export and style/architecture checks (existing architecture warnings retained).

A multi-author commentary list keeps the passage and the selected author list distinct from an individual commentary; it never labels one author as selected when none is.

Stability follow-up: the selected conversation ID is persisted per account, so choosing an older thread and reloading restores that thread. Compaction checkpoints now use `memory-2`; old checkpoints are rebuilt from the unchanged transcript. Failure/network/cancellation tests keep partial text explicit and out of model history. See `docs/research/assistant-stability-validation.md` for evidence and limits.

### Tool activity

The Worker emits bounded public `tool` events keyed by call ID. The web modal displays a compact timeline, expanded during a response and collapsed afterwards. Individual invocations disclose the technical name, parameters and a truncated data preview. The official assistant-ui registry components are installed through shadcn and composed by thin adapters. Radix disclosures and upstream label animations remain in use. Errors and unfinished calls are distinct from completed calls.

Up to six activities per assistant message are stored with cloud history. Defensive loading converts a running activity to interrupted. Tool display data never enters conversation memory or subsequent model history. Historical messages from before this change do not have a timeline.

Validation: 26 frontend tests, 20 server tests (one optional resource integration skipped), typechecks, targeted lint and web export passed. The browser smoke on 2026-09-17 reached DAILY_LIMIT before generation, so live visual confirmation remains pending; no quota was changed.

Error banners use the installed assistant-ui Elements ErrorState with translated text. Quota errors explain the UTC reset without an immediate retry button. Transient failures can be retried explicitly with the original question and reading-context snapshot; the failed final pair is replaced instead of duplicating the user message. The retried question keeps its message identity, which is also the identity of its stored turn: the retry overwrites the failed turn in Firestore and the message count does not grow. Storage failures use the same banner. Retry progress is announced with role=status; errors use role=alert.

### Questions to ask next

The app declares the `follow_ups` capability; the service then sends up to four questions the reader may ask after a finished answer, written while it checks that answer (no extra wait, nothing after a refusal or a replaced answer). They show under the last answer once it is fully revealed (`FollowUpQuestions.tsx` on native, `.bs-assistant-follow-ups` on web). A question picked is asked at once, like the starting points of an empty conversation (2026-11-08: it first only filled the composer). They live in the session's memory only, keyed by the answer they follow: Firestore rules accept a fixed set of message fields, and a reopened conversation shows none. Older apps never declare the capability, so they never receive an event they would reject.

### Official component installation

Run from the monorepo root:

```sh
npx shadcn@latest add @assistant-ui/elements-tool-call @assistant-ui/elements-tool-timeline @assistant-ui/elements-error-state --cwd apps/expo --yes
```

`apps/expo/components.json` maps the official registry to this feature's components folder. Installed dependencies: lucide-react, radix-ui and tw-shimmer. The adapters hold application state and map real events to component props. Local upstream extensions: timeline renderStep composition, failed/interrupted indicator, translated labels and optional retry action. CSS bridges Radix height/open attributes and bounds result previews. SwapLabel opts out of Expo React Compiler because compiling its upstream hook array caused a hook-queue crash. Preserve these small extensions when updating registry files. Web-only shimmer CSS belongs in global.web.css; do not modify generated global.css.

The visible activity UI now uses ToolTimeline's standard icon/verb/target rows, without nested ToolCall disclosures or success-state wording. Icons identify resource/search type; only failed or interrupted steps include a status label. ToolCall remains installed but is not rendered in the timeline. The renderStep extension was removed.

### Reading plans and meditations

Plan overview, open reading step, meditation collection and the resolved meditation publish account-independent editorial context in route panels and plan tabs. `editorialContext` explicitly projects only titles, descriptions, resource/step IDs, language, reference slices and text slices; it never spreads participation/progress data. Up to 12,000 characters of the open editorial content are attached at send time, with an explicit truncation marker. This first integration uses already-loaded Firebase catalog content, not a new Resource Service tool. Context remains a user-role untrusted document, never system instructions. The Worker allows a 13,000-character reading context. Snapshots retain the excerpt with the account-owned turn; subsequent model history retains reference metadata only. Video transcripts and image contents are not inferred. New suggestions cover explanation, biblical references and reflection.

### People, places and timeline events

The loaded Strong entity profile publishes its editorial identity, descriptions, lexical codes and relationships (including certainty), without personal fields. The loaded timeline event publishes its title, period/dates, article and scripture references in the selected resource language. Timeline detail screens pass their tab scope to the shared content renderer; standalone route details use panel scope. These contexts reuse the bounded 12,000-character editorial snapshot policy; no extra model call happens on navigation. Timeline overview/panning does not invent a selected event.

Each new routed response can retain up to three public routing snapshots: initial allowed tool families/names and cumulative access after expansions. Routing details are kept for diagnostics but are not shown in the conversation. Executed tools remain visible in ToolTimeline. No provider prompts, reasoning, probabilities, keys or raw routing request bodies are sent. Old conversations have no routing record; do not infer one from their calls. Routing snapshots are excluded from model history and memory inputs.

### Interactive references

The public `source` SSE event carries a bounded, validated destination and a preview for a successful passage/Strong/commentary/dictionary read. The response can cite its response-local URL. The renderer resolves that URL only against sources persisted with the same message; unknown source IDs remain text. Historic inference strips response-local source URLs to avoid reusing another message's IDs. Since the service moved to Workers AI (private ADR-0099) there is no general grounding anymore: every source comes from a Bible Strong tool read.

Source links open the existing ReferencePreviewHost on click, displaying the retrieved excerpt and the standard external-open icon. No hover preview is used. The experimental Base UI Inline Citation specimen and its dependency/Metro workaround were removed.

### Study widgets

`widgets/` owns deterministic presentation and exact client resource reads. `packages/ai-contract/src/widgets.ts` validates bounded descriptors. The 17 study presentations cover passages and translations, Strong/concordance/word analysis, attributed commentaries/dictionaries/Nave, people/relations/places/events, book overviews, editorial reading steps/meditations and further resources.

Widgets persist per message. Subsequent model memory includes only ordered resource identities, not the full client-loaded texts. Expansions, filters, passage selections and translation changes are temporary exploration controls; reloading restores the original descriptor. Changing a version does not rewrite the earlier assistant analysis, which is stated next to the controls. Difference highlighting is lexical alignment, not semantic equivalence, and differing versification is signalled.

All cards use the shared theme tokens and sans-serif assistant typography. Wide content uses a Radix dialog; resource references use the existing click previews and exact internal routes. Successful source reads supply attributed excerpts. Missing resources, coverage or morphology are explicit; no generated text replaces unavailable source content. Only source-provided valid coordinates generate map links.

Since 2026-11-12 no widget sits in a card. A resource that only opens is a quote (`QuoteBlock`: rule, preview, foot line with its mark and name, the whole block a link). A widget with controls (concordance, book overview, reading, further resources, word analysis, translation comparison, relation graph) is a bare panel (`WidgetFrame`): the same rule in its resource's colour (`tone`; passages take `primary` like quoted verses), a head line with the icon, the kind in 13 px grey and the title, then its content with no fill and no side padding. Wells inside it (media, chapters, a word's analysis) are light grey at radius 12. On the web the enlarged dialog gives the blocks their padding back.

Reading widgets resolve public editorial content through `useReadingContent` without enrolling or updating progress. Candidate resources are explicitly distinguished from documents actually read. Private orchestration, prompts, provider credentials and editorial tools remain in the private API repository. See `plans/assistant-study-widgets.md` for validation evidence and source limitations.

### Widget playground (development, web)

Open `/ai-widgets` or choose **Catalogue des widgets IA** from `/playground`. The gallery is organized like a compact Storybook: eleven UI component entries own sixteen selectable states. `PassageWidget` groups Passages and Traductions, while `VerseAnalysisWidget` owns Mots du verset. `EntityWidget`, `SourceGroupWidget` and `ReadingWidget` also group their variants. Provider tool names such as `present_passages` and `compare_translations` appear only inside **Ce que le modèle reçoit**, never as component names in the catalog. The `widget` and `state` query parameters make every state directly addressable; legacy example/tool-group URLs still resolve to their UI component without unsafe navigation rewriting. The gallery mounts one actual `StudyWidget` at a time and uses the existing Resource access adapters. Commentary/dictionary examples resolve published content before constructing their source descriptors. No model request is sent and no assistant quota is consumed. The theme override is local to the gallery; reset clears the current widget state's temporary controls. Descriptions, example requests, interaction checklists and the public descriptor follow the selected state. The route redirects without the dev tools (`src/helpers/devToolsAccess.ts`).

Verified: all sixteen states render real resource content; search, copy, reset, wide/compact controls, scoped light/dark theme and 390px layout. Expo typecheck, targeted lint and web export pass. React Doctor only reports the already-known legacy StudyAssistantScreen/compiler diagnostics outside the playground.

Passage UI simplification: `passages` and legacy `passage_comparison` descriptors both render a plain list with reference previews, Bible navigation and reading expansion. No passage selection or Read/Compare switch remains. Translation comparison retains its version controls and lexical differences. These variants are states of `PassageWidget`; word exploration is a separate `VerseAnalysisWidget` entry even though the model can request both through `present_study_widget`.

The playground's **Ce que le modèle reçoit** panel loads exact tool descriptions, argument schemas and the selection-guidance paragraph from the private repository's loopback-only diagnostic server (`yarn dev:widget-catalog` in bible-strong-ai). It distinguishes explicit presentation calls from widgets emitted automatically after a successful resource read. The panel follows the selected state, shows the local prompt version, explains router-dependent (Clef) tool exposure, and does not claim to trace a specific model request or deployed version. No private prompt is bundled or persisted in the public app. This request does not consume an AI quota.

`PassageWidget` translation controls use HeroUI's compound `Select` and `ListBox` primitives. The trigger and options intentionally render only stable version identifiers such as `LSG` or `DBY`; full publication names belong to the version catalog, not this compact comparison card. The portaled menu receives the current Bible Strong theme as concrete CSS variables, remains bounded and scrollable, and retains React Aria keyboard/focus behavior. Verified in light/dark themes and a 390 px viewport.

### Active-context capability floor

Each question carries a bounded structured `activeContext` in addition to the readable context caption. The active surface guarantees the relevant minimum tool family (for example commentary plus passage on a commentary screen); the router (Clef-flash since ADR-0099, Jev before) still performs admission and may add other families required by the question. This makes the open resource readable without exposing the full tool catalog. Context metadata is not evidence: the private service must still read the exact resource before attributing its content.

Commentary context includes the selected resource, language, book, chapter, section and visible verse range. The server resolves the current publication revision before reading the section, so the model does not invent or manage revision identifiers. Requests from older clients remain valid without structured context.

Compact widget polish reuses the same HeroUI select adapter for the concordance book filter, aligned to the card's right edge. Concordance references use a smaller title style while matched Strong words keep the shared concordance emphasis. `VerseAnalysisWidget` uses a centered HeroUI spinner inside a 200 px minimum loading region for both verse and lexical-entry reads. Standalone `StrongWidget` no longer repeats its identifier below the widget header. `EntityWidget` opts into the shared entity card's compact mode with a 16 px internal name, 40 px avatar and 13/21 editorial typography; full entity screens keep their original sizing.

### Application language and source editions

Every chat request now includes `appLanguage` (fr/en) and a preferred `bibleVersion`. The selected reading context carries its edition explicitly; it wins over the user's default Bible, followed by the language default (LSG/fr, KJV/en). This is separate from the response-language instruction. An explicit edition in the question can override the default through the tool's version argument. Source citations and concordance widgets persist the actual version; reopening an English source in a French UI does not switch its text to LSG. Word analysis rejects a mismatched fallback edition.

The private engine uses English system/tool/routing instructions, while responses default to the application language unless the user asks otherwise. English-only or French-only source text is not relabelled as another edition. The currently exposed dictionary/commentary tools remain French-only and advertise that limitation. Nave, lexicon and reference-resource reads can select French or English where published. Older request payloads remain compatible with the previous French/LSG defaults.

Validated: default English/KJV retrieval; French app with KJV source and French explanation; click preview stays KJV; structured tests cover English app with explicit LSG, missing alignment without a substituted edition, KJV search/concordance, and JEV preference propagation. Original French app/resource settings restored after live testing.

### Independent normal, Strong and open-reading Bible preferences

A question snapshots `appLanguage`, `defaultBibleVersion`, `defaultStrongBibleVersion` and optional `readingBibleVersion` before memory preparation. The defaults use the same resolution as the Bible-defaults settings screen; an open/pinned passage supplies its own edition independently. New text searches use the normal default; concordance uses the Strong default; the open passage keeps its own edition. Explicit user version requests override those defaults. Legacy `bibleVersion` requests remain accepted for older clients.

No unavailable alignment is copied between translations. A text-only read can suggest the configured Strong edition for a **separate** read; source links and widgets retain each actual edition. Ordinary prose links use the uniquely known edition from source/widget evidence, including concordance, without guessing when several editions are present. Temporary preference changes cannot alter the settings of an already-started question.

Verification: mocked S21 reading / NBS text search / KJV Strong index exercise all three priorities; tests cover explicit overrides, DBY index selection, unavailable indexes, legacy requests and frozen settings. Live smoke with the user's unchanged LSG normal default and DBR Strong default returned a DBR concordance (G3306, 105 distinct verses); a prose reference reopened Matthieu 10:11 in DBR after page reload. Private provider rules remain in bible-strong-ai; the playground can display their exact version-priority policy.

### Shared lexical UI refinements

The concordance widget uses the existing `ConcordanceVerse` / `CanonicalStrongVerseText` renderer to emphasize indexed words. Its heading is the exact Strong identifier; the former family/scope badge and explanatory notice are no longer shown in the card. Retrieval scope and source-version checks are unchanged. The translation checkbox no longer has its generic explanatory paragraph.

Word analysis reuses the resource modal's `CanonicalStrongVerseText`, `StrongResourceScrollProvider`, occurrence mapping and `StrongCard`. Selecting a word replaces the whole body with its lexical card; a back arrow in the widget header returns to the verse. The detail body does not repeat the Bible reference/version, but keeps that context for opening the full lexical resource. Typography stays sans-serif. Verified Demeurez→G3306→back→sarment→G2814, header placement, and H7050 highlighted words using actual Strong spans. Scoped regression suites: 65 tests passed; types, targeted lint, style guard and web export passed. Broader React Doctor diagnostics remain in unchanged legacy/other widget files.

## Development diagnostics on Cloudflare

In web development, **Debug** opens an optional panel. **Enable for 15 minutes** requests an account-authorized session from the same Cloudflare service; the existing Firebase sign-in is sufficient, with no extra password or provider confirmation. It traces subsequent real requests, never replays old messages. The panel exposes router (Clef) scores/raw decisions, base versus actually sent prompts, tool schemas/calls/results, timing and reported usage. Authentication secrets are removed server-side. Raw events are expandable and can be copied explicitly as JSON; copied traces may contain private prompts and conversation text.

The session and traces remain in component memory, separate from stored conversations, and clear on disabling, expiry/account changes or navigation between conversations (session remains until expiry when switching conversations). The normal chat route stays unchanged. Diagnostic modules and their network endpoints are removed from production web JavaScript by `__DEV__` guards; server authorization is independent of that UI guard. The backend requires a separate UID allowlist, origin allowlist, feature switch and signed temporary session. A server-disabled or unauthorized request cannot expose diagnostics.

Live partials must be explicitly requested: the private service supplies
`providerOptions.xai.streaming.interimResults=true`, forwarded unchanged in the
transcription start frame. With defaults, an 11-second continuous French recording
produced text only after audio-done (11.8s); enabling interims produced the first
partial at 1.4s and subsequent updates during speech. The original smoke test
checked frame types but not their arrival before audio-done. Regression tests now
cover the server option and its forwarding before capture frames.

### Opening public resource tabs

An explicit navigation request can open Bible/comparison, Bible-text search, Strong,
Nave, dictionary, passage/resource commentary, timeline or public plan/meditation
content. `open_public_tab` opts into the extended schema; legacy `open_tab` clients
keep passage-only actions. The UI revalidates each action before creating a fresh
existing tab. No personal destinations or arbitrary routes are accepted. Search
initializes passage-only filters, and editorial reading tabs load with no enrollment
or progress write. See ADR-0058 for the public/private boundary.

Inline widgets: the app announces `inline_widgets`. The study service then sends a widget only when the answer places its link, `[title](https://bible-strong.app/assistant-widget/<id>)`, and `widgetSegments.ts` splits the answer so each card is drawn at that place, on the web and on mobile. Answers saved before this change have no such links and keep their widgets at the end. The study service must be deployed before an app version that announces the capability, since an older service rejects it.
