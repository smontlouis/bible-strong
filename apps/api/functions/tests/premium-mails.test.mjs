import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const sourceRoot = path.resolve(here, '../src')
const repoRoot = path.resolve(here, '../../../..')

/** Transpiles a source file and its relative imports, with `mocks` for the packages. */
function load(file, mocks = {}, cache = new Map()) {
  const full = path.resolve(sourceRoot, file.endsWith('.ts') ? file : `${file}.ts`)
  if (cache.has(full)) return cache.get(full).exports
  const module = { exports: {} }
  cache.set(full, module)
  const compiled = ts.transpileModule(readFileSync(full, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText
  const moduleRequire = id => {
    if (id in mocks) return mocks[id]
    if (id.startsWith('.')) return load(path.relative(sourceRoot, path.resolve(path.dirname(full), id)), mocks, cache)
    return require(id)
  }
  vm.runInThisContext('(function(require,module,exports){' + compiled + '\n})', { filename: full })(
    moduleRequire,
    module,
    module.exports
  )
  return module.exports
}

const functionsMock = { onRequest: (options, handler) => Object.assign(handler, { options }) }

// --- the design system -------------------------------------------------------------------------

test('the mail colours are the values of the design system', () => {
  const { color } = load('email/tokens')
  const tokens = JSON.parse(readFileSync(path.join(repoRoot, 'design-system/project/tokens.json'), 'utf8'))
  const byName = Object.fromEntries(tokens.color.tokens.map(token => [token.name, token.value]))
  const resolve = (value, theme) => {
    const raw = typeof value === 'object' ? value[theme] : value
    return raw.startsWith('{') ? resolve(byName[raw.slice(1, -1)], theme) : raw
  }
  const names = {
    canvas: 'canvas',
    surface: 'surface',
    ink: 'ink',
    muted: 'muted',
    line: 'line',
    cta: 'cta',
    ctaInk: 'cta-ink',
    accentInk: 'accent-ink',
    accentSoft: 'accent-soft',
  }
  for (const theme of ['light', 'dark']) {
    for (const [key, token] of Object.entries(names)) {
      assert.equal(color[theme][key].toLowerCase(), resolve(byName[token], theme).toLowerCase(), `${theme} ${key}`)
    }
  }
  assert.equal(color.brand, byName['blue-brand'])
})

// --- the mails ---------------------------------------------------------------------------------

const mails = () => {
  const { renderWelcome, renderCancellation } = load('email/premiumMails')
  const ends = Date.UTC(2026, 11, 10, 12)
  const url = 'https://bible-strong.app/fr/premium/feedback?id=AAAAAAAAAAAAAAAAAAAAAA'
  const out = []
  for (const language of ['fr', 'en']) {
    out.push(['welcome trial ' + language, renderWelcome({ language, trialEndsAt: ends, store: 'app-store' })])
    out.push(['welcome paid ' + language, renderWelcome({ language, trialEndsAt: null, store: 'web' })])
    out.push(['cancel trial ' + language, renderCancellation({ language, trial: true, endsAt: ends, feedbackUrl: url })])
    out.push(['cancel paid ' + language, renderCancellation({ language, trial: false, endsAt: ends, feedbackUrl: url })])
  }
  return out
}

test('the mails follow the content rules of the design system', () => {
  const emoji = /\p{Extended_Pictographic}/u
  for (const [name, mail] of mails()) {
    const visible = mail.subject + '\n' + mail.text
    assert.ok(!emoji.test(visible), `${name} has an emoji`)
    assert.ok(!visible.includes('!'), `${name} has an exclamation mark`)
    assert.ok(Buffer.byteLength(mail.html) < 100 * 1024, `${name} would be clipped by Gmail`)
    assert.ok(mail.text.length > 200, `${name} has no plain-text part`)
    // A double quote inside style="…" ends the attribute and drops the styles after it.
    for (const style of mail.html.matchAll(/style="([^"]*)"/g)) assert.ok(!style[1].includes('"'))
    for (const image of mail.html.matchAll(/<img [^>]*>/g)) {
      assert.match(image[0], /alt="/, `${name}: an image without alt`)
      assert.match(image[0], /width="\d+"/, `${name}: an image without width`)
      assert.match(image[0], /src="https:\/\/bible-strong\.app\/email\//)
    }
  }
})

test('the welcome shows the eight conversations and the trial end', () => {
  const { renderWelcome } = load('email/premiumMails')
  const mail = renderWelcome({ language: 'fr', trialEndsAt: Date.UTC(2026, 11, 10, 12), store: 'play-store' })
  for (const id of ['lectio-divina', 'pray-passage', 'encouragement', 'compare-translations', 'debated-point', 'prepare-sermon', 'lead-group', 'tell-children']) {
    assert.ok(mail.html.includes(`/email/${id}.jpg`), id)
  }
  assert.ok(mail.text.includes('10 décembre 2026'))
  assert.ok(mail.text.includes('Google Play'))
})

test('the cancellation question links every reason and the unsubscribe page', () => {
  const { renderCancellation } = load('email/premiumMails')
  const mail = renderCancellation({
    language: 'en',
    trial: false,
    endsAt: Date.UTC(2026, 11, 10, 12),
    feedbackUrl: 'https://bible-strong.app/premium/feedback?id=AAAAAAAAAAAAAAAAAAAAAA',
  })
  for (const reason of ['price', 'usage', 'quality', 'trial-only', 'problem', 'other']) {
    assert.ok(mail.html.includes(`id=AAAAAAAAAAAAAAAAAAAAAA&amp;reason=${reason}`), reason)
  }
  assert.ok(mail.html.includes('unsubscribe=1'))
})

test('the language comes from the app, then the Bibles, then the country', () => {
  const { resolveLanguage } = load('email/language')
  assert.equal(resolveLanguage('en-GB', undefined, 'FR'), 'en')
  assert.equal(resolveLanguage(undefined, { bible: { settings: { defaultBibleVersion: 'KJV' } } }, 'FR'), 'en')
  assert.equal(resolveLanguage(undefined, { bible: { settings: { defaultBibleVersion: 'LSG' } } }, 'US'), 'fr')
  assert.equal(resolveLanguage(undefined, {}, 'US'), 'en')
  // The language the app writes in the account comes first.
  assert.equal(resolveLanguage('fr', { language: 'en', bible: { settings: { defaultBibleVersion: 'LSG' } } }, 'FR'), 'en')
  assert.equal(resolveLanguage(undefined, undefined, 'CI'), 'fr')
  // Another interface language gets the English mails, whatever Bible it reads.
  assert.equal(resolveLanguage(undefined, { language: 'es', bible: { settings: { defaultBibleVersion: 'RV1909' } } }, 'ES'), 'en')
  assert.equal(resolveLanguage('pt-BR', undefined, 'BR'), 'en')
})

// --- the webhook -------------------------------------------------------------------------------

test('only the reader starting or stopping a production subscription calls for a mail', () => {
  const { decide } = load('premium-mails', { 'firebase-functions/v2/https': functionsMock, 'firebase-admin': {} })
  const base = { id: 'e1', environment: 'PRODUCTION', app_user_id: 'uid-1', store: 'APP_STORE', period_type: 'TRIAL' }
  assert.deepEqual(decide({ ...base, type: 'INITIAL_PURCHASE' }), { kind: 'welcome', trial: true })
  assert.deepEqual(decide({ ...base, type: 'INITIAL_PURCHASE', period_type: 'NORMAL' }), { kind: 'welcome', trial: false })
  assert.deepEqual(decide({ ...base, type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }), { kind: 'cancellation', trial: true })
  for (const event of [
    { ...base, type: 'TEST' },
    { ...base, type: 'INITIAL_PURCHASE', environment: 'SANDBOX' },
    { ...base, type: 'INITIAL_PURCHASE', store: 'PROMOTIONAL' },
    { ...base, type: 'INITIAL_PURCHASE', period_type: 'PROMOTIONAL' },
    { ...base, type: 'INITIAL_PURCHASE', app_user_id: '$RCAnonymousID:abc' },
    { ...base, type: 'CANCELLATION', cancel_reason: 'BILLING_ERROR' },
    { ...base, type: 'RENEWAL' },
    { ...base, type: 'EXPIRATION' },
  ]) {
    assert.equal(decide(event).kind, 'ignore', JSON.stringify(event))
  }
})

/** A Firestore of plain maps, enough for the functions under test. */
function fakeFirestore() {
  const collections = new Map()
  const col = name => {
    if (!collections.has(name)) collections.set(name, new Map())
    return collections.get(name)
  }
  const doc = (name, id) => ({
    id,
    async create(data) {
      if (col(name).has(id)) throw Object.assign(new Error('exists'), { code: 6 })
      col(name).set(id, { ...data })
    },
    async set(data, options) {
      col(name).set(id, options?.merge ? { ...(col(name).get(id) ?? {}), ...data } : { ...data })
    },
    async get() {
      const data = col(name).get(id)
      return { exists: data !== undefined, data: () => data }
    },
    async delete() {
      col(name).delete(id)
    },
  })
  // Enough of a query for the functions under test: where (==, <=, >=), orderBy, limit.
  const query = (name, filters = [], order = null, max = Infinity) => ({
    where: (field, op, value) => query(name, [...filters, { field, op, value }], order, max),
    orderBy: field => query(name, filters, field, max),
    limit: count => query(name, filters, order, count),
    get: async () => {
      const value = (id, data, field) => (field === '__name__' ? id : data[field])
      let rows = [...col(name)].filter(([id, data]) =>
        filters.every(({ field, op, value: wanted }) => {
          const got = value(id, data, field)
          return op === '==' ? got === wanted : op === '<=' ? got <= wanted : got >= wanted
        })
      )
      if (order) rows.sort((a, b) => (value(a[0], a[1], order) < value(b[0], b[1], order) ? -1 : 1))
      rows = rows.slice(0, max)
      return { empty: rows.length === 0, docs: rows.map(([id, data]) => ({ id, ref: doc(name, id), data: () => data })) }
    },
  })
  const firestore = () => ({
    collection: name => ({ doc: id => doc(name, id), ...query(name) }),
    runTransaction: async fn => fn({ get: ref => ref.get(), set: (ref, data, options) => ref.set(data, options) }),
  })
  firestore.FieldPath = { documentId: () => '__name__' }
  return { collections, firestore }
}

const response = () => {
  const res = { statusCode: 200, headers: {}, body: undefined }
  res.status = code => ((res.statusCode = code), res)
  res.set = (name, value) => ((res.headers[name] = value), res)
  res.json = body => ((res.body = body), res)
  return res
}

function setup({ users = { 'uid-1': { email: 'reader@example.com', displayName: 'Reader' } }, send } = {}) {
  const store = fakeFirestore()
  const sent = []
  const firestore = () => store.firestore()
  firestore.FieldPath = { documentId: () => '__name__' }
  const admin = {
    // Read at each call, so that a test can swap the database.
    firestore,
    auth: () => ({
      getUser: async uid => {
        if (!users[uid]) throw new Error('no user')
        return users[uid]
      },
    }),
  }
  process.env.REVENUECAT_WEBHOOK_AUTH = 'Bearer secret'
  process.env.BREVO_API_KEY = 'brevo-key'
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body)
    sent.push({ url, body })
    if (send) return send(body)
    return new Response(JSON.stringify({ messageId: 'm1' }), { status: 201 })
  }
  const mocks = {
    'firebase-functions/v2/https': functionsMock,
    'firebase-functions/v2/scheduler': { onSchedule: (options, handler) => Object.assign(handler, { options }) },
    'firebase-functions/v1': { auth: { user: () => ({ onCreate: handler => handler }) } },
    'firebase-admin': admin,
  }
  const cache = new Map()
  const module = load('premium-mails', mocks, cache)
  const welcome = load('account-welcome', mocks, cache)
  return { ...module, ...welcome, store, sent }
}

const post = (handler, body, authorization = 'Bearer secret') => {
  const res = response()
  return handler({ method: 'POST', headers: { authorization }, body }, res).then(() => res)
}

const purchase = (overrides = {}) => ({
  event: {
    id: 'evt-1',
    type: 'INITIAL_PURCHASE',
    environment: 'PRODUCTION',
    app_user_id: 'uid-1',
    store: 'APP_STORE',
    period_type: 'TRIAL',
    expiration_at_ms: Date.UTC(2026, 11, 10, 12),
    subscriber_attributes: { language: { value: 'fr' } },
    ...overrides,
  },
})

test('the webhook refuses a call without RevenueCat’s secret', async () => {
  const { revenuecatEvents, sent } = setup()
  const res = await post(revenuecatEvents, purchase(), 'Bearer wrong')
  assert.equal(res.statusCode, 401)
  assert.equal(sent.length, 0)
})

test('a trial welcomes the reader once, in their language', async () => {
  const { revenuecatEvents, sent, store } = setup()
  const first = await post(revenuecatEvents, purchase())
  assert.equal(first.statusCode, 200)
  assert.deepEqual(first.body, { sent: 'welcome' })
  assert.equal(sent.length, 1)
  assert.equal(sent[0].body.to[0].email, 'reader@example.com')
  assert.equal(sent[0].body.subject, 'Votre essai de Bible Strong Premium commence')
  assert.equal(sent[0].body.sender.email, 'stephane@lestudio316.com')

  // RevenueCat sends an event again when it got no answer: nothing is sent twice.
  const again = await post(revenuecatEvents, purchase())
  assert.equal(again.body.ignored, 'already handled')
  // A new subscription soon after is not welcomed again.
  const resubscribed = await post(revenuecatEvents, purchase({ id: 'evt-2' }))
  assert.equal(resubscribed.body.ignored, 'welcomed recently')
  assert.equal(sent.length, 1)
  assert.ok(store.collections.get('premium_mail').get('uid-1').welcomeAt)
})

test('an account without an address gets nothing, and RevenueCat is not asked to retry', async () => {
  const { revenuecatEvents, sent } = setup({ users: { 'uid-1': { email: undefined } } })
  const res = await post(revenuecatEvents, purchase())
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.ignored, 'no email')
  assert.equal(sent.length, 0)
})

test('a cancellation asks why, with a link to a question stored for the answer', async () => {
  const { revenuecatEvents, sent, store } = setup()
  const res = await post(revenuecatEvents, purchase({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE', period_type: 'NORMAL' }))
  assert.deepEqual(res.body, { sent: 'cancellation' })
  const [[id, question]] = [...store.collections.get('premium_feedback')]
  assert.match(id, /^[A-Za-z0-9_-]{22}$/)
  assert.equal(question.uid, 'uid-1')
  assert.equal(question.trial, false)
  assert.ok(sent[0].body.htmlContent.includes(`/fr/premium/feedback?id=${id}&amp;reason=price`))
  assert.ok(!sent[0].body.htmlContent.includes('uid-1'))
})

test('a failed send lets RevenueCat retry and leaves no question behind', async () => {
  const { revenuecatEvents, store } = setup({ send: () => new Response('down', { status: 503 }) })
  const res = await post(revenuecatEvents, purchase({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }))
  assert.equal(res.statusCode, 500)
  assert.equal(store.collections.get('revenuecat_events').size, 0)
  assert.equal(store.collections.get('premium_feedback').size, 0)
})

// --- the answer ------------------------------------------------------------------------------

test('the feedback page records a reason by POST only, and the last answer wins', async () => {
  const { revenuecatEvents, premiumFeedback, store } = setup()
  await post(revenuecatEvents, purchase({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }))
  const [[id]] = [...store.collections.get('premium_feedback')]

  const get = response()
  await premiumFeedback({ method: 'GET', headers: {}, body: {} }, get)
  assert.equal(get.statusCode, 405)

  assert.equal((await post(premiumFeedback, { id: 'short' })).statusCode, 400)
  assert.equal((await post(premiumFeedback, { id: 'B'.repeat(22) })).statusCode, 404)
  assert.equal((await post(premiumFeedback, { id, reason: 'boredom' })).statusCode, 400)

  const read = await post(premiumFeedback, { id })
  assert.equal(read.body.reason, null)
  await post(premiumFeedback, { id, reason: 'price' })
  const answer = await post(premiumFeedback, { id, reason: 'usage', comment: '  Je reviendrai.  ' })
  assert.equal(answer.body.reason, 'usage')
  assert.equal(answer.body.comment, 'Je reviendrai.')
  assert.equal(store.collections.get('premium_feedback').get(id).reason, 'usage')
})

test('unsubscribing stops the next questions', async () => {
  const { revenuecatEvents, premiumFeedback, store, sent } = setup()
  await post(revenuecatEvents, purchase({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }))
  const [[id]] = [...store.collections.get('premium_feedback')]
  const res = await post(premiumFeedback, { id, unsubscribe: true })
  assert.equal(res.body.unsubscribed, true)

  // Months later, another cancellation: no question.
  store.collections.get('premium_mail').get('uid-1').cancellationAt = 0
  const later = await post(revenuecatEvents, purchase({ id: 'evt-9', type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }))
  assert.equal(later.body.ignored, 'opted out')
  assert.equal(sent.length, 1)
})

test('a purchase made before signing in reaches the account through its alias', () => {
  const { accountUid, decide } = load('premium-mails', { 'firebase-functions/v2/https': functionsMock, 'firebase-admin': {} })
  const event = {
    id: 'e1',
    type: 'INITIAL_PURCHASE',
    environment: 'PRODUCTION',
    store: 'APP_STORE',
    app_user_id: '$RCAnonymousID:abc',
    original_app_user_id: '$RCAnonymousID:abc',
    aliases: ['$RCAnonymousID:abc', 'uid-7'],
  }
  assert.equal(accountUid(event), 'uid-7')
  assert.equal(decide(event).kind, 'welcome')
})

test('a mail already sent is never sent again, even when its record fails', async () => {
  const { revenuecatEvents, store, sent } = setup()
  const realFirestore = store.firestore
  // The record written after the send fails.
  store.firestore = () => {
    const db = realFirestore()
    return {
      runTransaction: db.runTransaction,
      collection: name => {
        const collection = db.collection(name)
        if (name !== 'premium_mail') return collection
        return {
          doc: id => {
            const doc = collection.doc(id)
            return { ...doc, set: async () => { throw new Error('quota') } }
          },
        }
      },
    }
  }
  const res = await post(revenuecatEvents, purchase())
  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.body, { sent: 'welcome' })
  assert.equal(sent.length, 1)
  // The event stays recorded: RevenueCat is not asked to send it again.
  assert.equal(store.collections.get('revenuecat_events').size, 1)
})


// --- the daily cap ----------------------------------------------------------------------------

test('the day’s count stops each kind at its cap and records what it skipped', async () => {
  const { reserveMail, releaseMail, DAILY_CAPS, mailDay } = load('email/quota')
  const store = fakeFirestore()
  const db = store.firestore()
  const now = Date.UTC(2026, 11, 3, 23, 30)
  store.collections.set('mail_quota', new Map([[mailDay(now), { sent: DAILY_CAPS['account-welcome'] - 1 }]]))
  assert.equal(await reserveMail(db, 'account-welcome', now), true)
  assert.equal(await reserveMail(db, 'account-welcome', now), false)
  // The Premium mails keep their place above the welcome's cap.
  assert.equal(await reserveMail(db, 'premium-welcome', now), true)
  const day = store.collections.get('mail_quota').get(mailDay(now))
  assert.equal(day.sent, DAILY_CAPS['account-welcome'] + 1)
  assert.deepEqual(day.skipped, { 'account-welcome': 1 })
  await releaseMail(db, 'premium-welcome', now)
  assert.equal(store.collections.get('mail_quota').get(mailDay(now)).sent, DAILY_CAPS['account-welcome'])
  assert.equal(mailDay(now), '2026-12-03')
})

test('a Premium mail over the day’s cap is skipped, not retried', async () => {
  const { revenuecatEvents, store, sent } = setup()
  const { mailDay } = load('email/quota')
  store.collections.set('mail_quota', new Map([[mailDay(Date.now()), { sent: 300 }]]))
  const res = await post(revenuecatEvents, purchase())
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.ignored, 'over daily quota')
  assert.equal(sent.length, 0)
})

// --- the welcome of a new account ---------------------------------------------------------------

test('the welcome of a new account follows the content rules', () => {
  const { renderAccountWelcome } = load('email/accountMail')
  const emoji = /\p{Extended_Pictographic}/u
  for (const language of ['fr', 'en']) {
    const mail = renderAccountWelcome({ language })
    assert.ok(!emoji.test(mail.subject + mail.text))
    assert.ok(!(mail.subject + mail.text).includes('!'))
    assert.ok(Buffer.byteLength(mail.html) < 100 * 1024)
    for (const image of ['lexicon', 'compare', 'dictionary', 'references', 'themes', 'commentaries']) {
      assert.ok(mail.html.includes(`/email/${image}.jpg`), image)
    }
  }
})

test('new accounts are welcomed a few minutes later, once, and never past the cap', async () => {
  const users = {
    'new-1': { email: 'one@example.com' },
    'new-2': { email: 'two@example.com' },
    'fresh': { email: 'fresh@example.com' },
    'trial': { email: 'trial@example.com' },
  }
  const { queueAccountWelcome, sendDueWelcomes, store, sent } = setup({ users })
  const now = Date.now()
  for (const uid of Object.keys(users)) await queueAccountWelcome({ uid, email: users[uid].email })
  const queue = store.collections.get('account_welcome')
  for (const uid of ['new-1', 'new-2', 'trial']) queue.get(uid).createdAt = now - 2 * 60 * 60 * 1000
  // Started a Premium trial meanwhile: its welcome is the Premium one.
  store.collections.set('premium_mail', new Map([['trial', { welcomeAt: now - 1000 }]]))
  store.collections.set('users', new Map([['new-2', { bible: { settings: { defaultBibleVersion: 'KJV' } } }]]))

  const counts = await sendDueWelcomes(now)
  assert.deepEqual(counts, { sent: 2, skipped: 1, 'over quota': 0, failed: 0 })
  assert.deepEqual(sent.map(mail => mail.body.to[0].email).sort(), ['one@example.com', 'two@example.com'])
  assert.equal(sent.find(mail => mail.body.to[0].email === 'two@example.com').body.subject, 'Welcome to Bible Strong')
  assert.deepEqual([...queue.keys()], ['fresh'])
  assert.ok(store.collections.get('premium_mail').get('new-1').accountWelcomeAt)

  // The next run, the cap reached: the last one is dropped, not kept for later.
  queue.get('fresh').createdAt = now - 2 * 60 * 60 * 1000
  const { mailDay } = load('email/quota')
  store.collections.set('mail_quota', new Map([[mailDay(now), { sent: 250 }]]))
  const later = await sendDueWelcomes(now)
  assert.equal(later['over quota'], 1)
  assert.equal(queue.size, 0)
  assert.equal(sent.length, 2)
})

test('a welcome that fails to send waits for the next run, three times at most', async () => {
  const { queueAccountWelcome, sendDueWelcomes, store } = setup({
    users: { 'new-1': { email: 'one@example.com' } },
    send: () => new Response('down', { status: 503 }),
  })
  await queueAccountWelcome({ uid: 'new-1', email: 'one@example.com' })
  const queue = store.collections.get('account_welcome')
  queue.get('new-1').createdAt = Date.now() - 2 * 60 * 60 * 1000
  for (let run = 0; run < 3; run++) await sendDueWelcomes()
  assert.equal(queue.get('new-1').attempts, 3)
  // Its place in the day's count was given back each time.
  const { mailDay } = load('email/quota')
  assert.equal(store.collections.get('mail_quota').get(mailDay(Date.now())).sent, 0)
  await sendDueWelcomes()
  assert.equal(queue.size, 0)
})

test('the month’s report is sent only when mails were skipped', async () => {
  const { readLastMonth, renderQuotaReport, store } = setup()
  store.collections.set(
    'mail_quota',
    new Map([
      ['2026-11-30', { sent: 120, byKind: { 'account-welcome': 120 } }],
      ['2026-12-01', { sent: 290, byKind: { 'account-welcome': 250, 'premium-welcome': 40 }, skipped: { 'account-welcome': 26 } }],
      ['2026-12-02', { sent: 200, byKind: {} }],
      ['2027-01-01', { sent: 5, byKind: {} }],
    ])
  )
  const december = await readLastMonth(Date.UTC(2027, 0, 1, 8))
  assert.equal(december.month, '2026-12')
  assert.deepEqual(december.days.map(day => day.day), ['2026-12-01', '2026-12-02'])
  const report = renderQuotaReport(december)
  assert.ok(report.subject.includes('2026-12'))
  assert.ok(report.text.includes('316'))
  assert.equal(renderQuotaReport(await readLastMonth(Date.UTC(2026, 11, 1, 8))), null)
})
