/** Rad srca i pluća. Brojevi su okvirni i važe za odraslu osobu. */
export type Rad = 'mir' | 'trci'

export const CILJ = {
  mir: { puls: 70, udaha: 14, dubina: 1 },
  trci: { puls: 150, udaha: 40, dubina: 1.7 },
} as const

/** Trenutno stanje, zajedničko za 3D prikaz, brojače i zvuk. Namerno nije u React-u, jer se menja u svakom kadru. */
export const ritam = {
  puls: 70, udaha: 14, dubina: 0, snaga: 0,
  fazaSrca: 0, fazaDaha: 0,
  /** 0 = opušteno srce, 1 = najjače skupljeno. */
  otkucaj: 0,
  /** 0 = izdah, 1 = pun udah u mirovanju, više od 1 pri trčanju. */
  dah: 0,
}

const slusaoci = new Set<(ton: 'lup' | 'dup') => void>()
export function naTon(f: (ton: 'lup' | 'dup') => void) {
  slusaoci.add(f)
  return () => { slusaoci.delete(f) }
}

const prati = (sad: number, cilj: number, dt: number, sekundi: number) => sad + (cilj - sad) * (1 - Math.exp(-dt / sekundi))

/** Pomera vreme za dt sekundi. Vraća false kada je telo potpuno stalo. */
export function otkucaj(dt: number, rad: Rad | null) {
  const r = ritam
  const cilj = CILJ[rad ?? 'mir']
  if (rad && r.snaga < 0.01) { r.puls = CILJ.mir.puls; r.udaha = CILJ.mir.udaha; r.fazaSrca = 0; r.fazaDaha = 0 }
  // Puls brzo poraste, a posle napora se sporije smiruje, kao i u stvarnosti.
  r.puls = prati(r.puls, cilj.puls, dt, cilj.puls > r.puls ? 2.5 : 5)
  r.udaha = prati(r.udaha, cilj.udaha, dt, cilj.udaha > r.udaha ? 2.5 : 5)
  r.dubina = prati(r.dubina, rad ? cilj.dubina : 0, dt, rad ? 1.5 : 0.35)
  r.snaga = prati(r.snaga, rad ? 1 : 0, dt, 0.35)

  if (!rad && r.snaga < 0.01 && r.dubina < 0.01) {
    r.snaga = r.dubina = r.otkucaj = r.dah = 0
    return false
  }

  // Skupljanje komora zauzima trećinu ciklusa u miru, a pri naporu skoro polovinu.
  const skupljanje = 0.34 + 0.14 * Math.min(1, Math.max(0, (r.puls - 70) / 80))
  const pre = r.fazaSrca
  r.fazaSrca += (r.puls / 60) * dt
  if (rad) {
    if (pre < skupljanje && r.fazaSrca >= skupljanje) slusaoci.forEach((f) => f('dup'))
    if (r.fazaSrca >= 1) slusaoci.forEach((f) => f('lup'))
  }
  r.fazaSrca %= 1
  const f = r.fazaSrca
  const komore = f < skupljanje ? Math.sin((Math.PI * f) / skupljanje) ** 2 : 0
  const pretkomore = f > 0.84 ? 0.25 * Math.sin((Math.PI * (f - 0.84)) / 0.16) ** 2 : 0
  r.otkucaj = (komore + pretkomore) * r.snaga

  // Udah je kraći od izdaha.
  r.fazaDaha = (r.fazaDaha + (r.udaha / 60) * dt) % 1
  const d = r.fazaDaha
  r.dah = (d < 0.4 ? (1 - Math.cos((Math.PI * d) / 0.4)) / 2 : (1 + Math.cos((Math.PI * (d - 0.4)) / 0.6)) / 2) * r.dubina
  return true
}
