import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import {
  getNames,
  imageUrl,
  flagUrl,
  postGuess,
  UnreadableAnswer,
  type Clue,
  type ElementClue,
  type Item,
} from './api'
import Globe, { heat } from './Globe'
import Orbit from './Orbit'
import { button, input } from './styles'

export const plain = (text: string) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Sugestões do palpite: os nomes que começam com o que foi digitado primeiro, depois os que contêm. */
export function Suggestions({ names, typed, active, onPick }: { names: string[]; typed: string; active: number; onPick: (name: string) => void }) {
  const query = plain(typed.trim())
  return (
    <AnimatePresence>
      {names.length > 0 && (
        <motion.ul
          id="sugestoes"
          role="listbox"
          aria-label="Sugestões"
          initial={{ opacity: 0, y: -8, scaleY: 0.9 }}
          animate={{ opacity: 1, y: 0, scaleY: 1 }}
          exit={{ opacity: 0, y: -8, scaleY: 0.9, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="absolute inset-x-0 top-full z-30 mt-2 origin-top overflow-hidden rounded-2xl border border-border bg-elevated/95 p-1.5 shadow-[0_24px_50px_-16px_#000] backdrop-blur-xl"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {names.map((name, index) => {
              const at = plain(name).indexOf(query)
              return (
                <motion.li
                  key={name}
                  id={`sugestao-${index}`}
                  role="option"
                  aria-selected={index === active}
                  layout
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0, transition: { delay: index * 0.025 } }}
                  exit={{ opacity: 0, x: 14, transition: { duration: 0.1 } }}
                  // mousedown: escolhe antes de o campo perder o foco
                  onMouseDown={(event) => {
                    event.preventDefault()
                    onPick(name)
                  }}
                  className={`relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${index === active ? 'text-text' : 'text-text-muted hover:text-text'}`}
                >
                  {index === active && (
                    <motion.span layoutId="sugestao-ativa" className="absolute inset-0 rounded-xl bg-subject/15 ring-1 ring-subject/40" transition={{ type: 'spring', stiffness: 500, damping: 35 }} />
                  )}
                  <span aria-hidden className={`relative size-1.5 rounded-full ${index === active ? 'bg-subject' : 'bg-border'}`} />
                  <span className="relative">
                    {at < 0 ? name : (
                      <>
                        {name.slice(0, at)}
                        <b className="font-semibold text-subject">{name.slice(at, at + query.length)}</b>
                        {name.slice(at + query.length)}
                      </>
                    )}
                  </span>
                  {index === active && <kbd aria-hidden className="relative ml-auto font-mono text-xs text-text-muted">Enter</kbd>}
                </motion.li>
              )
            })}
          </AnimatePresence>
        </motion.ul>
      )}
    </AnimatePresence>
  )
}

const TRIES = 6 // também é o número de blocos da bandeira: cada palpite abre um
const STRIPS = 24
const DIRECTIONS = [
  'norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste',
] // prettier-ignore

function shuffledTiles() {
  const tiles = Array.from({ length: TRIES }, (_, index) => ({ index, order: Math.random() }))
  return tiles.sort((a, b) => a.order - b.order).map(({ index }) => index)
}

const ROW = 'grid gap-2 text-center *:rounded-pill *:border *:leading-8'
const right = '*:border-correct'
const wrong = '*:border-border *:bg-elevated'

function CountryRow({ clue, colored }: { clue: Clue; colored: boolean }) {
  const direction = DIRECTIONS[Math.round(clue.bearing / 45) % 8]
  return (
    <li
      className={`${ROW} animate-land grid-cols-[1fr_5.5rem_2.5rem_3.5rem] sm:grid-cols-[1fr_6.5rem_3rem_4rem] ${clue.correct ? right : wrong}`}
    >
      <span
        className="truncate px-3"
        data-tip={`${clue.name}\nO país que você chutou.${colored ? ' A cor vai do amarelo, longe, ao vermelho, perto.' : ''}`}
      >
        {colored && (
          <span
            aria-hidden
            className="mr-2 inline-block size-3 rounded-full"
            style={{ background: clue.correct ? 'var(--color-correct)' : heat(clue.distance_km) }}
          />
        )}
        {clue.name}
      </span>
      <span data-tip={`Distância\nDo centro de ${clue.name} ao centro do país certo, em linha reta.`}>
        {clue.distance_km.toLocaleString('pt-BR')} km
      </span>
      {clue.correct ? (
        <span aria-label="acertou" data-tip="Você acertou">✓</span>
      ) : (
        <span
          aria-label={`direção: ${direction}`}
          data-tip={`Direção: ${direction}\nSaindo de ${clue.name}, siga a seta para chegar ao país certo. Para cima é o norte.`}
        >
          <span
            className="inline-block animate-point text-xl font-bold"
            style={{ transform: `rotate(${clue.bearing}deg)` }}
            aria-hidden
          >
            ↑
          </span>
        </span>
      )}
      {/* Quanto mais perto, mais cheia a barra. */}
      <span
        className="relative overflow-hidden"
        data-tip={'Proximidade\n100% é o país certo; 0% é o outro lado do mundo.'}
      >
        <span
          aria-hidden
          className="absolute inset-0 origin-left bg-subject/35"
          style={{ transform: `scaleX(${clue.proximity / 100})` }}
        />
        <span className="relative">{clue.proximity}%</span>
      </span>
    </li>
  )
}

