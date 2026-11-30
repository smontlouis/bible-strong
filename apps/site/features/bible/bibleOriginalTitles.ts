// The original title of each book whatever Bible is read, as the app shows it on a Book
// introduction (ADR-0121): Hebrew for the Old Testament, Greek for the New, the titles of the
// app's Hebrew and Greek Bibles (`apps/expo/src/helpers/originalBookTitles.ts`).

const HEBREW: readonly string[] = [
  'בראשית',
  'שמות',
  'ויקרא',
  'במדבר',
  'דברים',
  'יהושע',
  'שופטים',
  'רות',
  'שמואל א',
  'שמואל ב',
  'מלכים א',
  'מלכים ב',
  'דברי הימים א',
  'דברי הימים ב',
  'עזרא',
  'נחמיה',
  'אסתר',
  'איוב',
  'תהלים',
  'משלי',
  'קהלת',
  'שיר השירים',
  'ישעיהו',
  'ירמיהו',
  'איכה',
  'יחזקאל',
  'דניאל',
  'הושע',
  'יואל',
  'עמוס',
  'עבדיה',
  'יונה',
  'מיכה',
  'נחום',
  'חבקוק',
  'צפניה',
  'חגי',
  'זכריה',
  'מלאכי',
]

const GREEK: readonly string[] = [
  'Κατὰ Ματθαῖον',
  'Κατὰ Μᾶρκον',
  'Κατὰ Λουκᾶν',
  'Κατὰ Ἰωάννην',
  'Πράξεις Ἀποστόλων',
  'Πρὸς Ῥωμαίους',
  'Πρὸς Κορινθίους Αʹ',
  'Πρὸς Κορινθίους Βʹ',
  'Πρὸς Γαλάτας',
  'Πρὸς Ἐφεσίους',
  'Πρὸς Φιλιππησίους',
  'Πρὸς Κολοσσαεῖς',
  'Πρὸς Θεσσαλονικεῖς Αʹ',
  'Πρὸς Θεσσαλονικεῖς Βʹ',
  'Πρὸς Τιμόθεον Αʹ',
  'Πρὸς Τιμόθεον Βʹ',
  'Πρὸς Τίτον',
  'Πρὸς Φιλήμονα',
  'Πρὸς Ἑβραίους',
  'Ἰακώβου',
  'Πέτρου Αʹ',
  'Πέτρου Βʹ',
  'Ἰωάννου Αʹ',
  'Ἰωάννου Βʹ',
  'Ἰωάννου Γʹ',
  'Ἰούδα',
  'Ἀποκάλυψις Ἰωάννου',
]

export type OriginalBookTitle = { title: string; lang: 'he' | 'grc'; dir: 'rtl' | 'ltr' }

export const originalBookTitle = (book: number): OriginalBookTitle | undefined => {
  if (book >= 1 && book <= 39) {
    const title = HEBREW[book - 1]
    return title ? { title, lang: 'he', dir: 'rtl' } : undefined
  }
  const title = book >= 40 && book <= 66 ? GREEK[book - 40] : undefined
  return title ? { title, lang: 'grc', dir: 'ltr' } : undefined
}
