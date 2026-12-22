import { useStanje } from './stanje'

const digrafi: Record<string, string> = { dž: 'џ', lj: 'љ', nj: 'њ' }
const slova: Record<string, string> = {
  a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', đ: 'ђ', e: 'е', ž: 'ж', z: 'з', i: 'и', j: 'ј', k: 'к', l: 'л',
  m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', t: 'т', ć: 'ћ', u: 'у', f: 'ф', h: 'х', c: 'ц', č: 'ч', š: 'ш',
}
// Reči i oznake koje ostaju u latinici, i reči u kojima nj, lj ili dž nisu jedan glas.
const ostaju = /\b(?:foramen magnum|femur|cor|Helicobacter pylori|pH|atlas|axis|BodyParts3D|3D|CC BY-SA|cm|ml|kg|m)\b/g
const izuzeci: [RegExp, string][] = [[/injekcij/gi, 'инјекциј'], [/nadživ/gi, 'наджив'], [/konjunkt/gi, 'конјункт'], [/slova S\b/g, 'слова S'], [/slova C\b/g, 'слова C'], [/vitamin K\b/g, 'витамин K']]

function preslovi(tekst: string) {
  for (const [sta, u] of izuzeci) tekst = tekst.replace(sta, u)
  return tekst
    .replace(/dž|lj|nj/gi, (p) => {
      const c = digrafi[p.toLowerCase()]
      return p[0] === p[0].toLowerCase() ? c : c.toUpperCase()
    })
    .replace(/[a-zčćžšđ]/gi, (p, mesto: number, ceo: string) => {
      // Samostalno veliko slovo posle već preslovljenog izuzetka ostaje kakvo jeste.
      if (/[SCK]/.test(p) && /(слова|витамин) $/.test(ceo.slice(0, mesto))) return p
      const c = slova[p.toLowerCase()]
      return !c ? p : p === p.toLowerCase() ? c : c.toUpperCase()
    })
}

export function uCirilicu(tekst: string) {
  let izlaz = '', od = 0
  for (const m of tekst.matchAll(ostaju)) {
    izlaz += preslovi(tekst.slice(od, m.index)) + m[0]
    od = m.index + m[0].length
  }
  return izlaz + preslovi(tekst.slice(od))
}

/** Vraća funkciju koja tekst napisan latinicom prikazuje u izabranom pismu. */
export function usePismo() {
  const pismo = useStanje((s) => s.pismo)
  return (tekst: string) => (pismo === 'cirilica' ? uCirilicu(tekst) : tekst)
}
