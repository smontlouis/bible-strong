// Writes every mail to readers (Premium, new account) as an HTML file to look at, with the images read from the site's
// public folder instead of bible-strong.app. Run `yarn build` first.
//   node scripts/preview-premium-mails.mjs [output folder]
import { mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const { renderWelcome, renderCancellation } = require('../lib/email/premiumMails.js')
const { ASSET_BASE } = require('../lib/email/layout.js')
const { renderAccountWelcome } = require('../lib/email/accountMail.js')

const out = path.resolve(process.argv[2] ?? path.join(os.tmpdir(), 'bible-strong-mail-previews'))
mkdirSync(out, { recursive: true })
const localAssets = 'file://' + path.resolve(here, '../../../site/public/email')
const trialEnd = Date.UTC(2026, 11, 10, 12)
const feedbackUrl = language => `https://bible-strong.app${language === 'fr' ? '/fr' : ''}/premium/feedback?id=PREVIEWPREVIEWPREVIEW0`

const mails = []
for (const language of ['fr', 'en']) {
  mails.push([`account-welcome-${language}`, renderAccountWelcome({ language })])
  mails.push([`welcome-trial-${language}`, renderWelcome({ language, trialEndsAt: trialEnd, store: 'app-store' })])
  mails.push([`welcome-paid-${language}`, renderWelcome({ language, trialEndsAt: null, store: 'play-store' })])
  mails.push([`cancel-trial-${language}`, renderCancellation({ language, trial: true, endsAt: trialEnd, feedbackUrl: feedbackUrl(language) })])
  mails.push([`cancel-paid-${language}`, renderCancellation({ language, trial: false, endsAt: trialEnd, feedbackUrl: feedbackUrl(language) })])
}

for (const [name, mail] of mails) {
  writeFileSync(path.join(out, `${name}.html`), mail.html.split(ASSET_BASE).join(localAssets))
  writeFileSync(path.join(out, `${name}.txt`), `${mail.subject}\n\n${mail.text}`)
  console.log(`${name}: ${mail.subject} (${(Buffer.byteLength(mail.html) / 1024).toFixed(1)} KB)`)
}
console.log(`Written to ${out}`)
