import type { ResourceLanguage } from '../resources/publicSite'

export type BibleVersion = {
  id: string
  name: string
  nameEn?: string
  /** BCP 47 language of the text; `he-grc` pairs both original languages. */
  language: string
  copyright?: string
}

// Display metadata of the Bibles served online. The shared catalog only carries identities,
// so names and notices mirror the study workspace (apps/expo/src/helpers/bibleVersions.ts).
// A test keeps this list aligned with the catalog without bundling it into the page.
export const BIBLE_VERSIONS: readonly BibleVersion[] = [
  { id: 'AMP', name: 'Amplified Bible', language: 'en', copyright: '© 2015 by The Lockman Foundation, La Habra, CA 90631' },
  { id: 'ASV', name: 'American Standard Version', language: 'en', copyright: '1901 — Public Domain' },
  { id: 'BBE', name: 'Bible in Basic English', language: 'en', copyright: 'The Bible in Basic English. Public domain. Text from eBible.org.' },
  { id: 'BCC1923', name: 'Bible catholique Crampon 1923', language: 'fr', copyright: '© mission-web.com' },
  { id: 'BDS', name: 'Bible du Semeur', language: 'fr', copyright: '© 2000 Société Biblique Internationale' },
  { id: 'BES', name: 'Biblia en Español Sencillo', language: 'es', copyright: 'La Biblia en Español Sencillo. Dominio público. Texto de eBible.org.' },
  { id: 'BFC', name: 'Bible en Français courant', language: 'fr', copyright: '© Alliance Biblique Française' },
  { id: 'BHG', name: 'Bible hébraïque et grecque', nameEn: 'Hebrew & Greek Bible', language: 'he-grc', copyright: 'STEPBible.org / Tyndale House Cambridge — CC BY 4.0' },
  { id: 'BHS', name: 'Codex de Leningrad (AT)', nameEn: 'Leningrad Codex (OT)', language: 'he', copyright: 'Westminster Leningrad Codex — domaine public' },
  { id: 'BLIVRE', name: 'Bíblia Livre', language: 'pt', copyright: 'Bíblia Livre © 2018 Diego Santos, Mario Sérgio e Marco Teles, CC BY 3.0 BR. Texto de eBible.org; palavras de Jesus em vermelho acrescentadas por Bible Strong.' },
  { id: 'BPM', name: 'Bíblia Portuguesa Mundial', language: 'pt', copyright: 'Bíblia Portuguesa Mundial. Domínio público; rascunho em revisão. Texto de eBible.org.' },
  { id: 'BSB', name: 'Berean Standard Bible', language: 'en', copyright: '© Berean Bible — CC0 / Public Domain' },
  { id: 'CEV', name: 'Contemporary English Version', language: 'en', copyright: 'Contemporary English Version, Second Edition (CEV®) © 2006 American Bible Society. All rights reserved.' },
  { id: 'CHU', name: 'Bible Chouraqui 1985', language: 'fr', copyright: '© 1977 Editions Desclée de Brouwer' },
  { id: 'CSB', name: 'Christian Standard Bible', language: 'en', copyright: '© 2017 Holman Bible Publishers' },
  { id: 'DARBY', name: 'Darby Bible', language: 'en', copyright: '1889 — Public Domain' },
  { id: 'DBR', name: 'Bible Darby révisée', language: 'fr', copyright: '© Bibles et Publications Chrétiennes - CC BY-NC-ND' },
  { id: 'DBY', name: 'Bible Darby', language: 'fr', copyright: '1890 Libre de droit' },
  { id: 'DEL', name: "Tanach and Delitzsch's Hebrew New Testament", language: 'he', copyright: '© Bible Society in Israel, 2018.' },
  { id: 'DIO1885', name: 'Diodati 1885', language: 'it', copyright: 'La Sacra Bibbia, versione di Giovanni Diodati, edizione 1885. Pubblico dominio. Testo da eBible.org.' },
  { id: 'DRA', name: 'Douay-Rheims 1899', language: 'en', copyright: 'Douay-Rheims Bible, American Edition of 1899. Public domain. Text from eBible.org.' },
  { id: 'EASY', name: 'EasyEnglish Bible 2018', language: 'en', copyright: 'Copyright © MissionAssist 2018' },
  { id: 'ELB1905', name: 'Elberfelder 1905 (unrevidiert)', language: 'de', copyright: 'Darby Unrevidierte Elberfelder, 1905. Gemeinfrei. Text von eBible.org.' },
  { id: 'ELBBK', name: 'Elberfelder (bibelkommentare.de)', language: 'de', copyright: 'Elberfelder Übersetzung (Version von bibelkommentare.de) © 2019 Verbreitung des christlichen Glaubens e.V., CC BY-NC-ND 4.0. Text von eBible.org.' },
  { id: 'ESV', name: 'English Standard Version', language: 'en', copyright: '© 2001 Crossway Bibles' },
  { id: 'FBV', name: 'Free Bible Version', language: 'en', copyright: 'Free Bible Version © 2018 Jonathan Gallagher, CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.' },
  { id: 'FMAR', name: 'Martin 1744', language: 'fr', copyright: '1744 Libre de droit' },
  { id: 'FRC97', name: 'Français courant', language: 'fr', copyright: '© Alliance Biblique Française' },
  { id: 'GNT', name: 'Good News Translation', language: 'en', copyright: 'Good News Translation® (Today’s English Version, Second Edition) © 1992 American Bible Society. All rights reserved.' },
  { id: 'GNV', name: 'Geneva Bible 1599', language: 'en', copyright: 'Geneva Bible, 1599 edition. Public domain. Text from eBible.org.' },
  { id: 'GW', name: 'God’s Word Translation', language: 'en', copyright: '© 1995 God’s Word to the Nations Bible Society' },
  { id: 'IFB', name: 'Bibbia della libertà italiana', language: 'it', copyright: 'Bibbia della libertà italiana. Pubblico dominio (CC0); bozza in revisione. Testo da eBible.org.' },
  { id: 'KJF', name: 'King James Française', language: 'fr', copyright: '© 1611 Traduction française, Bible des réformateurs 2006' },
  { id: 'KJV', name: 'King James Version', language: 'en', copyright: 'Public Domain except in the United Kingdom (Crown rights)' },
  { id: 'LAU', name: 'Bible de Lausanne 1872', nameEn: 'Lausanne Bible 1872', language: 'fr', copyright: '1872 - Domaine public' },
  { id: 'LSG', name: 'Bible Segond 1910', language: 'fr', copyright: '1910 - Libre de droit' },
  { id: 'LSV', name: 'Literal Standard Version', language: 'en', copyright: 'Literal Standard Version © 2020 Covenant Press, CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.' },
  { id: 'LUTH1912', name: 'Lutherbibel 1912', language: 'de', copyright: 'Die Bibel nach der Übersetzung Martin Luthers, Ausgabe 1912. Gemeinfrei. Text von eBible.org.' },
  { id: 'LXX', name: 'Septante (AT)', nameEn: 'Septuagint (OT)', language: 'grc', copyright: 'Texte grec-français édité par ThéoTeX Éditions - theotex.org' },
  { id: 'LXX_FR', name: 'Septante française (AT)', nameEn: 'French Septuagint (OT)', language: 'fr', copyright: 'Texte grec-français édité par ThéoTeX Éditions - theotex.org' },
  { id: 'MSB', name: 'Majority Standard Bible', language: 'en', copyright: 'Majority Standard Bible. Public domain. Text from eBible.org.' },
  { id: 'NASB1995', name: 'New American Standard Bible 1995', language: 'en', copyright: '© 1960–1995 The Lockman Foundation. All rights reserved.' },
  { id: 'NASB2020', name: 'New American Standard Bible 2020', language: 'en', copyright: '© 1960–2020 The Lockman Foundation. All rights reserved.' },
  { id: 'NBG51', name: 'NBG-vertaling 1951', language: 'nl', copyright: 'NBG-vertaling 1951 © 2024 Jantinus Daling, GNU FDL. Tekst van eBible.org; woorden van Jezus in rood toegevoegd door Bible Strong.' },
  { id: 'NBS', name: 'Nouvelle Bible Segond', language: 'fr', copyright: '© 2002 Société Biblique Française' },
  { id: 'NBVES', name: 'Nueva Biblia Viva', language: 'es', copyright: 'Biblica® Open Nueva Biblia Viva © 2008 Biblica, Inc., CC BY-SA 4.0. Texto de eBible.org.' },
  { id: 'NBVPT', name: 'Nova Bíblia Viva', language: 'pt', copyright: 'Biblica® Open Nova Bíblia Viva © 2007, 2010 Biblica, Inc., CC BY-SA 4.0. Texto de eBible.org; palavras de Jesus em vermelho acrescentadas por Bible Strong.' },
  { id: 'NCL', name: 'Sainte Bible néo-Crampon Libre', language: 'fr', copyright: 'Sainte Bible néo-Crampon Libre © 2022 Fraternité de Tibériade, CC BY-SA 4.0. Texte mis en forme par Bible Strong (introductions, renvois et numéros Strong retirés).' },
  { id: 'NEG79', name: 'Nouvelle Edition de Genève 1979', language: 'fr', copyright: '© 1979 Société Biblique de Genève' },
  { id: 'NET', name: 'New English Translation', language: 'en', copyright: '© 1996-2016 Biblical Studies Press, L.L.C.' },
  { id: 'NFC', name: 'Nouvelle Français courant', language: 'fr', copyright: "Alliance biblique française Bibli'0, ©2019" },
  { id: 'NIV', name: 'New International Version', language: 'en', copyright: '© NIV® 1973, 1978, 1984, 2011 Biblica' },
  { id: 'NKJV', name: 'New King James Version', language: 'en', copyright: '© 1982 Thomas Nelson, Inc' },
  { id: 'NLT', name: 'New Living Translation', language: 'en', copyright: '© 1996, 2004, 2015 Tyndale House Foundation' },
  { id: 'NVS78P', name: 'Nouvelle Segond révisée', language: 'fr', copyright: '© Alliance Biblique Française' },
  { id: 'OJB', name: 'Orthodox Jewish Bible', language: 'en', copyright: 'The Orthodox Jewish Bible © 2002-2011, 2021, 2024 Artists for Israel International, CC BY 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.' },
  { id: 'OPV', name: 'OpenVertaling', language: 'nl', copyright: 'OpenVertaling, CC0 1.0. Tekst van eBible.org.' },
  { id: 'OPW', name: 'OpenWoord', language: 'nl', copyright: 'OpenWoord, een parafrase van de Statenvertaling. Publiek domein. Tekst van eBible.org.' },
  { id: 'OST', name: 'Ostervald', language: 'fr', copyright: '1881 Libre de droit' },
  { id: 'PDPT', name: 'Palabra de Dios para ti', language: 'es', copyright: 'Palabra de Dios para ti © 2020 Asociación Bíblica Latinoamericana, CC BY 4.0. Texto de eBible.org.' },
  { id: 'PDV2017', name: 'Parole de Vie 2017', language: 'fr', copyright: "© 2000 Société biblique française - Bibli'O" },
  { id: 'POV', name: 'Parole vivante (NT)', language: 'fr', copyright: '© 2013' },
  { id: 'RIV1927', name: 'Riveduta 1927', language: 'it', copyright: 'La Sacra Bibbia, versione Riveduta di Giovanni Luzzi, 1927. Pubblico dominio. Testo da eBible.org.' },
  { id: 'RLT', name: 'Revised Literal Translation', language: 'en', copyright: '© 2018 Michael W. Jones, Sr. — GPL' },
  { id: 'RV1895', name: 'Revised Version 1895', language: 'en', copyright: '1895 — Public Domain' },
  { id: 'RV1909', name: 'Reina-Valera 1909', language: 'es', copyright: 'Santa Biblia, versión Reina-Valera 1909. Dominio público. Texto de eBible.org.' },
  { id: 'RVG', name: 'Reina Valera Gómez', language: 'es', copyright: 'Santa Biblia Reina Valera Gómez © 2004, 2010, 2023 Humberto Gómez Caballero. Se permite copiarla sin cambios y sin fines de lucro. Texto de eBible.org.' },
  { id: 'RWEBSTER', name: "Revised Webster's Bible", language: 'en', copyright: '1833 — Public Domain' },
  { id: 'S21', name: 'Bible Segond 21', language: 'fr', copyright: '© 2007 Société Biblique de Genève' },
  { id: 'SBLF', name: 'Sainte Bible libre pour le monde', language: 'fr', copyright: 'Sainte Bible libre pour le monde. Domaine public ; brouillon en cours de révision. Texte d’eBible.org.' },
  { id: 'SBLGNT', name: 'SBL NT. Grec (NT)', nameEn: 'SBL NT. Greek (NT)', language: 'grc', copyright: '© 2010 Society of Bible Litterature' },
  { id: 'SBLL', name: 'Santa Biblia libre Latinoamericano', language: 'es', copyright: 'Santa Biblia libre Latinoamericano. Dominio público; borrador en revisión. Texto de eBible.org.' },
  { id: 'SBLM', name: 'Santa Biblia libre para el mundo', language: 'es', copyright: 'Santa Biblia libre para el mundo. Dominio público; borrador en revisión. Texto de eBible.org.' },
  { id: 'SCH1951', name: 'Schlachter 1951', language: 'de', copyright: 'Die Schlachter-Bibel 1951 © 1951 Genfer Bibelgesellschaft, CC BY 4.0. Text von eBible.org; Worte Jesu in Rot von Bible Strong ergänzt.' },
  { id: 'SV1917', name: 'Statenvertaling 1917', language: 'nl', copyright: 'Statenvertaling, editie 1917. Publiek domein. Tekst van eBible.org.' },
  { id: 'T4T', name: 'Translation for Translators', language: 'en', copyright: 'Translation for Translators © Ellis W. Deibler Jr., CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.' },
  { id: 'TKW1906', name: 'Textbibel (Kautzsch-Weizsäcker)', language: 'de', copyright: 'Textbibel des Alten und Neuen Testaments von Emil Kautzsch und Carl Weizsäcker. Gemeinfrei. Text von eBible.org.' },
  { id: 'TLV', name: 'Tree of Life Version', language: 'en', copyright: '© 2015 The Messianic Jewish Family Bible Society' },
  { id: 'TR1624', name: 'Elzevir Textus Receptus 1624 (NT)', language: 'grc' },
  { id: 'TR1894', name: 'Scrivener’s Textus Receptus 1894 (NT)', language: 'grc' },
  { id: 'ULB', name: 'Unlocked Literal Bible', language: 'en', copyright: 'Unlocked Literal Bible © 2017 Door43 World Missions Community, CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.' },
  { id: 'V1602P', name: 'Valera 1602 Purificada', language: 'es', copyright: 'Santa Biblia Valera 1602 Purificada © 2007, 2019, 2024 Iglesia Bautista Bíblica de la Gracia. Se permite copiarla sin cambios y sin fines de lucro. Texto de eBible.org.' },
  { id: 'VBL', name: 'Versión Biblia Libre', language: 'es', copyright: 'Versión Biblia Libre © 2025 Jonathan Gallagher, CC BY-SA 4.0. Texto de eBible.org; palabras de Jesús en rojo añadidas por Bible Strong.' },
  { id: 'VUL', name: 'Vulgate clémentine (latin)', nameEn: 'Clementine Vulgate (Latin)', language: 'la', copyright: 'Domaine public - Clementine Text Project' },
  { id: 'WEB', name: 'World English Bible', language: 'en', copyright: 'Public Domain' },
  { id: 'WEBU', name: 'World English Bible Updated', language: 'en', copyright: 'World English Bible Updated. Public domain. Text from eBible.org.' },
  { id: 'WMB', name: 'World Messianic Bible', language: 'en', copyright: 'World Messianic Bible. Public domain. Text from eBible.org.' },
  { id: 'YLT', name: "Young's Literal Translation", language: 'en', copyright: "Young's Literal Translation. Public domain. Text from eBible.org." },
]

