# ADR-0123: Measure the app with PostHog, on a sample of devices

## Status

Accepted (2026-12-02). Replaces the app's custom Google Analytics for Firebase events; Firebase
keeps the audience (active users, sessions, screen views). The search statistics of ADR-0031 and
Cloudflare Web Analytics on the site are unchanged.

## Context

The app sent nine events to Google Analytics for Firebase. They said nothing about what keeps the
service alive or what the publishers ask for:

- the publishers who lend their recordings (Trésor sonore, BPC for the Darby, ADR-0117) want to
  know how much they are listened to, and the app only counted chapter starts;
- Strobi and Premium opened to everyone on 2026-11-30: which doors bring questions, where the free
  limit is reached and which paywall door turns into a subscription were unknown;
- the meditation of the day became stories, and the mobile onboarding nine scenes, with no way to
  see where readers stop.

GA4 reports were also hard to read and needed console-side setup for each custom dimension. The
team already reads Audibible in PostHog (EU).

The app has about 25,000 readers a day. Followed whole, it would send several million events a
month, far above PostHog's free volume (1 million a month per organization).

## Decision

- **PostHog, EU region, project « Bible Strong » (379213) in the LeStudio316 organization**, next
  to Audibible's project; both share the organization's monthly free volume (1 million events), then
  pay per event. The detailed use goes there: funnels, listening, Strobi, Premium, meditations, onboarding.
- **Google Analytics for Firebase keeps the audience**, on every device and unsampled: its
  automatic collection (active users, sessions, first opens, versions, countries), screen views
  (`screen_view` on iOS and Android, `page_view` on the web and the desktop) and the account id.
  The custom events (`login`, `sign_up`, `note_created`, `bible_audio_listen`…) stop there and go
  to PostHog only, so that each figure has one source.
- **One device in ten is followed** (`ANALYTICS_SAMPLE_RATE = 0.1`). The draw is stable per
  installation (an id kept in MMKV on iOS and Android, in `localStorage` on the web and the
  desktop), so funnels and retention stay whole for a followed device. Every event carries
  `sample_rate`: a total is the sum divided by it (minutes heard by a publisher, purchases).
  The rate changes with an update; events keep the rate they were sent with.
- **One typed catalog** (`analyticsCore.ts`): every event name and its properties. A transport per
  platform (`analytics.ts` with `posthog-react-native`, `analytics.web.ts` with `posthog-js`)
  behind the same client, which queues events while the SDK loads and never lets a failure reach
  navigation or authentication.
- **No free text leaves the device**: not a question to Strobi, a note, a search, a comment, a
  title. Questions are measured by kind of page, turn and length; feedback by rating and reason.
- **No autocapture, no session replay, no surveys, no feature flags.** Screen views are route
  templates, once a day per route and device; `app_opened` once a day per device. The web keeps
  PostHog's state in `localStorage`, never in a cookie.
- **Identified by the account id** (the Firebase uid, also RevenueCat's app user id), with person
  profiles for identified readers only. Signing out forgets the person; a guest is never reset.
  The person carries `premium`.
- **Listening is measured in seconds**: `bible_audio_listened` is a stretch from a start to a pause,
  a chapter change, an end, a stop or a switch of recording, cut every ten minutes so that a killed
  app loses little. A chapter heard is a stretch that is not `resumed`. The background music has
  its own `background_music_listened`.
- Development builds send nothing; `EXPO_PUBLIC_ANALYTICS_DEBUG=true` follows every device and
  marks its events `debug`, which the project's test-account filter excludes.

## Consequences

- Audience totals (daily users, retention by cohort) are read in Firebase, exact; the rest in
  PostHog.
- The yearly figures for publishers come from PostHog (minutes and chapters by `recording`,
  divided by `sample_rate`). `bible_audio_listen` stops in GA4 with the update; until every reader
  has it, a year adds both sources.
- A figure is an estimate within a few percent at this audience; a small segment (one book, one
  day) is noisier. Subscription revenue is exact only when RevenueCat sends its events to PostHog
  itself, which does not depend on the sample.
- Events in the catalog are typed: adding one is a change to `analyticsCore.ts`, reviewed with the
  privacy policy in mind. `docs/app-analytics.md` lists them.
- The privacy policy names both: Google Analytics for Firebase for the audience, PostHog for the
  detailed use.

## Amendment (2026-12-05): the funnel to Premium on every device

The way to Premium is too narrow to read at one device in ten. It also could not be joined with
RevenueCat's `rc_*` events, which reach PostHog from every subscriber, outside the app.

- **A closed list of events is sent from every device** (`FULL_SAMPLE_EVENTS` in
  `analyticsCore.ts`), with `sample_rate: 1` set on the event. The registered rate stays as it is
  for the rest.
  - The funnel: `assistant_opened`, `assistant_question_sent`, `assistant_answer_received`,
    `assistant_limit_reached`, `paywall_viewed`, `premium_purchase_started`, `premium_purchased`,
    `premium_purchase_failed`, `premium_restored`.
  - Strobi's neighbouring events: `assistant_answer_failed`, `assistant_consent_answered`,
    `assistant_trial`, `assistant_feedback_given`, `strobi_sheet_opened`,
    `strobi_experience_started`, `book_intro_opened`.
  - Two new events: `paywall_dismissed` and `paywall_plan_selected`.
  - Everything else stays sampled: `app_opened`, `$screen`, listening, meditations, onboarding.
- **The list bypasses the draw only.** Without a project key, or in a development build without
  the debug flag, nothing is sent.
- **A device out of the sample starts PostHog at its first funnel event.**
  - Just before that event, it replays the identity it received in this launch: the Firebase uid,
    or a sign-out.
  - It sends no other event and never sets the person's properties.
  - It costs one `$identify` per account and installation.
- **Cost**: about 55,000 more events a month at today's audience, within the organization's free
  million.
- **Reading**: a total is still the sum of `1 / sample_rate`. Funnel events are counted raw from
  this update, and older ones keep the rate they were sent with. Dashboards must not multiply
  funnel events by ten. A ratio between a funnel event and a sampled one needs the correction on
  both sides.
