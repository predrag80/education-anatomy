import type { Deo, Nivo } from './tipovi'
import type { Rad } from '../ritam'

/** Šta se menja u delu tela kada čovek trči. U mirovanju važi običan opis. */
export const trcanje: Record<string, Record<Nivo, string>> = {
  srce: {
    osnovna: 'Vidiš li kako brže kuca? Mišićima nogu sada treba više kiseonika, pa srce brže šalje krv. Kad staneš, polako se smiri.',
    srednja: 'Simpatikus i adrenalin ubrzavaju srce i pojačavaju njegovo skupljanje. Zato po minuti izbaci višestruko više krvi nego u miru, a najviše je dobijaju mišići koji rade.' },
  pluca: {
    osnovna: 'Sada dišeš brže i dublje. Tako ulazi više kiseonika, a izlazi više ugljen-dioksida koji prave mišići.',
    srednja: 'Rastu i broj i dubina udaha. Mišići stvaraju više ugljen-dioksida, a centar za disanje u produženoj moždini zato ubrzava disanje i održava pH krvi.' },
  dijafragma: {
    osnovna: 'Pri trčanju se dijafragma spušta jače i češće. Pomažu joj i mišići između rebara.',
    srednja: 'Pri naporu se dijafragma spušta niže, pa je udisajna zapremina veća. Izdisaj postaje aktivan: pomažu ga unutrašnji međurebarni i trbušni mišići.' },
  aorta: {
    osnovna: 'Aorta se širi pri svakom otkucaju. Sada kroz nju svakog minuta prolazi mnogo više krvi.',
    srednja: 'Pri trčanju raste gornji krvni pritisak, dok se donji menja malo, jer se krvni sudovi u mišićima šire. Elastičan zid aorte ublažava svaki talas.' },
}

/** Šta se prikazuje uz izabrani deo: uz srce samo otkucaji, uz pluća i dijafragmu samo disanje. */
export type Tema = 'srce' | 'disanje'
export const temaDela: Record<string, Tema | undefined> = { srce: 'srce', aorta: 'srce', pluca: 'disanje', dijafragma: 'disanje' }

export const pokretniDelovi = new Set(Object.keys(trcanje))
export const opisDela = (deo: Deo, nivo: Nivo, rad: Rad | null) => (rad === 'trci' && trcanje[deo.id]?.[nivo]) || deo[nivo]
