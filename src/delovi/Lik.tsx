import type { Ko } from '../stanje'

export type Raspolozenje = 'objasnjava' | 'pita' | 'pohvala' | 'tesi'

/** Nastavnik ili nastavnica, nacrtani kao SVG. Pokreti su u index.css (klase lik-*), a govori dok je `govori` uključeno. */
export function Lik({ ko, glava, raspolozenje, govori, className }: { ko: Ko; /** Samo glava i ramena, za dugmad. */ glava?: boolean; raspolozenje: Raspolozenje; govori: boolean; className?: string }) {
  const osmeh = raspolozenje === 'pohvala'
  const ona = ko === 'nastavnica'
  const kosa = ona ? '#8c4a2b' : '#4a3428'
  return (
    <svg viewBox={glava ? '38 2 124 146' : '0 0 230 270'} preserveAspectRatio={glava ? 'xMidYMax meet' : 'xMinYMax meet'} className={`lik ${className ?? ''}`} data-raspolozenje={raspolozenje} data-govori={govori} aria-hidden="true">
      {/* Ruka uz telo */}
      <g className="lik-leva">
        <path d="M58 168q-26 30-24 84" fill="none" stroke="#dfe8e3" strokeWidth="30" strokeLinecap="round" />
        <circle cx="34" cy="262" r="13" fill="#e2a988" />
      </g>
      {/* Telo: mantil, košulja, kravata */}
      <path d="M40 280v-88q0-44 44-46h32q44 2 44 46v88z" fill="#f1f5f2" />
      <path d="M78 146h44l-22 62z" fill={ona ? '#ffc72e' : '#8fb7c9'} />
      {!ona && <path d="m94 152 6-5 6 5-3 8 5 32-8 12-8-12 5-32z" fill="#ffc72e" />}
      <path d="M78 146 66 170l16 8-8 10 26 56 26-56-8-10 16-8-12-24-22 62z" fill="#d3dfd9" />
      <path d="M100 244v36" stroke="#b9c9c1" strokeWidth="3" />
      <path d="M126 214h24v20h-24z" fill="#d3dfd9" /><path d="M134 204v16M141 207v13" stroke="#1d5445" strokeWidth="4" strokeLinecap="round" />
      {/* Glava */}
      <g className="lik-glava">
        {ona && <><circle cx="100" cy="26" r="21" fill={kosa} /><path d="M52 90q-4-52 48-52t48 52q0 26-12 34H64q-12-8-12-34z" fill={kosa} /></>}
        <path d="M87 122h26v24q-13 14-26 0z" fill="#d1936f" />
        <circle cx="57" cy="88" r="10" fill="#e2a988" /><circle cx="143" cy="88" r="10" fill="#e2a988" />
        <path d="M60 74q0-38 40-38t40 38v22q0 38-40 38T60 96z" fill="#ecb796" />
        {ona
          ? <path d="M55 88q-5-50 45-50t45 50q-9-6-14-24-27 0-41-10-9 24-35 34z" fill={kosa} />
          : <>
              <path d="M60 96q2 38 40 38t40-38q-6 10-16 10-8-8-24-8t-24 8q-10 0-16-10z" fill={kosa} />
              <path d="M56 78q-6-44 30-50 8-12 30-6 34 4 28 56-6-4-8-18-26 4-46-10-8 18-26 14-6 4-8 14z" fill={kosa} />
            </>}
        {/* Usta */}
        <g transform="translate(100 114)">
          {osmeh ? <path d="M-11-3h22q-2 12-11 12t-11-12z" fill="#fff" />
            : govori ? <ellipse className="lik-usta" rx="8" ry="5" fill={ona ? '#b8433f' : '#7a2f2a'} />
            : <path d="M-10-2q10 9 20 0" fill="none" stroke={ona ? '#b8433f' : '#e9b9a5'} strokeWidth="3.5" strokeLinecap="round" />}
        </g>
        <path d="M100 86q8 12-3 13" fill="none" stroke="#c98a68" strokeWidth="3" strokeLinecap="round" />
        {/* Oči i naočare */}
        <g className="lik-oci" fill="#14261f"><circle cx="82" cy="82" r="4.5" /><circle cx="118" cy="82" r="4.5" /></g>
        {ona && <><path d="m66 77-6-4M134 77l6-4" stroke="#14261f" strokeWidth="3" strokeLinecap="round" /><circle cx="57" cy="101" r="4" fill="#ffc72e" /><circle cx="143" cy="101" r="4" fill="#ffc72e" /></>}
        {!ona && <g fill="none" stroke="#14261f" strokeWidth="3.5"><circle cx="82" cy="82" r="14" /><circle cx="118" cy="82" r="14" /><path d="M96 80q4-3 8 0M68 80l-9-2M132 80l9-2" /></g>}
        <g className="lik-obrve" stroke={kosa} strokeWidth={ona ? 3.5 : 5} strokeLinecap="round"><path d={ona ? 'm74 67q7-5 14-2M112 65q7-3 14 2' : 'm72 62 16-2M112 60l16 2'} /></g>
      </g>
      {/* Ruka sa pokazivačem */}
      {!glava && <g className="lik-desna">
        <path d="M184 124 226 34" stroke="#c98f4e" strokeWidth="5" strokeLinecap="round" /><circle cx="226" cy="34" r="4" fill="#ffc72e" />
        <path d="M144 168q32 14 38-32" fill="none" stroke="#e6eeea" strokeWidth="29" strokeLinecap="round" />
        <circle cx="184" cy="124" r="13" fill="#ecb796" />
      </g>}
    </svg>
  )
}
