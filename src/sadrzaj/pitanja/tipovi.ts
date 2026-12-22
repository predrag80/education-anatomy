/** [pitanje, tačan odgovor, netačan, netačan, objašnjenje]. Redosled odgovora se meša pri prikazu. */
export type Zapis = [pitanje: string, tacan: string, netacan1: string, netacan2: string, objasnjenje: string]
export type Pitanja = Record<string, { osnovna: Zapis; srednja: Zapis }>
