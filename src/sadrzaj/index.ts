import type { Deo, Nivo, Pol, Sistem } from './tipovi'
import { skelet } from './skelet'
import { misici } from './misici'
import { organi } from './organi'

export type { Deo, Nivo, Pol, Sistem }
export const sadrzaj: Record<Sistem, Deo[]> = { skelet, misici, organi }

const poId = new Map<string, { deo: Deo; sistem: Sistem }>()
for (const sistem of Object.keys(sadrzaj) as Sistem[])
  for (const deo of sadrzaj[sistem]) poId.set(deo.id, { deo, sistem })

export const nadjiDeo = (id: string) => poId.get(id)!.deo
export const sistemDela = (id: string) => poId.get(id)!.sistem

/** „besika__s__z“ → { id: 'besika', strana: 's', pol: 'z' }. Pol imaju samo delovi koji se razlikuju. */
export function izImena(ime: string) {
  const [id, strana, pol] = ime.split('__')
  return { id, strana, pol: pol as Pol | undefined }
}

export const zaKviz = (sistem: Sistem, nivo: Nivo, pol: Pol) =>
  sadrzaj[sistem].filter((d) => (nivo === 'srednja' || d.lak) && (!d.pol || d.pol === pol))
