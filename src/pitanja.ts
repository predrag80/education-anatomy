import { BROJEVI, KRATKA_PITANJA } from './izgovor'
import { sadrzaj, sistemDela, type Deo, type Nivo } from './sadrzaj'
import { pitanja } from './sadrzaj/pitanja'

export interface Pitanje { tekst: string; odgovori: string[]; tacan: string; latinski: boolean; objasnjenje?: string }

function nasumicno<T>(niz: T[], n: number) {
  const a = [...niz]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}

/** Pitanje za razmišljanje, napisano posebno za ovaj deo i nivo. */
export function pitanjeZaRazmisljanje(deo: Deo, nivo: Nivo): Pitanje {
  const [tekst, tacan, n1, n2, objasnjenje] = pitanja[deo.id][nivo]
  return { tekst, tacan, objasnjenje, latinski: false, odgovori: nasumicno([tacan, n1, n2], 3) }
}

/** Pravi kratko pitanje iz postojećeg sadržaja, tako da je tačan samo jedan odgovor. */
export function napraviPitanje(deo: Deo, nivo: Nivo): Pitanje {
  const sistem = sadrzaj[sistemDela(deo.id)]
  const slozi = (tekst: string, tacan: string, drugi: string[], latinski = false): Pitanje =>
    ({ tekst, tacan, latinski, odgovori: nasumicno([tacan, ...nasumicno(drugi, 2)], 3) })

  if (nivo === 'srednja')
    return slozi(KRATKA_PITANJA.latinski, deo.latinski,
      sistem.filter((d) => d.latinski !== deo.latinski && d.grupa === deo.grupa).map((d) => d.latinski)
        .concat(sistem.filter((d) => d.grupa !== deo.grupa).map((d) => d.latinski)).slice(0, 6), true)

  if (/^\d+$/.test(deo.broj) && deo.broj !== '1')
    return slozi(KRATKA_PITANJA.broj, deo.broj,
      BROJEVI.filter((b) => b !== deo.broj))

  return slozi(KRATKA_PITANJA.grupa, deo.grupa, [...new Set(sistem.map((d) => d.grupa))].filter((g) => g !== deo.grupa))
}
