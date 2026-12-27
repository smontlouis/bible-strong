import fs from 'fs'
import path from 'path'

import { ACTIVE_LANGUAGES } from '~helpers/languageUtils'

const {
  renderLocaleConfig,
  setLocaleConfigAttribute,
}: {
  renderLocaleConfig: (locales: string[]) => string
  setLocaleConfigAttribute: (manifest: unknown) => {
    manifest: { application: { $: Record<string, string> }[] }
  }
} = require('../withAndroidLocaleConfig')

describe('Android per-app language plugin', () => {
  it('lists every locale in locales_config.xml', () => {
    const xml = renderLocaleConfig(['en', 'fr', 'pt'])
    expect(xml).toContain(
      '<locale-config xmlns:android="http://schemas.android.com/apk/res/android">'
    )
    expect(xml).toContain('<locale android:name="en"/>')
    expect(xml).toContain('<locale android:name="fr"/>')
    expect(xml).toContain('<locale android:name="pt"/>')
  })

  it('refuses an empty list', () => {
    expect(() => renderLocaleConfig([])).toThrow('at least one locale')
  })

  it('points the application at the locale config', () => {
    const manifest = {
      manifest: { application: [{ $: { 'android:name': '.MainApplication' } }] },
    }
    const result = setLocaleConfigAttribute(manifest)
    expect(result.manifest.application[0].$['android:localeConfig']).toBe('@xml/locales_config')
  })
})

describe('Native language metadata', () => {
  const appConfig = fs.readFileSync(path.join(__dirname, '../../app.config.ts'), 'utf8')
  const declared = appConfig.match(/const APP_LANGUAGES = \[([^\]]*)\]/)?.[1] ?? ''
  const appLanguages = [...declared.matchAll(/'([a-z]+)'/g)].map(match => match[1])

  it('declares the interface languages of the app', () => {
    expect([...appLanguages].sort()).toEqual([...ACTIVE_LANGUAGES].sort())
  })

  it.each([...ACTIVE_LANGUAGES])('has a non-empty Info.plist translation for %s', lang => {
    const file = path.join(__dirname, `../../i18n/native/${lang}.json`)
    const strings = JSON.parse(fs.readFileSync(file, 'utf8')).ios as Record<string, string>
    expect(strings.NSMicrophoneUsageDescription).toMatch(/Strobi/)
  })
})
