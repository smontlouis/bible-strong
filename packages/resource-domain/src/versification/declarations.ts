/**
 * Which versification every Bible and every measured verse-keyed resource follows (ADR-0120),
 * apart from the tables so that a tool can read the declarations without loading them.
 */
import type { VersificationId } from './versificationIds.js'

/**
 * The versification each published Bible follows, measured on its coverage. A Bible missing
 * here follows no described numbering yet, and its references are not converted.
 */
export const BIBLE_VERSIFICATIONS: Readonly<Record<string, VersificationId>> = {
  LSG: 'org',
  NBS: 'org',
  NVS78P: 'org',
  DBY: 'org',
  DBR: 'org',
  S21: 'org',
  BDS: 'org',
  BHS: 'org',
  NLT: 'bs-eng',
  KJV: 'bs-kjv',
  KJF: 'bs-kjv',
  BSB: 'bs-kjv',
  ASV: 'bs-kjv',
  DARBY: 'bs-kjv',
  RLT: 'bs-kjv',
  RWEBSTER: 'bs-kjv',
  RV1895: 'bs-kjv',
  NKJV: 'bs-kjv',
  NASB2020: 'bs-kjv',
  NASB1995: 'bs-kjv',
  TR1624: 'bs-kjv',
  TR1894: 'bs-kjv',
  BHG: 'bs-nrsv',
  NEG79: 'bs-neg79',
  OST: 'bs-ost',
  FMAR: 'bs-fmar',
  LAU: 'bs-lau',
  ESV: 'bs-esv',
  NIV: 'bs-niv',
  AMP: 'bs-niv',
  GW: 'bs-gw',
  CSB: 'bs-csb',
  NET: 'bs-net',
  EASY: 'bs-easy',
  BFC: 'bs-bfc',
  FRC97: 'bs-bfc',
  NFC: 'bs-nfc',
  PDV2017: 'bs-pdv',
  TLV: 'bs-tlv',
  DEL: 'bs-del',
  CHU: 'bs-chu',
  SBLGNT: 'bs-sblgnt',
  POV: 'bs-pov',
  VUL: 'clementine-vulgate',
  LXX: 'theotex-septuagint',
  LXX_FR: 'theotex-septuagint',
  BCC1923: 'bible-strong-catholic-extended-esther-daniel',
}

/**
 * The versification of the verse keys of each verse-keyed resource, keyed `kind:id`; a
 * commentary by its publication id. A resource missing here has not been measured: it is read
 * at the reader's verse, as before conversion.
 */
export const RESOURCE_VERSIFICATIONS: Readonly<Record<string, VersificationId>> = {
  'cross-references:TRESOR': 'bs-kjv',
  'nave:fr': 'bs-kjv',
  'nave:en': 'bs-kjv',
  'commentary:acbc': 'bs-kjv',
  'commentary:barnes': 'bs-kjv',
  'commentary:mhcc': 'bs-kjv',
  'commentary:jfb': 'bs-kjv',
  'commentary:sdabc': 'bs-kjv',
  'commentary:egw-writings': 'bs-kjv',
  'commentary:kd': 'bs-kjv',
  'commentary:wesley': 'bs-kjv',
  'commentary:mhc': 'bs-kjv',
  'commentary:calvin': 'bs-kjv',
  'commentary:geneva-notes': 'bs-kjv',
  'commentary:darby-notes': 'bs-kjv',
  'commentary:scofield': 'bs-kjv',
  'commentary:king-comments': 'bs-kjv',
  'commentary:treasury-david': 'bs-kjv',
  'commentary:rashi-en': 'org',
  // The STEPBible people and places: 2 Corinthians 13 in 14 verses, Revelation 12 in 17, a
  // Psalm title in verse 1 (Bathsheba in Psalm 51:1).
  'entities:tipnr': 'bs-kjv',
  // The timeline events cite their passages as an English Bible numbers them: Daniel 5:31,
  // 1 Kings 5:1-18 for Hiram (LSG 5:15-32).
  'timeline:fr': 'bs-kjv',
  'timeline:en': 'bs-kjv',
  // Dictionary verse presences are found in a reference Bible of each language.
  'dictionary-presence:fr': 'org',
  'dictionary-presence:en': 'bs-kjv',
}

/**
 * The chapters, keyed `book-chapter`, where a published Bible is allowed to end on another verse
 * than its versification says (ADR-0010): its text, not its numbering, differs there.
 */
export const KNOWN_COVERAGE_DIFFERENCES: Readonly<Record<string, readonly string[]>> = {
  S21: ['4-25'], // Numbers 25 ends at 18, as in English Bibles
  BDS: ['13-25'], // 1 Chronicles 25 ends with a merged verse
  CHU: ['14-36', '29-4'], // 2 Chronicles 36 and Joel 4 are missing from the publication
  LXX_FR: ['27-13', '27-14'], // Susanna and Bel are not translated
}
