import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, type Group, type Mesh } from 'three'
import { izImena } from '../sadrzaj'
import { useStanje } from '../stanje'
import { otkucaj, ritam } from '../ritam'

/** Okvir svakog dela u mirovanju. Iz njega se računaju tačke oko kojih se deo širi. */
export type Okviri = Map<string, Box3>
export function useOkviri(delovi: Mesh[]): Okviri {
  return useMemo(() => {
    const m: Okviri = new Map()
    for (const d of delovi) {
      const { id } = izImena(d.name)
      m.set(id, (m.get(id) ?? new Box3()).union(new Box3().setFromObject(d)))
    }
    return m
  }, [delovi])
}

/** Skalira grupu oko tačke (x, y, z), pa je pomera naviše za dy i napred za dz. Sve je u metrima. */
function postavi(g: Group, sx: number, sy: number, sz: number, x: number, y: number, z: number, dy = 0, dz = 0) {
  g.scale.set(sx, sy, sz)
  g.position.set(x * (1 - sx), y * (1 - sy) + dy, z * (1 - sz) + dz)
}

const SPUST = 0.015 // koliko se dijafragma spusti pri mirnom udahu

type Pomeri = (g: Group, o: Okviri, dah: number, kuc: number) => void
const spusti = (y: number, z = 0): Pomeri => (g, _o, d) => { g.position.set(0, -y * d, z * d) }

const pokreti: Record<string, Pomeri | undefined> = {
  srce: (g, o, d, k) => {
    const b = o.get('srce')!
    // Srce visi na velikim krvnim sudovima, pa vrh ostaje na mestu, a donji deo se skuplja ka njemu.
    postavi(g, 1 - 0.08 * k, 1 - 0.06 * k + 0.05 * d, 1 - 0.08 * k, (b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2)
  },
  pluca: (g, o, d) => {
    const b = o.get('pluca')!
    postavi(g, 1 + 0.025 * d, 1 + (SPUST * d) / (b.max.y - b.min.y), 1 + 0.04 * d, (b.min.x + b.max.x) / 2, b.max.y, b.min.z)
  },
  dijafragma: (g, o, d) => {
    const b = o.get('dijafragma')!
    postavi(g, 1 + 0.025 * d, 1 - (SPUST * d) / (b.max.y - b.min.y), 1 + 0.03 * d, (b.min.x + b.max.x) / 2, b.min.y, b.min.z)
  },
  jetra: spusti(0.012, 0.003), zucna: spusti(0.012, 0.003), zeludac: spusti(0.011, 0.003), slezina: spusti(0.011),
  pankreas: spusti(0.004), bubreg: spusti(0.004), 'tanko-crevo': spusti(0.002, 0.003), 'debelo-crevo': spusti(0.002, 0.003),
  // Grudni koš iza organa: širi se u stranu i napred i malo se podigne.
  rebra: grudniKos, hrskavice: grudniKos, grudna: grudniKos,
}
function grudniKos(g: Group, o: Okviri, d: number) {
  const b = o.get('rebra')!
  postavi(g, 1 + 0.025 * d, 1, 1 + 0.04 * d, (b.min.x + b.max.x) / 2, 0, b.min.z, 0.004 * d)
}

export function Pokretno({ id, okviri, children }: { id: string; okviri: Okviri; children: ReactNode }) {
  const grupa = useRef<Group>(null)
  const pomeri = pokreti[id]
  useFrame(() => { if (grupa.current && pomeri) pomeri(grupa.current, okviri, ritam.dah, ritam.otkucaj) })
  return pomeri ? <group ref={grupa}>{children}</group> : children
}

/** Pokreće vreme dok telo radi. Kada stane, ne troši bateriju, jer se više ništa ne iscrtava. */
export function Vreme() {
  const rad = useStanje((s) => s.rad)
  const invalidate = useThree((s) => s.invalidate)
  const radi = useRef(false)
  useEffect(() => { radi.current = true; invalidate() }, [rad, invalidate])
  useFrame((_, dt) => {
    if (!radi.current) return
    // Posle pauze (npr. sakrivena kartica) prvi dt može da bude ogroman.
    radi.current = otkucaj(Math.min(dt, 0.25), rad)
    invalidate()
  }, -1)
  // Negativan prioritet: vreme se pomeri pre nego što se delovi postave.
  return null
}
