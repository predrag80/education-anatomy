# Telopis

Interaktivni 3D atlas ljudskog tela na srpskom, za osnovnu i srednju školu.
Klik na kost, mišić ili organ prikazuje opis za izabrani nivo.

## Pokretanje

Potreban je Node 22.18 ili noviji.

```bash
npm install
npm run dev
```

Otvori adresu koju terminal ispiše, obično http://localhost:5173.

| Komanda | Šta radi |
|---|---|
| `npm run build` | Pravi verziju za objavljivanje u folderu `dist` |
| `npm run preview` | Prikazuje tu verziju lokalno |
| `npm run proveri` | Proverava da svaki deo modela ima opis i da su sve veze ispravne |

## Čitanje naglas na srpskom

Dugme „Čitaj naglas“ pušta snimke napravljene srpskim glasovima Microsoft Azure. Dok snimaka nema, čita samo ako uređaj ima pravi srpski glas, a inače se dugme ne prikazuje.

1. U Azure portalu napravi „Speech“ resurs, paket F0 (besplatan do pola miliona znakova mesečno).
2. Kopiraj `.env.example` u `.env.local` i upiši ključ i region. Ključ ne ide na git i ne ulazi u aplikaciju.
3. `npm run snimi-glas -- --proba` snima samo butnu kost, da čuješ kako zvuči.
4. `npm run snimi-glas` snima sve. Posle izmene tekstova pokreni ponovo, snima samo ono što se promenilo.
5. `npm run snimi-glas -- --odgovori` snima i ponuđene odgovore uz pitanja. Dok nisu snimljeni, tutor čita samo pitanje.
6. `npm run snimi-glas -- --stanje` pokazuje koliko je znakova potrošeno ovog meseca. Snimanje samo staje pre limita.

## Gde se šta menja

| Šta | Gde |
|---|---|
| Opisi kostiju | `src/sadrzaj/skelet.ts` |
| Opisi mišića | `src/sadrzaj/misici.ts` |
| Opisi organa | `src/sadrzaj/organi.ts` |
| Izgled nastavnika | `src/delovi/Lik.tsx` (pokreti su u `src/index.css`) |
| Šta nastavnik govori | `src/delovi/Nastavnik.tsx`, kratka pitanja u `src/pitanja.ts` |
| Pitanja za razmišljanje | `src/sadrzaj/pitanja/` |
| Rad srca i pluća | `src/ritam.ts` (puls i disanje), `src/delovi/Pokret.tsx` (kako se delovi pomeraju), `src/sadrzaj/rad.ts` (tekst) |
| Čitanje naglas | `src/glas.ts` |
| Naslovna strana | `src/delovi/Naslovna.tsx`, slike u `public/naslovna/` |
| Boje i fontovi | `src/index.css` |
| 3D prikaz, klik i kamera | `src/delovi/Scena.tsx` |
| Pravila kviza | `src/stanje.ts` |

Tekst se piše samo latinicom, a ćirilica nastaje sama (`src/pismo.ts`).
Latinski nazivi u polju `latinski` se ne preslovljavaju. Ako se latinska reč pojavi u opisu, dodaj je u listu `ostaju`.

`lak: true` znači da se deo pojavljuje u kvizu za osnovnu školu.

## Dodavanje novog dela ili sistema

1. Preuzmi modele: `git clone --depth 1 https://github.com/Kevin-Mattheus-Moerman/BodyParts3D.git` (preko 1 GB).
2. Preuzmi i raspakuj [HuBMAP ženski model](https://cdn.humanatlas.io/hra-releases/v2.0/models/3d-vh-f-united.glb.7z) (oko 80 MB). Skripta ga traži zbog ženskih organa.
3. U `scripts/mapa-modela.json` dodaj deo i oznake njegovih STL fajlova. Strane su `d` (desna), `l` (leva) i `s` (srednja), a za polne organe se dodaje `__m` ili `__z`.
4. Pokreni `node --max-old-space-size=6000 scripts/napravi-modele.mjs putanja/do/BodyParts3D/assets/BodyParts3D_data/stl putanja/do/3d-vh-f-united.glb`.
5. Dodaj opis sa istim `id` u `src/sadrzaj` i pokreni `npm run proveri`.

Za potpuno nov sistem dodaj i njegov naziv u `tipovi.ts`, `sadrzaj/index.ts`, `App.tsx` i `BUDZET` u skripti.

## Pre upotrebe u nastavi

Opise treba da pregleda nastavnik biologije i uskladi ih sa programom.

## Licenca modela

3D modeli su iz BodyParts3D (CC BY-SA 2.1 JP), a ženski polni organi iz HuBMAP-a (CC BY 4.0) (vidi `public/modeli/LICENCA.md`).
Potpis u aplikaciji mora da ostane vidljiv.

## Objavljivanje i bezbednost

Aplikacija je statička: `npm ci && npm run build`, pa se objavljuje folder `dist`. Nema servera, naloga, kolačića ni praćenja. U pregledaču pamti samo nivo, pismo, tutora i da li je glas uključen.

- `public/_headers` sadrži bezbednosna pravila koja Cloudflare Pages i Netlify primenjuju sami. Na drugom hostingu ista pravila treba uneti u njegovom formatu. Aplikacija sme da učitava samo sopstvene fajlove, pa dodavanje spoljnog servisa traži izmenu `Content-Security-Policy`.
- `public/404.html` je potreban da nepostojeći fajl vrati pravu grešku. Bez njega bi pregledač mogao da zapamti pogrešan snimak glasa.
- Azure ključ postoji samo u `.env.local` i koristi ga samo skripta za snimanje. Nikad ga ne upisuj u promenljivu koja počinje sa `VITE_`, jer takve ulaze u aplikaciju.
- Pre svake objave: `npm audit`, `npm run proveri` i `npm run build`.
