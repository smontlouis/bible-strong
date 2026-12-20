import { getLanguage } from '~i18n'
import { getIfLocalResourceNeedsDownload } from '~features/resources/resourceAvailability'
import {
  type BibleCanonId,
  type BibleTestament,
  getBookIdsForCanon,
  isBookInTestament,
} from './bibleBookCatalog'
import type { StrongBibleDatasetId } from './strongBiblePublications'
import { createOfflineCopyId } from './offlineCopyId'
import {
  bibleVersification,
  type VersificationId,
} from '@bible-strong/resource-domain/versification'

export type BibleVersificationId =
  | 'bible-strong-default'
  | 'bible-strong-french-4-chapter-joel'
  | 'bible-strong-catholic-extended-esther-daniel'
  | 'theotex-septuagint'
  | 'clementine-vulgate'

export type BibleVersionLanguage =
  | 'fr'
  | 'en'
  | 'de'
  | 'es'
  | 'it'
  | 'nl'
  | 'pt'
  | 'he'
  | 'grc'
  | 'he-grc'
  | 'la'

export type TranslationReadingProfile =
  | 'word-for-word'
  | 'balanced'
  | 'thought-for-thought'
  | 'paraphrase'

export const getIfVersionNeedsUpdate = async (versionId: string) => {
  if (await getIfVersionNeedsDownload(versionId)) return false
  const { resolveResourceCatalogStatus } = await import('./resourcePublication')
  const status = await resolveResourceCatalogStatus(
    createOfflineCopyId({ kind: 'bible', versionId })
  )
  return status === 'update-available'
}

export const getIfVersionNeedsDownload = async (versionId: string) => {
  return getIfLocalResourceNeedsDownload({ kind: 'bible', versionId })
}

export interface Version {
  id: string
  name: string
  name_en?: string
  c?: string
  sourceUrl?: string
  type?: 'en' | 'fr' | 'other'
  language: BibleVersionLanguage
  readingProfile: TranslationReadingProfile | null
  hasRedWords?: boolean
  hasPericope?: boolean
  canonId?: BibleCanonId
  /** Set when the version holds one Testament only (its coverage says so, see the test). */
  testament?: BibleTestament
  versificationId?: BibleVersificationId
  strongDatasetId?: StrongBibleDatasetId
  hidden?: boolean
  /** Other words the version list finds it by, such as the name of a version it replaces. */
  searchKeywords?: string[]
}

