import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getNames } from './api'
import { plain, Suggestions } from './GuessGame'
import { button, input } from './styles'

type Props = {
  route: { from: string; to: string; between: number }
  busy: boolean
  onAnswer: (path: string[]) => void
}

const MAX = 9 // igual ao limite da API para a lista de respostas

/** Caminho de fronteiras: monta a corrente de países vizinhos entre a origem e o destino. */
export default function Route({ route, busy, onAnswer }: Props) {
  const [known, setKnown] = useState<string[]>([])
  const [path, setPath] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const [active, setActive] = useState(-1)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    getNames('countries').then(setKnown, () => {})
  }, [])

  const shown = useMemo(() => {
    const query = plain(typed.trim())
    if (!query) return []
    const used = new Set([route.from, route.to, ...path])
    const free = known.filter((name) => !used.has(name))
    return [...free.filter((n) => plain(n).startsWith(query)), ...free.filter((n) => !plain(n).startsWith(query) && plain(n).includes(query))].slice(0, 6)
  }, [known, typed, path, route])

  function add(name: string) {
    if (path.length >= MAX) return
    setPath([...path, name])
    setTyped('')
    setActive(-1)
    field.current?.focus()
  }

  const chip = 'relative rounded-xl border px-3 py-2 font-semibold'
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-text-muted">
        O caminho mais curto passa por {route.between} {route.between === 1 ? 'país' : 'países'} no meio. Um caminho mais longo também vale, mas vale menos.
      </p>
      <ol aria-label="Caminho" className="flex flex-wrap items-center gap-2">
        <li className={`${chip} border-subject bg-subject text-(--on-subject)`}>{route.from}</li>
        <AnimatePresence mode="popLayout">
          {path.map((name, index) => (
            <motion.li
              key={name}
              layout
              initial={{ opacity: 0, scale: 0.5, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className="flex items-center gap-2"
            >
              <span aria-hidden className="text-subject">→</span>
              <span className={`${chip} flex items-center gap-2 border-subject/40 bg-subject/10`}>
                {name}
                {index === path.length - 1 && (
                  <button type="button" aria-label={`Tirar ${name}`} className="cursor-pointer text-text-muted hover:text-wrong" onClick={() => setPath(path.slice(0, -1))} disabled={busy}>
                    ×
                  </button>
                )}
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
        <motion.li layout className="flex items-center gap-2">
          <span aria-hidden className="text-text-muted">→ ··· →</span>
          <span className={`${chip} border-dashed border-subject bg-surface`}>{route.to}</span>
        </motion.li>
      </ol>
      <form
        className="relative flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const exact = known.find((name) => plain(name) === plain(typed.trim()))
          if (active >= 0) add(shown[active])
          else if (exact) add(exact)
        }}
      >
        <input
          ref={field}
          role="combobox"
          aria-label="Próximo país"
          aria-expanded={shown.length > 0}
          aria-controls="sugestoes"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `sugestao-${active}` : undefined}
          placeholder={path.length ? `Vizinho de ${path[path.length - 1]}` : `Vizinho de ${route.from}`}
          className={`${input} min-w-0`}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value)
            setActive(-1)
          }}
          onKeyDown={(event) => {
            if (!shown.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
            event.preventDefault()
            const step = event.key === 'ArrowDown' ? 1 : -1
            setActive(((active + 1 + step + shown.length + 1) % (shown.length + 1)) - 1)
          }}
          autoComplete="off"
          spellCheck={false}
          disabled={busy || path.length >= MAX}
          autoFocus
        />
        <Suggestions names={shown} typed={typed} active={active} onPick={add} />
        <button className={button} disabled={busy || !path.length} type="button" onClick={() => onAnswer(path)}>
          Chegar em {route.to}
        </button>
      </form>
    </div>
  )
}