type Column = [title: string, tip: string]
/** Jogos com uma coluna de pista por propriedade. */
const TABLES: Record<string, { list: string; hint: string; columns: Column[]; grid: string }> = {
  elementle: {
    list: 'elements',
    hint: 'Nome ou símbolo',
    columns: [
      ['Elemento', 'O elemento que você chutou.'],
      ['Número', 'Número atômico: quantos prótons há no núcleo.'],
      ['Massa', 'Massa atômica: a massa média de um átomo, em unidades de massa atômica (u).'],
      ['Grupo', 'A coluna da tabela periódica. Elementos do mesmo grupo reagem de forma parecida.'],
      ['Período', 'A linha da tabela periódica: quantas camadas de elétrons o átomo tem.'],
    ],
    grid: 'grid-cols-[1fr_4.5rem_6rem_4.5rem_4.5rem]',
  },
  astrodle: {
    list: 'bodies',
    hint: 'Planeta, planeta-anão ou lua',
    columns: [
      ['Astro', 'O astro que você chutou.'],
      ['Raio', 'Distância do centro até a superfície. O da Terra é 6.370 km.'],
      ['Massa', 'Quanta matéria o astro tem. 10²⁴ é o número 1 seguido de 24 zeros.'],
      ['Gravidade', 'O quanto ele puxa as coisas na superfície. Na Terra, 9,8 m/s².'],
      ['Ao Sol', 'Distância média até o Sol. 1 UA é a distância da Terra ao Sol, cerca de 150 milhões de km. A lua usa a do seu planeta.'],
    ],
    grid: 'grid-cols-[1fr_7rem_9rem_7rem_6rem]',
  },
}
const ARROWS = {
  up: ['↑', 'o segredo é maior'],
  down: ['↓', 'o segredo é menor'],
  equal: ['', 'igual'],
  unknown: ['?', 'sem comparação'],
}
const MEANS = {
  up: '↑ O valor da resposta é maior que este.',
  down: '↓ O valor da resposta é menor que este.',
  equal: 'Verde: a resposta tem este mesmo valor, ou quase.',
  unknown: '? Um dos dois não tem esse dado, então não dá para comparar.',
}

function ElementRow({ clue, grid, columns }: { clue: ElementClue; grid: string; columns: Column[] }) {
  return (
    <li className={`${ROW} min-w-xl animate-land ${grid} ${clue.correct ? right : wrong}`}>
      <span className="truncate px-3" data-tip={`${clue.name}\n${columns[0][1]}`}>
        {clue.name}
      </span>
      {clue.clues.map(({ value, direction }, index) => (
        <span
          key={index}
          aria-label={`${value}, ${ARROWS[direction][1]}`}
          data-tip={`${columns[index + 1][0]}: ${value}\n${columns[index + 1][1]}\n${MEANS[direction]}`}
          className={`animate-flip ${direction === 'equal' ? 'border-correct! bg-correct/15! text-correct' : ''}`}
          style={{ animationDelay: `${index * 90}ms` }}
        >
          {value} <b>{ARROWS[direction][0]}</b>
        </span>
      ))}
    </li>
  )
}

type Props = {
  item: Item
  busy: boolean
  answered: boolean
  /** A resposta, depois que a partida foi enviada. */
  target?: string
  onAnswer: (guesses: string[]) => void
}

