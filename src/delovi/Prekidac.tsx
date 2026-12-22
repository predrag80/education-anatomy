interface Props<T extends string> {
  naziv: string
  vrednost: T
  opcije: [T, string][]
  promeni: (v: T) => void
  tamno?: boolean
}

export function Prekidac<T extends string>({ naziv, vrednost, opcije, promeni, tamno }: Props<T>) {
  return (
    <div role="group" aria-label={naziv} className="flex gap-3 md:gap-4">
      {opcije.map(([v, tekst]) => (
        <button key={v} type="button" aria-pressed={v === vrednost} onClick={() => promeni(v)}
          className={`min-h-11 border-b-3 pt-0.5 transition-colors ${
            v === vrednost ? 'border-zuta font-semibold'
              : `border-transparent ${tamno ? 'text-kreda/80 hover:text-kreda' : 'text-sivo hover:text-mastilo'}`}`}>
          {tekst}
        </button>
      ))}
    </div>
  )
}
