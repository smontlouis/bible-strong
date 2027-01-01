# App analytics

The app (iOS, Android, web, desktop) measures its audience in Google Analytics for Firebase and
its detailed use in PostHog, EU region, project « Bible Strong » (ADR-0123). The search statistics are separate (ADR-0031, Cloudflare Analytics
Engine), and so is the public site's audience (Cloudflare Web Analytics).

## Firebase: the audience

- Every device, unsampled, outside development builds: Firebase's automatic collection (active
  users, sessions, first opens, versions, countries), one screen view per navigation
  (`screen_view` on iOS and Android, `page_view` with the route template on the web and the
  desktop) and the account id (`setUserId`, cleared on sign-out). No custom event goes there.
- The web needs `EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID` (the Web stream's `G-…` id) at export time;
  without it the web sends nothing to Firebase and logs `analytics.missing_measurement_id`. The
  adapter sets `send_page_view: false`; in the GA4 Web stream, keep page changes based on browser
  history off in Enhanced Measurement, and add no second GA tag to the hosting HTML.
- With `EXPO_PUBLIC_ANALYTICS_DEBUG=true`, the web marks its Firebase hits `debug_mode` for GA4
  DebugView.

## PostHog: how it works

- `apps/expo/src/helpers/analyticsCore.ts` holds the catalog: every event and its properties,
  typed. `analytics.ts` (React Native, `posthog-react-native`) and `analytics.web.ts` (web and
  desktop, `posthog-js`) send them. Calls go through `trackAnalyticsEvent`, `trackAnalyticsScreen`,
  `trackAppOpened`, `identifyAnalyticsUser` and `setAnalyticsPerson`.
- **One device in ten** is followed (`ANALYTICS_SAMPLE_RATE`), drawn once per installation. Every
  event carries `sample_rate`, `surface` (`ios`, `android`, `web`, `desktop`) and PostHog's own
  app version, OS and country.
- **The funnel to Premium is sent from every device** (`FULL_SAMPLE_EVENTS`, since 2026-12-05):
  the `assistant_*` events, `strobi_sheet_opened`, `strobi_experience_started`,
  `book_intro_opened`, the `paywall_*` events and the `premium_*` events. They carry
  `sample_rate: 1`, on every device, in the sample or not.
- **A device out of the sample** starts PostHog only for a funnel event, and sends nothing else.
  - The account it was identified with in this launch is replayed just before that first event,
    so the funnel joins RevenueCat's `rc_*` events, which use the same Firebase uid.
  - That costs one `$identify` per account and installation: PostHog sends nothing again for an
    unchanged id.
  - Such a device never sets `premium` on the person (no `$set`).
- The project key is `EXPO_PUBLIC_POSTHOG_KEY` (in `apps/expo/.env.production`; a project key is
  public by design). Without it, or in a development build, nothing is sent, not even the funnel.
- `EXPO_PUBLIC_ANALYTICS_DEBUG=true` follows every device and marks events `debug: true`; the
  project's test-account filter hides them.
- No free text is sent: not a question, a note, a search, a comment or a title.
- No autocapture, session replay, surveys or feature flags. The web keeps PostHog's state in
  `localStorage`, never in a cookie.

## Reading a figure

**Always divide by `sample_rate`**: sum `1 / sample_rate` per event in SQL, and never multiply by
10 in a formula.

- **Most events** are the followed share only.
- **Funnel events** (`FULL_SAMPLE_EVENTS`) carry `sample_rate: 1` since 2026-12-05. Their counts
  are raw, whole-audience figures. Funnel events sent before that date, or from builds without the
  change, still carry 0.1, and the division corrects them too.
- **A ratio between two sampled events** (retention, meditation completion) needs no correction.
  A ratio between a funnel event and a sampled one (`paywall_viewed` per `app_opened`) does,
  on both sides.

Example, minutes heard by recording over a year:

```sql
SELECT properties.recording AS recording,
       round(sum(toFloat(properties.seconds) / toFloat(properties.sample_rate)) / 60) AS minutes,
       round(sum(if(toString(properties.resumed) = 'false', 1 / toFloat(properties.sample_rate), 0))) AS chapters
FROM events
WHERE event = 'bible_audio_listened'
  AND timestamp >= now() - INTERVAL 1 YEAR
  AND properties.debug IS NULL
GROUP BY recording
ORDER BY minutes DESC
```

The PostHog project is « Bible Strong » (id 379213, EU, organization LeStudio316), with five
dashboards: Vue d'ensemble, Audio et licences, Strobi, Premium, Méditation et onboarding.

Send each publisher only its own line (`lsg-tresorsonore`, `lsg-tresorsonore-music` for Trésor
sonore; `dby-bpc` for BPC).

## Events

| Event | When | Properties |
|---|---|---|
| `app_opened` | Once a day per device, at start or back to the front | `surface` |
| `$screen` | A route reached, once a day per route and device | `$screen_name`, `path` (template) |
| `logged_in`, `signed_up` | Account entry | `method` |
| `onboarding_step` | A scene or step of an onboarding reached or left | `surface`, `flow` (`abel`, `setup`, `story`, `tour`, `invite`), `step`, `action` |
| `bible_audio_listened` | A stretch of Bible audio, from a start to a pause, chapter change, end, stop, switch or 10-minute checkpoint | `recording` (or `speech`), `engine`, `version`, `book`, `chapter`, `seconds`, `resumed`, `end`, `music`, `speed` |
| `bible_audio_recording_chosen` | Another recording or the device voice chosen | `recording`, `version` |
| `background_music_listened` | Background music from a start to a pause | `music`, `seconds`, `with_voice` |
| `assistant_opened` | Strobi opened | `source`: `launcher`, or the kind of page whose door opened it (`passage`, `meditation`, `experience`…), `_follow_up` when it also asked |
| `assistant_question_sent` | A question sent | `context` (kind of page), `turn`, `pinned`, `retry`, `length` |
| `assistant_answer_received` | An answer complete | `context`, `turn`, `ms` |
| `assistant_answer_failed` | An answer refused or broken | `context`, `turn`, `reason` (translation key) |
| `assistant_limit_reached` | The free questions spent | `kind` |
| `assistant_consent_answered` | The AI consent card answered | `accepted` |
| `assistant_feedback_given` | A thumb, a reason for a thumb down, or an opinion on Strobi | `kind`, `rating`, `reason` |
| `assistant_trial` | The onboarding's Strobi trial | `step`: `started`, `asked`, `given_up` |
| `assistant_sign_in` | A visitor in front of Strobi, which needs an account (since 2026-12-09) | `step`: `shown` (Strobi's page for a visitor), `started` (a way in tapped, `method`: `apple`, `google`, `email`, `register` on mobile, `login_page` on the Web), `done` (an account entered within 30 minutes of that tap, `method` = provider, `new_account`) |
| `strobi_sheet_opened` | « Ce qu'en dit Strobi » on verses, or a chapter introduction | `kind` (`verse`, `chapter`), `state` (`ready`, `written`, `locked`) |
| `book_intro_opened` | A book introduction shown | `book` |
| `strobi_experience_started` | An « Avec Strobi » experience | `experience` |
| `paywall_viewed` | The Premium page, without Premium | `source` (the door), `channel` |
| `paywall_dismissed` | That page left without Premium: no purchase, nothing pending or restored. Sent when the page closes; a closed browser tab or a killed app sends nothing, so it is a floor | `source`, `channel` |
| `paywall_plan_selected` | The reader switched to the other plan (not the default choice) | `plan`, `channel`, `source` |
| `premium_purchase_started` | « S'abonner » | `plan`, `channel`, `source` |
| `premium_purchased` | Bought (`reason: purchased`) or settling (`pending`) | `plan`, `channel`, `source`, `trial` |
| `premium_purchase_failed` | Cancelled or failed | `plan`, `channel`, `source`, `reason` |
| `premium_restored` | Restore | `active`, `channel` |
| `meditation_opened` | The day's stories opened | `format`, `kind` (`verse`, `book`) |
| `meditation_closed` | The stories left | `format`, `kind`, `seen`, `total`, `completed`, `prayed`, `deeper`, `seconds` |
| `kids_story_opened` | A story of « Bible Strong Kids » opened | `story`, `series` (ids), `again` (read to its end before) |
| `kids_story_closed` | That story left, for another one or for good | `story`, `series`, `seen`, `total`, `completed` (the page of the question reached), `again`, `book` (in landscape), `seconds` |
| `kids_story_listened` | A story told aloud, once per opening | `story`, `series` (ids) |
| `kids_listening_failed` | Its voice did not come | `story`, `language`, `reason` (`offline`, `limit` of the day, `other`) |
| `kids_person_opened` | The card of someone met in the stories | `person` (id) |
| `kids_pictures_kept` | Pictures asked for offline | `series` (id, or `all`) |
| `commentary_translated` | A section of a commentary asked for in the reader's language (Premium) | `commentary` (id), `from`, `to`, `seconds` waited, `failure` (`offline`, `limit` of the day, `other`) |
| `chapter_reading_measured` | A visit of a chapter on the Bible page left (another chapter, version or Tab, or the app in the background), or a chapter becoming read during a visit, for calibrating reading detection (ADR-0128). Measures cumulate over the visits of the last 7 days; `visit_seconds` counts since the last summary of the visit (one every 30 s of reading) | `words`, `coverage` (percent), `seconds`, `visit_seconds`, `visits`, `read` |
| `reading_reminder_changed` | The reminder switched | `enabled`, `allowed` |
| `reading_reminder_opened` | A reminder notification opened | |
| `note_created` | Notes created | `count` |
| `plan_started`, `plan_reading_completed` | A plan started, a day completed | |
| `study_tab_view`, `workspace_drawer_view` | Web workspace views | `tab_type`, `screen_name` |
| `feature_tip_seen` | A gesture explanation closed, or the notice before the first text of Strobi shown (`strobi-notice-chapter`, `-verse`, `-missing`) | `tip` |
| `app_rating_answered` | The rating prompt answered | `answer` |

The person carries `premium` (true or false). Paywall doors: `assistant_limit`,
`assistant_composer`, `assistant_launcher` (web), `strobi_settings`, `verse-sheet`,
`chapter-intro`, `strobi-notice`, `other`.

## Validation

Run the `analyticsCore`, `analytics`, `analytics.web`, `analyticsMiddleware` and `listenStats` Jest suites. On a
device, build with `EXPO_PUBLIC_ANALYTICS_DEBUG=true` and a project key, then watch the events
arrive in PostHog's activity view. A blocked PostHog host in the browser stops delivery; do not
bypass the reader's privacy protections to make analytics work.
