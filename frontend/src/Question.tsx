import { motion } from 'motion/react'
import { spot } from './fx'
import { useEffect, useState, type SubmitEvent } from 'react'
import { imageUrl, type Item } from './api'
import Gates from './Gates'
import Route from './Route'
import Ruler from './Ruler'
import Steps from './Steps'
import { button, input } from './styles'
import Timeline from './Timeline'
import VerbLine from './VerbLine'
import WorldMap from './WorldMap'

type Props = { item: Item; busy: boolean; onAnswer: (answer: string | string[]) => void }

export const MONO = ['matematica', 'computacao']

export default function Question({ item, busy, onAnswer }: Props) {
  const { prompt, format, options, flag, scale, cards, steps, map, code, line, drawings, circuit, route } = item.payload
  const [answer, setAnswer] = useState('')

  // Teclas 1 a 5 escolhem a alternativa.
  useEffect(() => {
    if (!options || busy) return
    const onKey = (event: KeyboardEvent) => {
      const option = options[Number(event.key) - 1]
      if (option && !event.repeat) onAnswer(option)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [options, busy, onAnswer])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!busy && answer.trim()) onAnswer(answer)
  }

  return (
    <div className="flex flex-col gap-7">
      {flag && (
        <img src={imageUrl(item)} alt="Bandeira a identificar" className="h-52 max-w-full self-center rounded-lg shadow-[0_18px_40px_-14px_var(--shade)]" />
      )}
      <motion.p
        id="prompt"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className={`font-display text-3xl leading-snug font-medium whitespace-pre-wrap ${MONO.includes(item.subject) ? 'font-mono' : ''}`}>
        {prompt}
      </motion.p>
      {code && <pre className="overflow-x-auto rounded-card border border-border border-l-4 border-l-subject bg-bg p-4 font-mono text-base">{code}</pre>}
      {line && <VerbLine idea={line} />}
      {circuit ? (
        <Gates circuit={circuit} busy={busy} onAnswer={onAnswer} />
      ) : map ? (
        <WorldMap item={item} busy={busy} onAnswer={onAnswer} />
      ) : route ? (
        <Route route={route} busy={busy} onAnswer={onAnswer} />
      ) : steps ? (
        <Steps steps={steps} busy={busy} onAnswer={onAnswer} />
      ) : scale ? (
        <Ruler scale={scale} busy={busy} onAnswer={onAnswer} />
      ) : cards ? (
        <Timeline cards={cards} busy={busy} onAnswer={onAnswer} />
      ) : options && item.game_type === 'quem_veio_antes' ? (
        // Duelo: dois cartões frente a frente, com o "ou" no meio.
        <ol aria-labelledby="prompt" className="relative grid gap-4 sm:grid-cols-2">
          {options.map((option, index) => (
            <motion.li
              key={option}
              initial={{ opacity: 0, x: index ? 80 : -80, rotate: index ? 4 : -4 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 180, damping: 16, delay: 0.1 }}
            >
              <motion.button
                whileHover={{ y: -6, rotate: index ? 1.5 : -1.5 }}
                whileTap={{ scale: 0.95 }}
                onPointerMove={spot}
                className="tile panel group relative flex h-full min-h-40 w-full cursor-pointer flex-col justify-between gap-6 overflow-hidden rounded-[20px] p-6 text-left"
                onClick={() => onAnswer(option)}
                disabled={busy}
              >
                <span className="font-mono text-xs tracking-widest text-subject">{index + 1}</span>
                <span className="relative font-display text-2xl leading-tight font-semibold">{option}</span>
                <span aria-hidden className="text-sm text-text-muted opacity-0 transition-opacity group-hover:opacity-100">Foi este primeiro</span>
              </motion.button>
            </motion.li>
          ))}
          <motion.span
            aria-hidden
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.45 }}
            className="pointer-events-none absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full border border-subject bg-bg font-display text-lg text-subject italic shadow-[0_0_30px_-6px_var(--subject)]"
          >
            ou
          </motion.span>
        </ol>
      ) : options ? (
        <ol aria-labelledby="prompt" className="grid gap-3 sm:grid-cols-2">
          {options.map((option, index) => (
            <motion.li
              key={option}
              initial={{ opacity: 0, x: -30, filter: 'blur(6px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.15 + index * 0.07, type: 'spring', stiffness: 220, damping: 22 }}
            >
              <button
                onPointerMove={spot}
                className="key tile group relative flex h-full w-full items-center gap-4 overflow-hidden rounded-card p-4 text-left text-lg"
                onClick={() => onAnswer(option)}
                disabled={busy}
              >
                <span className="relative grid size-9 shrink-0 place-items-center rounded-lg bg-subject/18 font-display text-base font-bold text-subject transition-all duration-300 group-hover:scale-110 group-hover:bg-subject group-hover:text-(--on-subject)">
                  {index + 1}
                </span>
                <span className="relative">{drawings ? <VerbLine idea={option} /> : option}</span>
              </button>
            </motion.li>
          ))}
        </ol>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <label htmlFor="answer" className="text-sm text-text-muted">
            {format}
          </label>
          <input
            id="answer"
            aria-describedby="prompt"
            className={`${input} py-4! text-2xl! ${MONO.includes(item.subject) ? 'font-mono' : ''}`}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
          <button className={`${button} self-start`} disabled={busy || !answer.trim()}>
            Responder
          </button>
        </form>
      )}
    </div>
  )
}
