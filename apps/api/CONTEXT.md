# Application API

The Application API owns Firebase server operations used by Bible Strong clients when the operation cannot safely or reliably run on the client.

## Language

**Application function**:
A server operation invoked by a Bible Strong client for application-specific processing.
_Avoid_: Resource route, client helper

**Account-owned operation**:
An Application function whose result or side effect belongs to one authenticated account.
_Avoid_: Public resource operation

**Premium mail**:
A mail the Application API sends when a reader starts Premium (the welcome) or stops it (the question), on an event of RevenueCat (ADR-0124).
_Avoid_: Newsletter, campaign

**Cancellation question**:
The Premium mail that asks a reader why they stopped a trial or a subscription; its answer is recorded from a page of the public site.
_Avoid_: Churn survey

**Account welcome**:
The mail a new account receives an hour after its creation, within the day's mail cap (ADR-0125).
_Avoid_: Onboarding mail, newsletter

**Daily mail cap**:
The number of mails the Application API sends in a day, counted against Brevo's allowance; past it, a mail is skipped and counted.
_Avoid_: Rate limit
