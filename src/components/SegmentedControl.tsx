interface Props<T extends string> {
  name: string
  value: T
  options: [T, string][]
  onSelect: (v: T) => void
  wide?: boolean
}

/** A choice on a dark background: joined buttons, the selected one is filled. */
export function SegmentedControl<T extends string>({ name, value, options, onSelect, wide }: Props<T>) {
  return (
    <div role="group" aria-label={name} className={`flex border-2 border-chalk/70 bg-board ${wide ? 'w-full' : ''}`}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onSelect(v)}
          className={`min-h-10 px-2.5 whitespace-nowrap md:px-3.5 ${wide ? 'flex-1' : ''} ${
            v === value ? 'bg-chalk font-semibold text-ink' : 'text-chalk hover:bg-board-dark'}`}>
          {text}
        </button>
      ))}
    </div>
  )
}
