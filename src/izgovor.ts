// Koriste ga i aplikacija i skripta za snimanje, da bi se tekst i snimak uvek poklapali. Zato ovde nema drugih uvoza.

export const POHVALA = 'Tako je!'
export const ODLICNO = 'Odlično ti ide.'
export const NIJE_TO = 'Nije to. Razmisli još jednom.'
export const KRATKA_PITANJA = {
  latinski: 'Kako se ovaj deo zove na latinskom?',
  broj: 'Koliko ih ima u telu odraslog čoveka?',
  grupa: 'Gde pripada ovaj deo?',
}
/** Netačni odgovori za pitanje o broju. */
export const BROJEVI = ['1', '2', '4', '6', '12', '24', '32']

/** Ime snimka, izračunato iz teksta (cyrb53). Kada se tekst promeni, menja se i ime, pa stari snimak ne može da se pusti. */
export function oznakaSnimka(tekst: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < tekst.length; i++) {
    const c = tekst.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
