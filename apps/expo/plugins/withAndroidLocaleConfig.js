const fs = require('fs')
const path = require('path')
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins')

// Android 13+ per-app language: the system settings list the languages of
// res/xml/locales_config.xml under the app, and the Play Store reads them too.
// https://developer.android.com/guide/topics/resources/app-languages

const LOCALE_CONFIG_RESOURCE = 'locales_config'

const renderLocaleConfig = locales => {
  if (!Array.isArray(locales) || locales.length === 0) {
    throw new Error('withAndroidLocaleConfig: give at least one locale')
  }
  const entries = locales.map(locale => `  <locale android:name="${locale}"/>`).join('\n')
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<locale-config xmlns:android="http://schemas.android.com/apk/res/android">',
    entries,
    '</locale-config>',
    '',
  ].join('\n')
}

const setLocaleConfigAttribute = androidManifest => {
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest)
  application.$['android:localeConfig'] = `@xml/${LOCALE_CONFIG_RESOURCE}`
  return androidManifest
}

const withAndroidLocaleConfig = (config, { locales } = {}) => {
  const xml = renderLocaleConfig(locales)

  config = withDangerousMod(config, [
    'android',
    async config => {
      const resDir = await AndroidConfig.Paths.getResourceFolderAsync(config.modRequest.projectRoot)
      const xmlDir = path.join(resDir, 'xml')
      await fs.promises.mkdir(xmlDir, { recursive: true })
      await fs.promises.writeFile(path.join(xmlDir, `${LOCALE_CONFIG_RESOURCE}.xml`), xml)
      return config
    },
  ])

  return withAndroidManifest(config, async config => {
    config.modResults = setLocaleConfigAttribute(config.modResults)
    return config
  })
}

module.exports = withAndroidLocaleConfig
module.exports.renderLocaleConfig = renderLocaleConfig
module.exports.setLocaleConfigAttribute = setLocaleConfigAttribute
