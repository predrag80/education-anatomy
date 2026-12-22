interface Props<T extends string> {
  name: string
  value: T
  options: [T, string][]
  onSelect: (v: T) => void
  dark?: boolean
}

export function Toggle<T extends string>({ name, value, options, onSelect, dark }: Props<T>) {
  return (
    <div role="group" aria-label={name} className="flex gap-3 md:gap-4">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onSelect(v)}
          className={`min-h-11 border-b-3 pt-0.5 transition-colors ${
            v === value ? 'border-yellow font-semibold'
              : `border-transparent ${dark ? 'text-chalk/80 hover:text-chalk' : 'text-muted hover:text-ink'}`}`}>
          {text}
        </button>
      ))}
    </div>
  )
}
