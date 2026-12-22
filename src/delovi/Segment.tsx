interface Props<T extends string> {
  naziv: string
  vrednost: T
  opcije: [T, string][]
  promeni: (v: T) => void
  siroko?: boolean
}

/** Izbor na tamnoj podlozi: spojena dugmad, a izabrano je popunjeno. */
export function Segment<T extends string>({ naziv, vrednost, opcije, promeni, siroko }: Props<T>) {
  return (
    <div role="group" aria-label={naziv} className={`flex border-2 border-kreda/70 bg-tabla ${siroko ? 'w-full' : ''}`}>
      {opcije.map(([v, tekst]) => (
        <button key={v} type="button" aria-pressed={v === vrednost} onClick={() => promeni(v)}
          className={`min-h-10 px-2.5 whitespace-nowrap md:px-3.5 ${siroko ? 'flex-1' : ''} ${
            v === vrednost ? 'bg-kreda font-semibold text-mastilo' : 'text-kreda hover:bg-tabla-tamna'}`}>
          {tekst}
        </button>
      ))}
    </div>
  )
}
