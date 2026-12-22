import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nadjiDeo, sistemDela, zaKviz, type Nivo, type Pol, type Sistem } from './sadrzaj'
import { pokretniDelovi } from './sadrzaj/rad'
import type { Rad } from './ritam'
import { korakDublje, korakNazad, naPocetak, pratiIstoriju, trenutnaDubina } from './istorija'

export type Ko = 'nastavnik' | 'nastavnica'

export interface Izbor {
  id: string
  strana?: string
  /** Tačka na modelu na koju je korisnik kliknuo. */
  tacka?: [number, number, number]
}

export interface Kviz {
  pitanja: string[]
  redni: number
  tacnih: number
  /** Deo na koji je učenik poslednji put pogrešno kliknuo. */
  pogresan: string | null
  gresio: boolean
  reseno: boolean
}

/** Šta je bilo na ekranu u nekom koraku, da „Nazad“ može to da vrati. */
export type Korak = Pick<Stanje, 'sistem' | 'pol' | 'izbor' | 'sklonjeni'>

const BROJ_PITANJA = 10

function promesaj<T>(niz: T[]) {
  const a = [...niz]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Ono što se pamti u pregledaču. Zapis može da bude star ili oštećen, pa se uzima samo ono što je ispravno. */
const DOZVOLJENO = {
  nivo: ['osnovna', 'srednja'], pismo: ['latinica', 'cirilica'], lik: ['nastavnik', 'nastavnica'],
  nastavnik: [true, false], glasno: [true, false],
} satisfies { [K in keyof Stanje]?: readonly Stanje[K][] }
function samoIspravno(zapis: unknown): Partial<Stanje> {
  if (typeof zapis !== 'object' || zapis === null) return {}
  return Object.fromEntries(Object.entries(DOZVOLJENO).flatMap(([k, moguce]) => {
    const v = Object.hasOwn(zapis, k) ? (zapis as Record<string, unknown>)[k] : undefined
    return (moguce as readonly unknown[]).includes(v) ? [[k, v]] : []
  }))
}

interface Stanje {
  naslovna: boolean
  udji: () => void
  naNaslovnu: () => void
  sistem: Sistem
  nivo: Nivo
  pismo: 'latinica' | 'cirilica'
  pol: Pol
  /** Delovi koje je korisnik sklonio da bi video šta je ispod. */
  sklonjeni: string[]
  /** Da li se nastavnik pojavljuje na klik i da li čita naglas. */
  nastavnik: boolean
  lik: Ko
  glasno: boolean
  /** Nastavnik je postavio pitanje, pa panel krije odgovor. */
  pita: boolean
  /** Da li srce i pluća rade i kojim tempom. */
  rad: Rad | null
  /** Korisnik je sam zaustavio telo, pa se više ne pokreće na klik. */
  zaustavljeno: boolean
  /** Prethodni koraci, od spiska do dela pre trenutnog. */
  koraci: Korak[]
  izbor: Izbor | null
  ispod: string | null
  kviz: Kviz | null
  /** Zahtev kameri: priđi delu, ili prikaži ceo model kada je id null. */
  kamera: { id: string | null; br: number }

  postaviSistem: (s: Sistem) => void
  postaviNivo: (n: Nivo) => void
  postaviPismo: (p: Stanje['pismo']) => void
  postaviPol: (p: Pol) => void
  postaviRad: (r: Rad | null) => void
  postaviNastavnika: (da: boolean) => void
  postaviLik: (ko: Ko) => void
  postaviGlasno: (da: boolean) => void
  postaviPita: (da: boolean) => void
  postaviIspod: (id: string | null) => void
  skloni: (id: string) => void
  vratiSve: () => void
  klikni: (i: Izbor) => void
  otvori: (id: string) => void
  zatvori: () => void
  nazad: () => void
  ceoModel: () => void
  pocniKviz: () => void
  prekiniKviz: () => void
  pokazi: () => void
  sledece: () => void
}

export const useStanje = create<Stanje>()(
  persist(
    (set, get) => {
      /** Klik na srce, pluća, dijafragmu ili aortu pokreće telo, a klik na bilo koji drugi deo ga smiruje. */
      const pokreni = (id: string) => {
        const { rad, zaustavljeno } = get()
        const mirno = matchMedia('(prefers-reduced-motion: reduce)').matches
        if (!pokretniDelovi.has(id)) return { rad: null }
        return rad === null && !zaustavljeno && !mirno ? { rad: 'mir' as const } : {}
      }
      /** Pamti trenutni prikaz i ide korak dublje. */
      const zapamti = () => {
        const { sistem, pol, izbor, sklonjeni, koraci } = get()
        const d = trenutnaDubina()
        korakDublje()
        return { koraci: [...koraci.slice(0, d), { sistem, pol, izbor, sklonjeni }] }
      }
      const kamera = (id: string | null) => ({ id, br: get().kamera.br + 1 })
      return {
        // Adresa sa #atlas otvara pravo model, pa nastavnik može da podeli i taj link.
        naslovna: location.hash !== '#atlas',
        udji: () => { location.hash = 'atlas' },
        naNaslovnu: () => { location.hash = '' },
        sistem: 'skelet',
        nivo: 'osnovna',
        pismo: 'latinica',
        pol: 'm',
        sklonjeni: [],
        nastavnik: true,
        lik: 'nastavnik',
        glasno: false,
        pita: false,
        rad: null,
        zaustavljeno: false,
        koraci: [],
        izbor: null,
        ispod: null,
        kviz: null,
        kamera: { id: null, br: 0 },

        postaviSistem: (sistem) => {
          if (sistem === get().sistem) return
          naPocetak()
          set({ koraci: [], sistem, rad: null, izbor: null, kviz: null, ispod: null, sklonjeni: [], kamera: kamera(null) })
        },
        postaviNivo: (nivo) => {
          set({ nivo })
          if (get().kviz) get().pocniKviz()
        },
        postaviPismo: (pismo) => set({ pismo }),
        postaviRad: (rad) => set({ rad, zaustavljeno: rad === null }),
        postaviNastavnika: (nastavnik) => set({ nastavnik }),
        postaviLik: (lik) => set({ lik }),
        postaviGlasno: (glasno) => set({ glasno }),
        postaviPita: (pita) => set({ pita }),
        postaviPol: (pol) => {
          if (pol === get().pol) return
          const { izbor, kviz } = get()
          const nestaje = izbor && nadjiDeo(izbor.id).pol
          if (nestaje) { naPocetak(); set({ koraci: [] }) }
          // Tačka klika pripada prethodnom modelu, pa se oznaka računa ponovo.
          set({ pol, ispod: null, izbor: !izbor || nestaje ? null : { id: izbor.id } })
          if (kviz) get().pocniKviz()
        },
        skloni: (id) => {
          const { kviz, sklonjeni } = get()
          if (kviz && !kviz.reseno && id === kviz.pitanja[kviz.redni]) return
          naPocetak()
          set({ koraci: [], sklonjeni: [...sklonjeni, id], izbor: null, ispod: null, ...(kviz && { kviz: { ...kviz, pogresan: null } }) })
        },
        vratiSve: () => set({ sklonjeni: [] }),
        postaviIspod: (ispod) => set({ ispod }),
        klikni: (izbor) => {
          const { kviz } = get()
          if (!kviz) return set({ ...(get().izbor ? {} : zapamti()), izbor, ...pokreni(izbor.id) })
          if (kviz.reseno || kviz.redni >= kviz.pitanja.length) return
          if (izbor.id === kviz.pitanja[kviz.redni])
            set({ izbor, kviz: { ...kviz, reseno: true, pogresan: null, tacnih: kviz.tacnih + (kviz.gresio ? 0 : 1) } })
          else set({ kviz: { ...kviz, pogresan: izbor.id, gresio: true } })
        },
        otvori: (id) => {
          if (get().izbor?.id === id) return
          const korak = zapamti()
          set((s) => ({
            ...korak, ...pokreni(id), izbor: { id }, ispod: null, kamera: kamera(id), pol: nadjiDeo(id).pol ?? s.pol,
            ...(sistemDela(id) === s.sistem
              ? { sklonjeni: s.sklonjeni.filter((x) => x !== id) }
              : { sistem: sistemDela(id), sklonjeni: [], ...(sistemDela(id) !== 'organi' && { rad: null }) }),
          }))
        },
        zatvori: () => { naPocetak(); set({ koraci: [], izbor: null }) },
        nazad: () => { if (trenutnaDubina()) korakNazad(); else set({ izbor: null }) },
        ceoModel: () => set({ kamera: kamera(null) }),
        pocniKviz: () => {
          naPocetak()
          const pitanja = promesaj(zaKviz(get().sistem, get().nivo, get().pol)).slice(0, BROJ_PITANJA).map((d) => d.id)
          set({
            koraci: [], izbor: null, ispod: null, rad: null, sklonjeni: [], kamera: kamera(null),
            kviz: { pitanja, redni: 0, tacnih: 0, pogresan: null, gresio: false, reseno: false },
          })
        },
        prekiniKviz: () => set({ kviz: null, izbor: null, sklonjeni: [], kamera: kamera(null) }),
        pokazi: () => {
          const { kviz } = get()
          if (!kviz) return
          const id = kviz.pitanja[kviz.redni]
          set({ izbor: { id }, kamera: kamera(id), kviz: { ...kviz, reseno: true, gresio: true, pogresan: null } })
        },
        sledece: () => {
          const { kviz } = get()
          if (!kviz) return
          set({
            izbor: null, sklonjeni: [], kamera: kamera(null),
            kviz: { ...kviz, redni: kviz.redni + 1, pogresan: null, gresio: false, reseno: false },
          })
        },
      }
    },
    { name: 'anatomija', merge: (zapis, pocetno) => ({ ...pocetno, ...samoIspravno(zapis) }), partialize: ({ nivo, pismo, nastavnik, lik, glasno }) => ({ nivo, pismo, nastavnik, lik, glasno }) },
  ),
)

// Dugme „nazad“ u pregledaču vraća sa modela na naslovnu, umesto da napusti aplikaciju.
addEventListener('hashchange', () => {
  const naslovna = location.hash !== '#atlas'
  useStanje.setState(naslovna ? { naslovna, koraci: [], izbor: null, kviz: null, rad: null, ispod: null } : { naslovna })
})

pratiIstoriju((dubina) => {
  const { koraci, izbor, sistem, pol, sklonjeni, kamera, kviz, zaustavljeno } = useStanje.getState()
  const korak = koraci[dubina]
  if (!korak || kviz) return false
  // Trenutni prikaz se čuva, da u pregledaču radi i dugme „napred“.
  const novi = [...koraci]
  if (novi.length === dubina + 1) novi.push({ izbor, sistem, pol, sklonjeni })
  const id = korak.izbor?.id ?? null
  const mirno = matchMedia('(prefers-reduced-motion: reduce)').matches
  useStanje.setState({
    ...korak, koraci: novi, ispod: null, kamera: { id, br: kamera.br + 1 },
    rad: id && pokretniDelovi.has(id) && !zaustavljeno && !mirno ? 'mir' : null,
  })
  return true
})
