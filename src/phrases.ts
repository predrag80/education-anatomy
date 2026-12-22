// Used by both the app and the recording script, so that text and recording always match. That is why it has no other imports.

export const PRAISE = 'Tako je!'
export const WELL_DONE = 'Odlično ti ide.'
export const TRY_AGAIN = 'Nije to. Razmisli još jednom.'
export const SHORT_QUESTIONS = {
  latin: 'Kako se ovaj deo zove na latinskom?',
  count: 'Koliko ih ima u telu odraslog čoveka?',
  category: 'Gde pripada ovaj deo?',
}
/** Wrong answers for the question about the count. */
export const COUNT_OPTIONS = ['1', '2', '4', '6', '12', '24', '32']

/** Recording name, computed from the text (cyrb53). When the text changes so does the name, so an old recording cannot be played. */
export function recordingId(text: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