/** Flagle, País pelo contorno, Globo, Elementle e Astrodle: mudam a imagem, a lista de nomes e as pistas. */
export default function GuessGame({ item, busy, answered, target, onAnswer }: Props) {
  const [tiles] = useState(shuffledTiles)
  const table = TABLES[item.game_type]
  const [known, setKnown] = useState<string[]>([])
  const [clues, setClues] = useState<(Clue | ElementClue)[]>([])
  const [guess, setGuess] = useState('')
  const [active, setActive] = useState(-1)
  const [open, setOpen] = useState(true)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const field = useRef<HTMLInputElement>(null)

  const globe = item.game_type === 'globo'
  const marks = useMemo(() => {
    const green = getComputedStyle(document.documentElement).getPropertyValue('--color-correct').trim()
    const tried = (clues as Clue[]).map(({ name, correct, distance_km }) => ({
      name,
      color: correct ? green : heat(distance_km),
      hit: correct,
    }))
    const missed = target && !tried.some(({ name }) => name === target)
    return missed ? [...tried, { name: target, color: green }] : tried
  }, [clues, target])

  const left = TRIES - clues.length
  const finished = answered || clues.length === TRIES || clues.some((clue) => clue.correct)
  const won = clues.some((clue) => clue.correct)
  const guessed = globe && !answered ? (clues as Clue[]).at(-1) : undefined
  const names = (list: (Clue | ElementClue)[]) => list.map((clue) => clue.name)
  const shown = useMemo(() => {
    const query = plain(guess.trim())
    if (!open || !query || known.some((name) => plain(name) === query)) return []
    const starts = known.filter((name) => plain(name).startsWith(query))
    const inside = known.filter((name) => !plain(name).startsWith(query) && plain(name).includes(query))
    return [...starts, ...inside].slice(0, 6)
  }, [known, guess, open])
  function pick(name: string) {
    setGuess(name)
    setActive(-1)
    field.current?.focus()
  }

  useEffect(() => {
    // Sem a lista ainda dá para jogar: só falta o autocompletar.
    getNames(table?.list ?? 'countries').then(setKnown, () => {})
  }, [table])

  /** Palpite recusado: deixa o texto selecionado, para o próximo substituir. */
  function reject(message: string) {
    setError(message)
    field.current?.select()
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (busy || checking) return
    if (finished) return onAnswer(names(clues)) // o envio anterior falhou
    if (!guess.trim()) return
    setChecking(true)
    setError('')
    try {
      const clue = await postGuess(item, guess)
      if (names(clues).includes(clue.name)) {
        reject(`Você já tentou ${clue.name}.`)
        return
      }
      const all = [...clues, clue]
      setClues(all)
      setGuess('')
      if (clue.correct || all.length === TRIES) onAnswer(names(all))
    } catch (cause) {
      reject(
        cause instanceof UnreadableAnswer ? cause.message : 'Não foi possível conferir o palpite.',
      )
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className={globe ? 'grid gap-6 lg:grid-cols-[3fr_2fr]' : ''}>
      {globe && <Globe marks={marks} small={answered} />}
    <div className="flex min-w-0 flex-col gap-4">
      <p id="prompt" className="text-center font-display text-2xl font-semibold">
        {item.payload.prompt}
      </p>

      {globe && (
        <p className="flex items-center justify-center gap-3 text-sm text-text-muted">
          Longe
          <span
            aria-hidden
            className="h-2 w-40 rounded-pill"
            style={{ background: `linear-gradient(90deg, ${heat(20_000)}, ${heat(8000)}, ${heat(0)})` }}
          />
          Perto
        </p>
      )}

      {table && won && <Orbit atom={item.game_type === 'elementle'} />}
      {table || globe ? null : item.game_type === 'flagle' ? (
        <div className="relative my-2 self-center overflow-hidden rounded-lg shadow-[0_24px_50px_-18px_var(--shade),0_0_90px_-30px_var(--subject)]">
          <img src={imageUrl(item)} alt="Bandeira a identificar" className={`block h-44 rounded-lg sm:h-56 ${won ? 'motion-safe:opacity-0' : ''}`} />
          {won && (
            // Tremula: a bandeira em tiras, cada uma um pouco atrasada em relação à anterior.
            <div aria-hidden className="absolute inset-0 flex motion-reduce:hidden">
              {Array.from({ length: STRIPS }, (_, index) => (
                <span
                  key={index}
                  className="h-full grow animate-flutter"
                  style={{
                    background: `url(${imageUrl(item)}) ${(index / (STRIPS - 1)) * 100}% 0 / ${STRIPS * 100}% 100%`,
                    animationDelay: `${index * 70 - 2000}ms`,
                  }}
                />
              ))}
            </div>
          )}
          {/* Passa um pouco da borda: o arredondamento da largura deixava uma fresta da bandeira. */}
          <div className="absolute -inset-1 grid grid-cols-3 grid-rows-2" aria-hidden>
            {tiles.map((_, index) => (
              <div
                key={index}
                data-testid="tile"
                className={`border border-bg bg-absent transition-[opacity,transform] duration-(--duration-slow) ease-out ${
                  finished || tiles.slice(0, clues.length).includes(index)
                    ? 'opacity-0 motion-safe:scale-50'
                    : ''
                }`}
              />
            ))}
          </div>
        </div>
      ) : (
        // A silhueta vira máscara, para ter a cor da matéria nos dois temas.
        <div className="grid place-items-center rounded-card bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--subject)_22%,transparent),transparent)]">
          <div
            role="img"
            aria-label="Contorno a identificar"
            className={`relative h-56 w-full max-w-md overflow-hidden bg-linear-to-br from-subject to-[color-mix(in_srgb,var(--subject)_55%,var(--color-text))] sm:h-64 ${won ? 'animate-hop' : 'animate-land'}`}
            style={{ mask: `url(${imageUrl(item)}) center / contain no-repeat` }}
          >
            {won && (
              <span className="absolute inset-0 animate-shimmer bg-linear-to-r from-transparent via-white/80 to-transparent motion-reduce:hidden" />
            )}
          </div>
        </div>
      )}

      {!answered && (
        <form onSubmit={submit} className="relative flex gap-2">
          <input
            ref={field}
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls="sugestoes"
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `sugestao-${active}` : undefined}
            onKeyDown={(event) => {
              if (!shown.length) return
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                const step = event.key === 'ArrowDown' ? 1 : -1
                setActive(((active + 1 + step + shown.length + 1) % (shown.length + 1)) - 1) // -1 é o próprio campo
              } else if (event.key === 'Enter' && active >= 0) {
                event.preventDefault()
                pick(shown[active])
              } else if (event.key === 'Escape') {
                event.nativeEvent.stopPropagation() // fecha a lista sem sair do jogo
                setOpen(false)
              }
            }}
            onBlur={() => setOpen(false)}
            onFocus={() => setOpen(true)}
            aria-label={table?.columns[0][0] ?? 'País'}
            aria-describedby="prompt"
            placeholder={table?.hint ?? 'País'}
            className={`${input} min-w-0`}
            value={guess}
            onChange={(event) => {
              setGuess(event.target.value)
              setActive(-1)
              setOpen(true)
            }}
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
            disabled={finished}
            autoFocus
          />
          <Suggestions names={shown} typed={guess} active={active} onPick={pick} />
          <button className={button} disabled={busy || checking || (!finished && !guess.trim())}>
            {finished ? 'Enviar' : 'Adivinhar'}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}

      <div className="flex flex-col gap-2 overflow-x-auto">
      {table && (
        <div className={`grid min-w-xl gap-2 text-center text-sm text-text-muted ${table.grid}`}>
          {table.columns.map(([title, tip]) => (
            <span key={title} data-tip={`${title}\n${tip}`}>
              {title}
            </span>
          ))}
        </div>
      )}
      <ol aria-label="Palpites" aria-live="polite" className="flex flex-col gap-1.5">
        {clues.map((clue) =>
          'clues' in clue ? (
            <ElementRow key={clue.name} clue={clue} grid={table.grid} columns={table.columns} />
          ) : (
            <CountryRow key={clue.name} clue={clue} colored={globe} />
          ),
        )}
        {!finished &&
          Array.from({ length: TRIES - clues.length }, (_, index) => (
            <li
              key={`vazio-${index}`}
              aria-hidden={index > 0}
              className={`h-8 rounded-pill text-center text-sm leading-8 ${
                index === 0 ? 'bg-absent' : 'border border-dashed border-absent'
              }`}
            >
              {index === 0 && (left === 1 ? 'Última tentativa' : `Restam ${left} tentativas`)}
            </li>
          ))}
      </ol>
      </div>
      {guessed && (
        <figure key={guessed.name} className="flex animate-land items-center gap-4 rounded-card bg-elevated p-4">
          <img
            src={flagUrl(guessed.code)}
            alt={`Bandeira: ${guessed.name}`}
            className="h-16 max-w-28 rounded-md object-contain shadow-[0_8px_18px_-8px_var(--shade)]"
          />
          <figcaption className="min-w-0">
            <b className="block truncate font-display text-xl">{guessed.name}</b>
            <span className="block text-sm text-text-muted">
              {guessed.capital && `Capital: ${guessed.capital}. `}
              {guessed.continent}.
            </span>
          </figcaption>
        </figure>
      )}
    </div>
    </div>
  )
}
