# ADR-0125: Welcome new accounts, within a daily mail cap

## Status

Accepted (2026-12-03). Extends ADR-0124.

## Context

About 60 accounts are created a day, and up to 276 the day Strobi opened to everyone (2026-12-01).
Nobody heard from Bible Strong after signing up. The studio sends through Brevo's free plan, which
allows 300 mails a day, the campaigns sent by hand included. One account in seven signs in with
Apple, often behind a private relay address, which only accepts mail from sources registered with
Apple.

## Decision

- **A welcome to each new account with an address**, an hour after it is created: what the account
  keeps (notes, highlights, studies, plans, Strobi conversations on every device), the six worlds of
  the site's home page (Strong lexicons, comparison, dictionaries, references, themes, commentaries)
  on their tints, Strobi and its free questions, one line on Premium, and the Web app. French or
  English from the Bibles the account reads. No welcome for the accounts created before.
- **Queued, then sent in batches.** `queueAccountWelcome` (the Auth trigger, apart from
  `createUser`, whose source holds changes never deployed) writes `account_welcome/{uid}`;
  `sendAccountWelcomes` runs every 30 minutes and sends those an hour old or more. The delay lets the
  app write the account's settings and keeps the mail out of the app's own welcome. No welcome for
  an account deleted meanwhile, without an address, that asked to stop, or already welcomed to a
  Premium trial. A failed send is tried again on the next two runs; a welcome left two days is
  dropped.
- **A daily cap, counted in Firestore** (`mail_quota/{day}`, the UTC day Brevo counts in). Each mail
  first takes a place in the day's count. The welcomes of new accounts stop at 250 a day and the
  Premium mails at 290, which keep their place; ten are left for what is sent from Brevo by hand. A
  mail past its cap is not sent, not retried and not delayed: it is counted as skipped.
- **A report on the first of each month** (`reportMailQuota`, 8:00 Paris time) to
  stephane@lestudio316.com, only when mails were skipped the month before: the days over the cap,
  what was skipped by kind, and what the busiest day would have needed, to decide on a larger Brevo
  plan.
- **lestudio316.com, stephane@ and info@ are registered with Apple** for its private email relay
  (Sign in with Apple for Email Communication, 2026-12-03).

## Consequences

- A busy day skips welcomes rather than delaying the Premium mails; the report says when to pay.
- Mails sent by hand from Brevo are not counted: a large campaign on a busy day can still reach
  Brevo's limit before the cap.
- Deleting an account deletes its queued welcome; `mail_quota` holds counts only.
