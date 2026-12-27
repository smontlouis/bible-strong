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
  WEB: 'bs-web',
  GNT: 'bs-gnt',
  CEV: 'bs-cev',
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
  NCL: 'bs-ncl',
  DRA: 'bs-dra',
  // Renumbered as the KJV by eBible.org, their own numbers left out of the text (issue #663).
  LUTH1912: 'bs-kjv',
  RIV1927: 'bs-kjv',
  SV1917: 'bs-kjv',
  BLIVRE: 'bs-kjv',
  RV1909: 'bs-rv1909',
  // Waves 2 and 3 of issue #663, from eBible.org.
  ELB1905: 'bs-kjv',
  SCH1951: 'bs-kjv',
  TKW1906: 'bs-tkw1906',
  ELBBK: 'bs-elbbk',
  BES: 'bs-kjv',
  SBLM: 'bs-web',
  SBLL: 'bs-web',
  RVG: 'bs-kjv',
  V1602P: 'bs-v1602p',
  VBL: 'bs-kjv',
  NBVES: 'bs-nbves',
  PDPT: 'bs-pdpt',
  DIO1885: 'bs-dio1885',
  IFB: 'bs-web',
  OPW: 'bs-opw',
  OPV: 'bs-opv',
  NBG51: 'bs-nbg51',
  BPM: 'bs-web',
  NBVPT: 'bs-nbvpt',
  SBLF: 'bs-web',
  YLT: 'bs-kjv',
  BBE: 'bs-kjv',
  GNV: 'bs-gnv',
  MSB: 'bs-kjv',
  WEBU: 'bs-web',
  WMB: 'bs-web',
  LSV: 'bs-eng',
  ULB: 'bs-ulb',
  FBV: 'bs-eng',
  T4T: 'bs-t4t',
  OJB: 'bs-ojb',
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
  // Measured on 2026-11-28 from their published keys and their content where the numberings
  // differ (Psalm titles, Malachi 4, Joel 3, 2 Corinthians 13, 3 John, Revelation 12/13).
  'commentary:mhm': 'bs-kjv', // Psalm 51:3 is "my sin is ever before me", Malachi 4:5 Elijah
  'commentary:pnt': 'bs-kjv', // 2 Corinthians 13:14 the blessing, 3 John 14 greets the friends
  'commentary:family-notes': 'bs-kjv',
  'commentary:fourfold-gospel': 'bs-kjv', // Acts 19:41 the assembly dismissed
  'commentary:catena-aurea': 'bs-kjv', // the Gospels, where bs-kjv is org
  'commentary:lightfoot': 'bs-kjv', // the Gospels, where bs-kjv is org
  'commentary:burkitt': 'bs-kjv', // 2 Corinthians 13:14 the blessing, John on the shore at 13:1
  'commentary:fre-chry': 'bs-kjv', // Genesis 32:1 the angels of Mahanaim; Psalms by chapter only
  'commentary:abbott': 'bs-kjv', // publishes none of the verses where the numberings differ
  'commentary:luther': 'bs-kjv', // publishes none of the verses where the numberings differ
  // Both languages: 3 John 15 the farewell, Revelation 12:18 the shore, as in eng.
  'commentary:aquifer-fr': 'bs-eng',
  // 2 Corinthians 13:13 is the grace, as in the Greek text; 3 John 14 and Revelation 13:1 follow
  // the KJV, a verse off in bs-nrsv, the least wrong of the tables.
  'commentary:rwp': 'bs-nrsv',
  // Not declared, read at the reader's verse: douay-rheims-notes (Vulgate Psalms, org New
  // Testament), fre-aug (references of the Vulgate and the Septuagint in the Pentateuch),
  // bible-annotee (close to bs-ost, but Micah, 1 Corinthians 3 and John 1 differ) and MHY (its
  // sections follow Segond in some twenty chapters and the KJV elsewhere).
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
  CHU: ['14-36'], // 2 Chronicles 36 is missing from the publication
  LXX_FR: ['27-13', '27-14'], // Susanna and Bel are not translated
}
