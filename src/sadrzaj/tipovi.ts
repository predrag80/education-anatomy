export type Sistem = 'skelet' | 'misici' | 'organi'
export type Pol = 'm' | 'z'
export type Nivo = 'osnovna' | 'srednja'

export interface Deo {
  /** Isto ime kao u 3D modelu, bez nastavka strane (__d, __l ili __s) i pola (__m ili __z). */
  id: string
  naziv: string
  latinski: string
  grupa: string
  /** Koliko ih ima u telu odraslog čoveka. */
  broj: string
  osnovna: string
  srednja: string
  /** Ključevi delova sa kojima je ovaj povezan. */
  veze: string[]
  /** Da li se pojavljuje u kvizu za osnovnu školu. */
  lak?: boolean
  /** Odakle se deo najbolje vidi. Podrazumevano spreda. */
  pogled?: 'nazad' | 'bok'
  /** Samo za polne organe: na kom modelu postoji. */
  pol?: Pol
  /** Boja u 3D prikazu. Kosti je nemaju. */
  boja?: string
}