const versionsBySlug = new Map(BIBLE_VERSIONS.map(version => [bibleVersionSlug(version.id), version]))

/** `LXX_FR` reads `lxx-fr` in a path, as in the study workspace (ADR-0053). */
export function bibleVersionSlug(versionId: string): string {
  return versionId.toLowerCase().replaceAll('_', '-')
}

/** Finds a version by its path slug or by its identity (`lxx-fr`, `LXX_FR`). */
export const findBibleVersion = (slug: string | undefined): BibleVersion | undefined =>
  slug ? versionsBySlug.get(bibleVersionSlug(slug)) : undefined

/**
 * The interface language of a Bible page: the text language when the site speaks it,
 * otherwise French unless English glosses were asked for.
 */
export const bibleVersionPageLanguage = (
  version: BibleVersion,
  gloss?: string
): ResourceLanguage => (version.language === 'en' || gloss === 'en' ? 'en' : 'fr')

export const bibleVersionName = (version: BibleVersion, language: ResourceLanguage): string =>
  (language === 'en' && version.nameEn) || version.name

/**
 * Whether a version is expected to carry a book, from the testament its name announces.
 * Deuterocanonical books are only linked within the version being read.
 */
export const bibleVersionCoversBook = (version: BibleVersion, book: number): boolean => {
  if (book > 66) return false
  if (/\((?:AT|OT)\)/u.test(version.name)) return book <= 39
  if (/\(NT\)/u.test(version.name)) return book >= 40
  return true
}

/** The Bible a reference opens in when no version is asked for. */
export const defaultBibleVersionId = (language: ResourceLanguage): string =>
  language === 'en' ? 'KJV' : 'LSG'