export const versions: Record<string, Version> = {
  LSG: {
    id: 'LSG',
    name: 'Bible Segond 1910',
    c: '1910 - Libre de droit',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
    strongDatasetId: 'LSG',
  },
  NBS: {
    id: 'NBS',
    name: 'Nouvelle Bible Segond',
    c: '© 2002 Société Biblique Française',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  NEG79: {
    id: 'NEG79',
    name: 'Nouvelle Edition de Genève 1979',
    c: '© 1979 Société Biblique de Genève',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  NVS78P: {
    id: 'NVS78P',
    name: 'Nouvelle Segond révisée',
    c: '© Alliance Biblique Française',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  S21: {
    id: 'S21',
    name: 'Bible Segond 21',
    c: '© 2007 Société Biblique de Genève',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  BHG: {
    id: 'BHG',
    name: 'Bible hébraïque et grecque',
    name_en: 'Hebrew & Greek Bible',
    c: 'STEPBible.org / Tyndale House Cambridge — CC BY 4.0',
    sourceUrl: 'https://github.com/STEPBible/STEPBible-Data',
    type: 'other',
    language: 'he-grc',
    readingProfile: null,
    // It replaces the French and English interlinear Bibles (INT, INT_EN)
    searchKeywords: [
      'interlinéaire',
      'interlinear',
      'INT',
      'hébreu',
      'hebrew',
      'grec',
      'greek',
      'original',
    ],
  },
  KJF: {
    id: 'KJF',
    name: 'King James Française',
    c: '© 1611 Traduction française, Bible des réformateurs 2006',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  DBY: {
    id: 'DBY',
    name: 'Bible Darby',
    c: '1890 Libre de droit',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    strongDatasetId: 'DBY',
  },
  DBR: {
    id: 'DBR',
    name: 'Bible Darby révisée',
    c: '© Bibles et Publications Chrétiennes - CC BY-NC-ND',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    strongDatasetId: 'DBYR',
  },
  OST: {
    id: 'OST',
    name: 'Ostervald',
    c: '1881 Libre de droit',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  // JER: {
  //   id: 'JER',
  //   name: 'Bible Jérusalem',
  //   c: '© 1966',
  // },
  CHU: {
    id: 'CHU',
    name: 'Bible Chouraqui 1985',
    c: '© 1977 Editions Desclée de Brouwer',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  BDS: {
    id: 'BDS',
    name: 'Bible du Semeur',
    c: '© 2000 Société Biblique Internationale',
    type: 'fr',
    language: 'fr',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
    hasPericope: true,
  },
  FMAR: {
    id: 'FMAR',
    name: 'Martin 1744',
    c: '1744 Libre de droit',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  LAU: {
    id: 'LAU',
    name: 'Bible de Lausanne 1872',
    name_en: 'Lausanne Bible 1872',
    c: '1872 - Domaine public',
    sourceUrl: 'https://sites.google.com/view/bibledelausanne',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    versificationId: 'bible-strong-french-4-chapter-joel',
  },
  BFC: {
    id: 'BFC',
    name: 'Bible en Français courant',
    c: '© Alliance Biblique Française',
    type: 'fr',
    language: 'fr',
    readingProfile: 'thought-for-thought',
    canonId: 'catholic-73',
    versificationId: 'bible-strong-default',
    hasRedWords: true,
    hasPericope: true,
  },
  FRC97: {
    id: 'FRC97',
    name: 'Français courant',
    c: '© Alliance Biblique Française',
    type: 'fr',
    language: 'fr',
    readingProfile: 'thought-for-thought',
    canonId: 'catholic-73',
    versificationId: 'bible-strong-default',
    hasRedWords: true,
    hasPericope: true,
  },
  NFC: {
    id: 'NFC',
    name: 'Nouvelle Français courant',
    c: "Alliance biblique française Bibli'0, ©2019",
    type: 'fr',
    language: 'fr',
    readingProfile: 'thought-for-thought',
    canonId: 'catholic-73',
    versificationId: 'bible-strong-default',
    hasRedWords: true,
    hasPericope: true,
  },
  KJV: {
    id: 'KJV',
    name: 'King James Version',
    c: 'Public Domain except in the United Kingdom (Crown rights)',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=KJV',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
    strongDatasetId: 'KJV',
  },
  BSB: {
    id: 'BSB',
    name: 'Berean Standard Bible',
    c: '© Berean Bible — CC0 / Public Domain',
    sourceUrl: 'https://berean.bible/licensing.htm',
    type: 'en',
    language: 'en',
    readingProfile: 'balanced',
    hasPericope: true,
    strongDatasetId: 'BSB',
  },
  ASV: {
    id: 'ASV',
    name: 'American Standard Version',
    c: '1901 — Public Domain',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=ASV',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasPericope: true,
    strongDatasetId: 'ASV',
  },
  DARBY: {
    id: 'DARBY',
    name: 'Darby Bible',
    c: '1889 — Public Domain',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=Darby',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasPericope: true,
    strongDatasetId: 'DARBY_EN',
  },
  RLT: {
    id: 'RLT',
    name: 'Revised Literal Translation',
    c: '© 2018 Michael W. Jones, Sr. — GPL',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=RLT',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
    strongDatasetId: 'RLT',
  },
  RWEBSTER: {
    id: 'RWEBSTER',
    name: "Revised Webster's Bible",
    c: '1833 — Public Domain',
    sourceUrl: 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=RWebster',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasPericope: true,
    strongDatasetId: 'RWEBSTER',
  },
  RV1895: {
    id: 'RV1895',
    name: 'Revised Version 1895',
    c: '1895 — Public Domain',
    sourceUrl: 'https://www.stepbible.org/',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasPericope: true,
    strongDatasetId: 'RV1895',
  },
  WEB: {
    id: 'WEB',
    name: 'World English Bible',
    c: 'Public Domain',
    sourceUrl: 'https://ebible.org/web/',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  NKJV: {
    id: 'NKJV',
    name: 'New King James Version',
    c: '© 1982 Thomas Nelson, Inc',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  ESV: {
    id: 'ESV',
    name: 'English Standard Version',
    c: '© 2001 Crossway Bibles',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  NIV: {
    id: 'NIV',
    name: 'New International Version',
    c: '© NIV® 1973, 1978, 1984, 2011 Biblica',
    type: 'en',
    language: 'en',
    readingProfile: 'balanced',
    hasRedWords: true,
    hasPericope: true,
  },
  BCC1923: {
    id: 'BCC1923',
    name: 'Bible catholique Crampon 1923',
    c: '© mission-web.com',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    canonId: 'catholic-73',
    versificationId: 'bible-strong-catholic-extended-esther-daniel',
    hasRedWords: true,
    hasPericope: true,
  },
  NCL: {
    id: 'NCL',
    name: 'Sainte Bible néo-Crampon Libre',
    c: 'Sainte Bible néo-Crampon Libre © 2022 Fraternité de Tibériade, CC BY-SA 4.0. Texte mis en forme par Bible Strong (introductions, renvois et numéros Strong retirés).',
    sourceUrl: 'https://ebible.org/details.php?id=francl',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    canonId: 'catholic-73',
    hasRedWords: true,
    hasPericope: true,
  },
  PDV2017: {
    id: 'PDV2017',
    name: 'Parole de Vie 2017',
    c: "© 2000 Société biblique française - Bibli'O",
    type: 'fr',
    language: 'fr',
    readingProfile: 'thought-for-thought',
    canonId: 'catholic-73',
    versificationId: 'bible-strong-default',
    hasRedWords: true,
    hasPericope: true,
  },
  POV: {
    id: 'POV',
    testament: 'new',
    name: 'Parole vivante (NT)',
    c: '© 2013',
    type: 'fr',
    language: 'fr',
    readingProfile: 'paraphrase',
    hasRedWords: true,
  },
  LXX_FR: {
    id: 'LXX_FR',
    testament: 'old',
    name: 'Septante française (AT)',
    name_en: 'French Septuagint (OT)',
    c: 'Texte grec-français édité par ThéoTeX Éditions - theotex.org',
    sourceUrl: 'https://theotex.org/',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
  },
  EASY: {
    id: 'EASY',
    name: 'EasyEnglish Bible 2018',
    c: 'Copyright © MissionAssist 2018',
    type: 'en',
    language: 'en',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
    hasPericope: true,
  },
  TLV: {
    id: 'TLV',
    name: 'Tree of Life Version',
    c: '© 2015 The Messianic Jewish Family Bible Society',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  NASB2020: {
    id: 'NASB2020',
    name: 'New American Standard Bible 2020',
    c: '© 1960–2020 The Lockman Foundation. All rights reserved.',
    sourceUrl: 'https://www.lockman.org/new-american-standard-bible-nasb/',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
    strongDatasetId: 'NASB2020',
  },
  NASB1995: {
    id: 'NASB1995',
    name: 'New American Standard Bible 1995',
    c: '© 1960–1995 The Lockman Foundation. All rights reserved.',
    sourceUrl: 'https://www.lockman.org/new-american-standard-bible-nasb/',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    canonId: 'protestant-66',
    versificationId: 'bible-strong-default',
    hasRedWords: true,
    hasPericope: true,
    strongDatasetId: 'NASB1995',
  },
  NET: {
    id: 'NET',
    name: 'New English Translation',
    c: '© 1996-2016 Biblical Studies Press, L.L.C.',
    type: 'en',
    language: 'en',
    readingProfile: 'balanced',
    hasRedWords: true,
    hasPericope: true,
  },
  GW: {
    id: 'GW',
    name: 'God\u2019s Word Translation',
    c: '\u00a9 1995 God\u2019s Word to the Nations Bible Society',
    type: 'en',
    language: 'en',
    readingProfile: 'balanced',
    hasRedWords: true,
    hasPericope: true,
  },
  CSB: {
    id: 'CSB',
    name: 'Christian Standard Bible',
    c: '© 2017 Holman Bible Publishers',
    type: 'en',
    language: 'en',
    readingProfile: 'balanced',
    hasRedWords: true,
    hasPericope: true,
  },
  NLT: {
    id: 'NLT',
    name: 'New Living Translation',
    c: '© 1996, 2004, 2015 Tyndale House Foundation',
    type: 'en',
    language: 'en',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
    hasPericope: true,
  },
  GNT: {
    id: 'GNT',
    name: 'Good News Translation',
    c: 'Good News Translation® (Today’s English Version, Second Edition) © 1992 American Bible Society. All rights reserved.',
    sourceUrl: 'https://www.americanbible.org/',
    type: 'en',
    language: 'en',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
    hasPericope: true,
  },
  CEV: {
    id: 'CEV',
    name: 'Contemporary English Version',
    c: 'Contemporary English Version, Second Edition (CEV®) © 2006 American Bible Society. All rights reserved.',
    sourceUrl: 'https://www.americanbible.org/',
    type: 'en',
    language: 'en',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
    hasPericope: true,
  },
  DRA: {
    id: 'DRA',
    name: 'Douay-Rheims 1899',
    c: 'Douay-Rheims Bible, American Edition of 1899. Public domain. Text from eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=engDRA',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    canonId: 'catholic-73',
    hasRedWords: true,
  },
  RV1909: {
    id: 'RV1909',
    name: 'Reina-Valera 1909',
    c: 'Santa Biblia, versión Reina-Valera 1909. Dominio público. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=spaRV1909',
    type: 'other',
    language: 'es',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  LUTH1912: {
    id: 'LUTH1912',
    name: 'Lutherbibel 1912',
    c: 'Die Bibel nach der Übersetzung Martin Luthers, Ausgabe 1912. Gemeinfrei. Text von eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=deu1912',
    type: 'other',
    language: 'de',
    readingProfile: 'balanced',
    hasRedWords: true,
  },
  RIV1927: {
    id: 'RIV1927',
    name: 'Riveduta 1927',
    c: 'La Sacra Bibbia, versione Riveduta di Giovanni Luzzi, 1927. Pubblico dominio. Testo da eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=ita1927',
    type: 'other',
    language: 'it',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  SV1917: {
    id: 'SV1917',
    name: 'Statenvertaling 1917',
    c: 'Statenvertaling, editie 1917. Publiek domein. Tekst van eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=nld',
    type: 'other',
    language: 'nl',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  BLIVRE: {
    id: 'BLIVRE',
    name: 'Bíblia Livre',
    c: 'Bíblia Livre © 2018 Diego Santos, Mario Sérgio e Marco Teles, CC BY 3.0 BR. Texto de eBible.org; palavras de Jesus em vermelho acrescentadas por Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=porbr2018',
    type: 'other',
    language: 'pt',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  ELB1905: {
    id: 'ELB1905',
    name: 'Elberfelder 1905 (unrevidiert)',
    c: 'Darby Unrevidierte Elberfelder, 1905. Gemeinfrei. Text von eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=deuelo',
    type: 'other',
    language: 'de',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  SCH1951: {
    id: 'SCH1951',
    name: 'Schlachter 1951',
    c: 'Die Schlachter-Bibel 1951 © 1951 Genfer Bibelgesellschaft, CC BY 4.0. Text von eBible.org; Worte Jesu in Rot von Bible Strong ergänzt.',
    sourceUrl: 'https://ebible.org/details.php?id=deu1951',
    type: 'other',
    language: 'de',
    readingProfile: 'balanced',
    hasRedWords: true,
  },
  TKW1906: {
    id: 'TKW1906',
    name: 'Textbibel (Kautzsch-Weizsäcker)',
    c: 'Textbibel des Alten und Neuen Testaments von Emil Kautzsch und Carl Weizsäcker. Gemeinfrei. Text von eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=deutkw',
    type: 'other',
    language: 'de',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  ELBBK: {
    id: 'ELBBK',
    name: 'Elberfelder (bibelkommentare.de)',
    c: 'Elberfelder Übersetzung (Version von bibelkommentare.de) © 2019 Verbreitung des christlichen Glaubens e.V., CC BY-NC-ND 4.0. Text von eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=deuelbbk',
    type: 'other',
    language: 'de',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  BES: {
    id: 'BES',
    name: 'Biblia en Español Sencillo',
    c: 'La Biblia en Español Sencillo. Dominio público. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=spabes',
    type: 'other',
    language: 'es',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
  },
  SBLM: {
    id: 'SBLM',
    name: 'Santa Biblia libre para el mundo',
    c: 'Santa Biblia libre para el mundo. Dominio público; borrador en revisión. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=spablm',
    type: 'other',
    language: 'es',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  SBLL: {
    id: 'SBLL',
    name: 'Santa Biblia libre Latinoamericano',
    c: 'Santa Biblia libre Latinoamericano. Dominio público; borrador en revisión. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=spabll',
    type: 'other',
    language: 'es',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  RVG: {
    id: 'RVG',
    name: 'Reina Valera Gómez',
    c: 'Santa Biblia Reina Valera Gómez © 2004, 2010, 2023 Humberto Gómez Caballero. Se permite copiarla sin cambios y sin fines de lucro. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=sparvg',
    type: 'other',
    language: 'es',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  V1602P: {
    id: 'V1602P',
    name: 'Valera 1602 Purificada',
    c: 'Santa Biblia Valera 1602 Purificada © 2007, 2019, 2024 Iglesia Bautista Bíblica de la Gracia. Se permite copiarla sin cambios y sin fines de lucro. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=spav1602p',
    type: 'other',
    language: 'es',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  VBL: {
    id: 'VBL',
    name: 'Versión Biblia Libre',
    c: 'Versión Biblia Libre © 2025 Jonathan Gallagher, CC BY-SA 4.0. Texto de eBible.org; palabras de Jesús en rojo añadidas por Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=spavbl',
    type: 'other',
    language: 'es',
    readingProfile: 'balanced',
    hasRedWords: true,
  },
  NBVES: {
    id: 'NBVES',
    name: 'Nueva Biblia Viva',
    c: 'Biblica® Open Nueva Biblia Viva © 2008 Biblica, Inc., CC BY-SA 4.0. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=spaonbv',
    type: 'other',
    language: 'es',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
  },
  PDPT: {
    id: 'PDPT',
    name: 'Palabra de Dios para ti',
    c: 'Palabra de Dios para ti © 2020 Asociación Bíblica Latinoamericana, CC BY 4.0. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=spapddpt',
    type: 'other',
    language: 'es',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
  },
  DIO1885: {
    id: 'DIO1885',
    name: 'Diodati 1885',
    c: 'La Sacra Bibbia, versione di Giovanni Diodati, edizione 1885. Pubblico dominio. Testo da eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=ita1885',
    type: 'other',
    language: 'it',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  IFB: {
    id: 'IFB',
    name: 'Bibbia della libertà italiana',
    c: 'Bibbia della libertà italiana. Pubblico dominio (CC0); bozza in revisione. Testo da eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=itafb',
    type: 'other',
    language: 'it',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  OPW: {
    id: 'OPW',
    name: 'OpenWoord',
    c: 'OpenWoord, een parafrase van de Statenvertaling. Publiek domein. Tekst van eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=nldovp',
    type: 'other',
    language: 'nl',
    readingProfile: 'paraphrase',
    hasRedWords: true,
  },
  OPV: {
    id: 'OPV',
    name: 'OpenVertaling',
    c: 'OpenVertaling, CC0 1.0. Tekst van eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=nldov',
    type: 'other',
    language: 'nl',
    readingProfile: 'balanced',
    hasRedWords: true,
  },
  NBG51: {
    id: 'NBG51',
    name: 'NBG-vertaling 1951',
    c: 'NBG-vertaling 1951 © 2024 Jantinus Daling, GNU FDL. Tekst van eBible.org; woorden van Jezus in rood toegevoegd door Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=nldnbg',
    type: 'other',
    language: 'nl',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  BPM: {
    id: 'BPM',
    name: 'Bíblia Portuguesa Mundial',
    c: 'Bíblia Portuguesa Mundial. Domínio público; rascunho em revisão. Texto de eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=porbrbsl',
    type: 'other',
    language: 'pt',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  NBVPT: {
    id: 'NBVPT',
    name: 'Nova Bíblia Viva',
    c: 'Biblica® Open Nova Bíblia Viva © 2007, 2010 Biblica, Inc., CC BY-SA 4.0. Texto de eBible.org; palavras de Jesus em vermelho acrescentadas por Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=poronbv',
    type: 'other',
    language: 'pt',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
  },
  SBLF: {
    id: 'SBLF',
    name: 'Sainte Bible libre pour le monde',
    c: 'Sainte Bible libre pour le monde. Domaine public ; brouillon en cours de révision. Texte d’eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=frasbl',
    type: 'fr',
    language: 'fr',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  YLT: {
    id: 'YLT',
    name: "Young's Literal Translation",
    c: "Young's Literal Translation. Public domain. Text from eBible.org.",
    sourceUrl: 'https://ebible.org/details.php?id=engylt',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  BBE: {
    id: 'BBE',
    name: 'Bible in Basic English',
    c: 'The Bible in Basic English. Public domain. Text from eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=engBBE',
    type: 'en',
    language: 'en',
    readingProfile: 'thought-for-thought',
    hasRedWords: true,
  },
  GNV: {
    id: 'GNV',
    name: 'Geneva Bible 1599',
    c: 'Geneva Bible, 1599 edition. Public domain. Text from eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=enggnv',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  MSB: {
    id: 'MSB',
    name: 'Majority Standard Bible',
    c: 'Majority Standard Bible. Public domain. Text from eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=engmsb',
    type: 'en',
    language: 'en',
    readingProfile: 'balanced',
    hasRedWords: true,
  },
  WEBU: {
    id: 'WEBU',
    name: 'World English Bible Updated',
    c: 'World English Bible Updated. Public domain. Text from eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=engwebu',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  WMB: {
    id: 'WMB',
    name: 'World Messianic Bible',
    c: 'World Messianic Bible. Public domain. Text from eBible.org.',
    sourceUrl: 'https://ebible.org/details.php?id=engwmb',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  LSV: {
    id: 'LSV',
    name: 'Literal Standard Version',
    c: 'Literal Standard Version © 2020 Covenant Press, CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=englsv',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  ULB: {
    id: 'ULB',
    name: 'Unlocked Literal Bible',
    c: 'Unlocked Literal Bible © 2017 Door43 World Missions Community, CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=engULB',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  FBV: {
    id: 'FBV',
    name: 'Free Bible Version',
    c: 'Free Bible Version © 2018 Jonathan Gallagher, CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=engfbv',
    type: 'en',
    language: 'en',
    readingProfile: 'balanced',
    hasRedWords: true,
  },
  T4T: {
    id: 'T4T',
    name: 'Translation for Translators',
    c: 'Translation for Translators © Ellis W. Deibler Jr., CC BY-SA 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=eng-t4t',
    type: 'en',
    language: 'en',
    readingProfile: 'paraphrase',
    hasRedWords: true,
  },
  OJB: {
    id: 'OJB',
    name: 'Orthodox Jewish Bible',
    c: 'The Orthodox Jewish Bible © 2002-2011, 2021, 2024 Artists for Israel International, CC BY 4.0. Text from eBible.org; words of Jesus in red added by Bible Strong.',
    sourceUrl: 'https://ebible.org/details.php?id=engojb',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
  },
  AMP: {
    id: 'AMP',
    name: 'Amplified Bible',
    c: '© 2015 by The Lockman Foundation, La Habra, CA 90631',
    type: 'en',
    language: 'en',
    readingProfile: 'word-for-word',
    hasRedWords: true,
    hasPericope: true,
  },
  BHS: {
    id: 'BHS',
    testament: 'old',
    name: 'Codex de Leningrad (AT)',
    name_en: 'Leningrad Codex (OT)',
    c: 'Westminster Leningrad Codex — domaine public',
    type: 'other',
    language: 'he',
    readingProfile: null,
    // The text is the Westminster Leningrad Codex; the id keeps its former BHS label findable
    searchKeywords: [
      'BHS',
      'Biblia Hebraica',
      'WLC',
      'Westminster',
      'Leningrad',
      'hébreu',
      'hebrew',
      'massorétique',
      'masoretic',
    ],
  },
  LXX: {
    id: 'LXX',
    testament: 'old',
    name: 'Septante (AT)',
    name_en: 'Septuagint (OT)',
    type: 'other',
    language: 'grc',
    readingProfile: null,
    c: 'Texte grec-français édité par ThéoTeX Éditions - theotex.org',
    sourceUrl: 'https://theotex.org/septuaginta/genese/genese_1.html',
    canonId: 'theotex-septuagint',
    versificationId: 'theotex-septuagint',
  },
  VUL: {
    id: 'VUL',
    name: 'Vulgate clémentine (latin)',
    name_en: 'Clementine Vulgate (Latin)',
    c: 'Domaine public - Clementine Text Project',
    sourceUrl:
      'https://bitbucket.org/clementinetextproject/text/src/edc85da058be630183d26e4deb6714ade80e600c/',
    type: 'other',
    language: 'la',
    readingProfile: null,
    canonId: 'clementine-vulgate',
    versificationId: 'clementine-vulgate',
  },
  SBLGNT: {
    id: 'SBLGNT',
    testament: 'new',
    name: 'SBL NT. Grec (NT)',
    name_en: 'SBL NT. Greek (NT)',
    c: '© 2010 Society of Bible Litterature',
    type: 'other',
    language: 'grc',
    readingProfile: null,
  },
  TR1624: {
    id: 'TR1624',
    testament: 'new',
    name: 'Elzevir Textus Receptus 1624 (NT)',
    type: 'other',
    language: 'grc',
    readingProfile: null,
  },
  TR1894: {
    id: 'TR1894',
    testament: 'new',
    name: 'Scrivener’s Textus Receptus 1894 (NT)',
    type: 'other',
    language: 'grc',
    readingProfile: null,
  },
  DEL: {
    id: 'DEL',
    name: "Tanach and Delitzsch's Hebrew New Testament",
    c: '© Bible Society in Israel, 2018.',
    type: 'other',
    language: 'he',
    readingProfile: null,
  },
}

export const getBibleVersionCanonId = (versionId: string): BibleCanonId =>
  versions[versionId]?.canonId ?? 'protestant-66'

/** The books a version holds: those of its canon, within its Testament when it has only one. */
export const getBibleVersionBookIds = (versionId: string): readonly number[] => {
  const books = getBookIdsForCanon(getBibleVersionCanonId(versionId))
  const testament = versions[versionId]?.testament
  return testament ? books.filter(book => isBookInTestament(book, testament)) : books
}

/**
 * The verse numbering of a Bible: the one the shared module declares for it (ADR-0120), else the
 * name this catalog gave it before every Bible had a table.
 */
export const getBibleVersionVersificationId = (
  versionId: string
): VersificationId | BibleVersificationId =>
  bibleVersification(versionId) ?? versions[versionId]?.versificationId ?? 'bible-strong-default'

export const getVersions = () => {
  return versions
}

interface VersionsBySection {
  title: string
  data: Version[]
}
export const versionsBySections: VersionsBySection[] = Object.values(versions).reduce(
  (sectionArray, version) => {
    if (version.hidden) return sectionArray
    switch (version.id) {
      case 'LSG':
      case 'NBS':
      case 'NEG79':
      case 'NVS78P':
      case 'S21': {
        sectionArray[0].data.push(version)
        return sectionArray
      }
      case 'KJV':
      case 'NKJV':
      case 'NIV':
      case 'ESV':
      case 'AMP':
      case 'NASB1995':
      case 'NASB2020':
      case 'EASY':
      case 'TLV':
      case 'NET':
      case 'GW':
      case 'CSB':
      case 'NLT': {
        sectionArray[2].data.push(version)
        return sectionArray
      }
      case 'BHS':
      case 'SBLGNT':
      case 'TR1624':
      case 'TR1894':
      case 'DEL':
      case 'LXX':
      case 'VUL': {
        sectionArray[3].data.push(version)
        return sectionArray
      }
      default: {
        sectionArray[1].data.push(version)
        return sectionArray
      }
    }
  },
  [
    { title: 'Versions Louis Segond', data: [] },
    { title: 'Autres versions', data: [] },
    { title: 'Versions anglaises', data: [] },
    { title: 'Versions étrangères', data: [] },
  ] as VersionsBySection[]
)

export const versionsBySections_en: VersionsBySection[] = Object.values(versions).reduce(
  (sectionArray, version) => {
    if (version.hidden) return sectionArray
    const versionEn = { ...version, name: version.name_en || version.name }
    switch (version.id) {
      case 'KJV':
      case 'NKJV':
      case 'NIV':
      case 'AMP':
      case 'NASB1995':
      case 'NASB2020':
      case 'EASY':
      case 'TLV':
      case 'NET':
      case 'GW':
      case 'CSB':
      case 'NLT':
      case 'ESV': {
        sectionArray[0].data.push(versionEn)
        return sectionArray
      }
      case 'LSG':
      case 'NBS':
      case 'NEG79':
      case 'NVS78P':
      case 'S21':
      case 'KJF':
      case 'DBY':
      case 'DBR':
      case 'OST':
      case 'CHU':
      case 'BDS':
      case 'FMAR':
      case 'LAU':
      case 'BFC':
      case 'FRC97':
      case 'NFC':
      case 'BCC1923':
      case 'PDV2017':
      case 'LXX_FR':
      case 'POV': {
        sectionArray[1].data.push(versionEn)
        return sectionArray
      }
      case 'BHS':
      case 'SBLGNT':
      case 'TR1624':
      case 'TR1894':
      case 'DEL':
      case 'LXX':
      case 'VUL': {
        sectionArray[2].data.push(versionEn)
        return sectionArray
      }
      default: {
        return sectionArray
      }
    }
  },
  [
    { title: 'English versions', data: [] },
    { title: 'French versions', data: [] },
    { title: 'Other versions', data: [] },
  ] as VersionsBySection[]
)

export const getVersionsBySections = () => {
  if (getLanguage() === 'fr') {
    return versionsBySections
  }

  return versionsBySections_en
}
