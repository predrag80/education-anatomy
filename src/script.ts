import { useAppState } from './state'

const digraphs: Record<string, string> = { dž: 'џ', lj: 'љ', nj: 'њ' }
const letters: Record<string, string> = {
  a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', đ: 'ђ', e: 'е', ž: 'ж', z: 'з', i: 'и', j: 'ј', k: 'к', l: 'л',
  m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', ć: 'ћ', u: 'у', f: 'ф', h: 'х', c: 'ц', č: 'ч', š: 'ш',
}
// Words and marks that stay in Latin script, and words in which nj, lj or dž are not a single sound.
const keepLatin = /\b(?:foramen magnum|femur|cor|Helicobacter pylori|pH|atlas|axis|BodyParts3D|3D|CC BY-SA|cm|ml|kg|m)\b/g
const exceptions: [RegExp, string][] = [[/injekcij/gi, 'инјекциј'], [/nadživ/gi, 'наджив'], [/konjunkt/gi, 'конјункт'], [/slova S\b/g, 'слова S'], [/slova C\b/g, 'слова C'], [/vitamin K\b/g, 'витамин K']]

function transliterate(text: string) {
  for (const [pattern, u] of exceptions) text = text.replace(pattern, u)
  return text
    .replace(/dž|lj|nj/gi, (p) => {
      const c = digraphs[p.toLowerCase()]
      return p[0] === p[0].toLowerCase() ? c : c.toUpperCase()
    })
    .replace(/[a-zčćžšđ]/gi, (p, place: number, whole: string) => {
      // A lone capital letter after an already transliterated exception stays as it is.
      if (/[SCK]/.test(p) && /(слова|витамин) $/.test(whole.slice(0, place))) return p
      const c = letters[p.toLowerCase()]
      return !c ? p : p === p.toLowerCase() ? c : c.toUpperCase()
    })
}

export function toCyrillic(text: string) {
  let output = '', from = 0
  for (const m of text.matchAll(keepLatin)) {
    output += transliterate(text.slice(from, m.index)) + m[0]
    from = m.index + m[0].length
  }
  return output + transliterate(text.slice(from))
}

/** Returns a function that shows text written in Latin script in the chosen script. */
export function useScript() {
  const script = useAppState((s) => s.script)
  return (text: string) => (script === 'cyrillic' ? toCyrillic(text) : text)
}
