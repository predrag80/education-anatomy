import type { BodyPart, Level } from './types'
import type { Activity } from '../rhythm'

/** What changes in a body part when a person runs. At rest the usual description applies. */
export const runningTexts: Record<string, Record<Level, string>> = {
  heart: {
    elementary: 'Vidiš li kako brže kuca? Mišićima nogu sada treba više kiseonika, pa srce brže šalje krv. Kad staneš, polako se smiri.',
    high: 'Simpatikus i adrenalin ubrzavaju srce i pojačavaju njegovo skupljanje. Zato po minuti izbaci višestruko više krvi nego u miru, a najviše je dobijaju mišići koji rade.' },
  lungs: {
    elementary: 'Sada dišeš brže i dublje. Tako ulazi više kiseonika, a izlazi više ugljen-dioksida koji prave mišići.',
    high: 'Rastu i broj i dubina udaha. Mišići stvaraju više ugljen-dioksida, a centar za disanje u produženoj moždini zato ubrzava disanje i održava pH krvi.' },
  diaphragm: {
    elementary: 'Pri trčanju se dijafragma spušta jače i češće. Pomažu joj i mišići između rebara.',
    high: 'Pri naporu se dijafragma spušta niže, pa je udisajna zapremina veća. Izdisaj postaje aktivan: pomažu ga unutrašnji međurebarni i trbušni mišići.' },
  aorta: {
    elementary: 'Aorta se širi pri svakom otkucaju. Sada kroz nju svakog minuta prolazi mnogo više krvi.',
    high: 'Pri trčanju raste gornji krvni pritisak, dok se donji menja malo, jer se krvni sudovi u mišićima šire. Elastičan zid aorte ublažava svaki talas.' },
}

/** What is shown with the selected part: only the beat for the heart, only breathing for the lungs and diaphragm. */
export type Topic = 'heart' | 'breathing'
export const topicOf: Record<string, Topic | undefined> = { heart: 'heart', aorta: 'heart', lungs: 'breathing', diaphragm: 'breathing' }

export const animatedParts = new Set(Object.keys(runningTexts))
export const describePart = (part: BodyPart, level: Level, activity: Activity | null) => (activity === 'running' && runningTexts[part.id]?.[level]) || part[level]
