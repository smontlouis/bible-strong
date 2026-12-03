# ADR-0124: Write to Premium subscribers from RevenueCat's events

## Status

Accepted (2026-12-03).

## Context

Premium sells through the App Store, Google Play and the Web (ADR-0110), and RevenueCat sees every
one of them. Nobody heard from Bible Strong after subscribing: no word on what Premium opens, no
way to learn why a reader stopped a trial or a subscription. The stores do not give the reader's
address; the account does, through its Firebase uid, which is RevenueCat's customer id.

The studio sends its mails through Brevo since 2026-12-02 (the donors' thank-you campaigns).

## Decision

- **RevenueCat posts its events to `revenuecatEvents`**, an HTTP Firebase function of the
  Application API, with a shared secret in the Authorization header (`REVENUECAT_WEBHOOK_AUTH`, « Token … »: a value
  starting with « Bearer » is checked by Google's front end as an identity token and refused).
- **Two mails, nothing else.** `INITIAL_PURCHASE` welcomes the reader, with a variant for a free
  trial (its end date and where to cancel). `CANCELLATION` with `cancel_reason` `UNSUBSCRIBE` asks
  why the reader stopped. No reminder before a trial ends (decided 2026-12-03). The function
  ignores the test event, every environment other than production, promotional grants (donors,
  support), anonymous customers, accounts without an address, and cancellations the reader did not
  choose (a failed payment, a refund, a price change).
- **Each event is handled once**: its id is created in `revenuecat_events` before the mail goes; a
  failed send deletes it and answers 500 so that RevenueCat retries; once a mail went, a failure of
  the records after it still answers 200, so that it never goes twice. A reader is welcomed at most
  once in 180 days and asked at most once in 90 days (`premium_mail/{uid}`). An event bought before
  signing in reaches the account through its RevenueCat aliases. Deleting the account deletes these
  records.
- **The mails are written in the repository**, French and English, on the design system: the
  canvas, one surface card, ink, titles in Literata, the interface in the sans family (Arial in mail
  clients: Pulp Display is a commercial font, not embedded in mails, and most clients would ignore
  it anyway), one solid button, no emoji and no exclamation mark. The values are copied from `tokens.json` into the functions folder, which is all
  Firebase deploys, and a test compares them. The images (the mark, Strobi, the eight « Avec
  Strobi » paintings) are served by the site from `/email/`. Brevo sends them through its
  transactional API (`BREVO_API_KEY`) from `stephane@lestudio316.com`, the studio's address that
  readers already write to (its domain is authenticated in Brevo); replies reach the studio's mailbox.
- **The language** is the `language` attribute the mobile app gives RevenueCat; otherwise the
  Bibles the account reads, then the store's country.
- **The question is answered on the site.** Each reason is a link to `/premium/feedback` (or
  `/fr/premium/feedback`) carrying a random id of `premium_feedback`, never the uid or the address.
  The page preselects the reason; only its POST to `premiumFeedback` records it, so that a mail
  scanner following the links records nothing. The last answer wins, a comment is optional, and the
  page can stop the questions for good. The page is never cached and never indexed.

## Consequences

- RevenueCat needs a webhook (production events) pointing at the function, and the function its two
  secrets; Brevo must accept calls from Google's addresses.
- The answers are read in Firestore (`premium_feedback`); nothing shows them in the app.
- Neither mail offers a price or a discount: the App Store rules stay clear of them.
- The privacy policy should name Brevo among the processors.
- A change of a design-system colour fails the functions' tests until the mails' copy follows.
