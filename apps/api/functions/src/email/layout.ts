// The frame of every Bible Strong mail, on the design system: the canvas as ground, one surface
// card, ink text, titles in the serif family at weight 400, the interface in the sans family, one
// solid button. Mail clients read tables and inline styles; a <style> block only adds the dark
// theme where the client honours it (Apple Mail, iOS, some webmails).

import { color, font, radius } from './tokens'
import type { MailLanguage } from './copy'

/** Public folder of the site that holds the mail images (apps/site/public/email). */
export const ASSET_BASE = 'https://bible-strong.app/email'

const L = color.light
const D = color.dark

/** French spacing: a ? : ; » never starts a line, nor follows « alone. */
export const keepPunctuation = (text: string) =>
  text.replace(/ ([?:;!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')

export const escapeHtml = (text: string) =>
  keepPunctuation(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A block of the mail, with its HTML and its plain-text twin. */
export type Block = { html: string; text: string }

export const paragraph = (text: string): Block => ({
  html: `<p class="bs-ink" style="margin:0 0 16px;font-family:${font.sans};font-size:16px;line-height:24px;color:${L.ink}">${escapeHtml(text)}</p>`,
  text,
})

export const eyebrow = (text: string): Block => ({
  html: `<p class="bs-muted" style="margin:0 0 8px;font-family:${font.sans};font-size:13px;line-height:20px;font-weight:500;letter-spacing:0.14em;text-transform:uppercase;color:${L.muted}">${escapeHtml(text)}</p>`,
  text: text.toUpperCase(),
})

export const title = (text: string): Block => ({
  html: `<h1 class="bs-ink" style="margin:0 0 16px;font-family:${font.serif};font-size:30px;line-height:38px;font-weight:400;color:${L.ink}">${escapeHtml(text)}</h1>`,
  text: `${text}\n${'='.repeat(Math.min(text.length, 60))}`,
})

export const heading = (text: string): Block => ({
  html: `<h2 class="bs-ink" style="margin:32px 0 12px;font-family:${font.sans};font-size:20px;line-height:28px;font-weight:600;color:${L.ink}">${escapeHtml(text)}</h2>`,
  text: `\n${text}\n${'-'.repeat(Math.min(text.length, 60))}`,
})

/** The one solid element of the mail. */
export const button = (label: string, href: string): Block => ({
  html: `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr><td class="bs-cta" style="border-radius:${radius.pill};background:${L.cta}"><a class="bs-cta-ink" href="${escapeHtml(href)}" style="display:inline-block;padding:12px 24px;font-family:${font.sans};font-size:15px;line-height:20px;font-weight:600;color:${L.ctaInk};text-decoration:none;border-radius:${radius.pill}">${escapeHtml(label)}</a></td></tr></table>`,
  text: `${label} : ${href}`,
})

/** A row of text in a soft panel, with a link: the shape of a choice, not a second button. */
export const choice = (label: string, href: string): Block => ({
  html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px"><tr><td class="bs-soft" style="border-radius:${radius.panel};background:${L.accentSoft}"><a class="bs-link" href="${escapeHtml(href)}" style="display:block;padding:14px 18px;font-family:${font.sans};font-size:15px;line-height:20px;font-weight:600;color:${L.accentInk};text-decoration:none">${escapeHtml(label)}</a></td></tr></table>`,
  text: `- ${label} : ${href}`,
})

export const list = (items: string[]): Block => ({
  html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px">${items
    .map(
      item =>
        `<tr><td valign="top" style="width:20px;padding:0 0 10px;font-family:${font.sans};font-size:16px;line-height:24px;color:${color.brand}">•</td><td class="bs-ink" style="padding:0 0 10px;font-family:${font.sans};font-size:16px;line-height:24px;color:${L.ink}">${escapeHtml(item)}</td></tr>`
    )
    .join('')}</table>`,
  text: items.map(item => `- ${item}`).join('\n'),
})

/** Strobi's face beside a line of his, as in the app's conversations. */
export const strobiSays = (text: string, alt: string): Block => ({
  html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr><td valign="middle" style="width:56px;padding-right:14px"><img src="${ASSET_BASE}/strobi.png" width="56" height="56" alt="${escapeHtml(alt)}" style="display:block;width:56px;height:56px;border:0"></td><td valign="middle" class="bs-soft" style="border-radius:${radius.panel};background:${L.accentSoft};padding:14px 18px;font-family:${font.serif};font-size:17px;line-height:27px;color:${L.ink}"><span class="bs-ink">${escapeHtml(text)}</span></td></tr></table>`,
  text: `Strobi : « ${text} »`,
})

/** Cards of the « Avec Strobi » conversations, two by two. */
export const cards = (items: { image: string; title: string; line: string }[]): Block => {
  const cell = (item: (typeof items)[number]) =>
    `<td valign="top" width="50%" style="width:50%;padding:0 6px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bs-surface" style="background:${L.surface};border-radius:${radius.panel}"><tr><td style="padding:0"><img src="${ASSET_BASE}/${item.image}" width="240" alt="" style="display:block;width:100%;max-width:240px;height:auto;border:0;border-radius:${radius.panel} ${radius.panel} 0 0"></td></tr><tr><td style="padding:12px 14px 14px"><p class="bs-ink" style="margin:0 0 4px;font-family:${font.sans};font-size:15px;line-height:20px;font-weight:600;color:${L.ink}">${escapeHtml(item.title)}</p><p class="bs-muted" style="margin:0;font-family:${font.sans};font-size:13px;line-height:18px;color:${L.muted}">${escapeHtml(item.line)}</p></td></tr></table></td>`
  const rows: string[] = []
  for (let i = 0; i < items.length; i += 2) {
    rows.push(`<tr>${cell(items[i])}${items[i + 1] ? cell(items[i + 1]) : '<td width="50%"></td>'}</tr>`)
  }
  return {
    html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bs-canvas" style="margin:0 0 8px;background:${L.canvas};border-radius:${radius.panel}"><tr><td style="padding:12px 6px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join('')}</table></td></tr></table>`,
    text: items.map(item => `- ${item.title} : ${item.line}`).join('\n'),
  }
}

export const signature = (name: string, line: string): Block => ({
  html: `<p class="bs-ink" style="margin:24px 0 0;font-family:${font.sans};font-size:16px;line-height:24px;color:${L.ink}">${escapeHtml(line)}</p><p class="bs-ink" style="margin:16px 0 0;font-family:${font.sans};font-size:16px;line-height:24px;color:${L.ink}">${escapeHtml(name)}<br><span class="bs-muted" style="color:${L.muted}">Bible Strong</span></p>`,
  text: `${line}\n\n${name}\nBible Strong`,
})

export type Footer = { line: string; links: { label: string; href: string }[] }

export type Mail = { subject: string; html: string; text: string }

/** Assembles the blocks into a full mail. `preheader` is the line inboxes show after the subject. */
export const renderMail = ({
  language,
  subject,
  preheader,
  blocks,
  footer,
}: {
  language: MailLanguage
  subject: string
  preheader: string
  blocks: Block[]
  footer: Footer
}): Mail => {
  const footerLinks = footer.links
    .map(
      link =>
        `<a class="bs-muted" href="${escapeHtml(link.href)}" style="color:${L.muted};text-decoration:underline">${escapeHtml(link.label)}</a>`
    )
    .join(' · ')
  const html = `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,400&display=swap" rel="stylesheet">
<title>${escapeHtml(subject)}</title>
<style>
@media (prefers-color-scheme: dark) {
  .bs-canvas { background: ${D.canvas} !important; }
  .bs-surface { background: ${D.surface} !important; }
  .bs-soft { background: ${D.accentSoft} !important; }
  .bs-ink { color: ${D.ink} !important; }
  .bs-muted { color: ${D.muted} !important; }
  .bs-link { color: ${D.accentInk} !important; }
  .bs-cta { background: ${D.cta} !important; }
  .bs-cta-ink { color: ${D.ctaInk} !important; }
}
@media (max-width: 600px) {
  .bs-pad { padding: 24px 20px !important; }
}
</style>
</head>
<body class="bs-canvas" style="margin:0;padding:0;background:${L.canvas}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bs-canvas" style="background:${L.canvas}">
<tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td style="padding:0 8px 20px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" style="padding-right:10px"><img src="${ASSET_BASE}/mark.png" width="40" height="40" alt="" style="display:block;width:40px;height:40px;border:0"></td>
<td valign="middle" class="bs-ink" style="font-family:${font.sans};font-size:17px;line-height:24px;font-weight:600;color:${L.ink}">Bible Strong</td>
</tr></table>
</td></tr>
<tr><td class="bs-surface bs-pad" style="background:${L.surface};border-radius:${radius.card};padding:32px">
${blocks.map(block => block.html).join('\n')}
</td></tr>
<tr><td class="bs-muted" style="padding:20px 8px 0;font-family:${font.sans};font-size:12px;line-height:18px;color:${L.muted}">${escapeHtml(footer.line)}${footerLinks ? `<br>${footerLinks}` : ''}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
  const text = [
    ...blocks.map(block => block.text),
    '',
    '--',
    footer.line,
    ...footer.links.map(link => `${link.label} : ${link.href}`),
  ].join('\n\n')
  return { subject, html, text: text.replace(/\n{3,}/g, '\n\n').trim() + '\n' }
}
