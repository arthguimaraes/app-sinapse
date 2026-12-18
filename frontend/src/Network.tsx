import { motion } from 'motion/react'
import type { Profile } from './api'
import { Count, still } from './fx'
import { SUBJECTS, tint } from './styles'

/** Lugar de cada matéria, em % do quadro de 100 × 80. */
const NODES: Record<string, [x: number, y: number]> = {
  geografia: [47, 12],
  historia: [76, 17],
  matematica: [20, 25],
  ciencias: [53, 41],
  quimica: [84, 45],
  computacao: [17, 57],
  ingles: [42, 68],
  portugues: [71, 70],
}
const LINKS = [
  ['matematica', 'geografia'],
  ['geografia', 'historia'],
  ['geografia', 'ciencias'],
  ['matematica', 'ciencias'],
  ['matematica', 'computacao'],
  ['ciencias', 'quimica'],
  ['historia', 'quimica'],
  ['computacao', 'ingles'],
  ['ciencias', 'ingles'],
  ['ingles', 'portugues'],
  ['quimica', 'portugues'],
  ['ciencias', 'portugues'],
]

/** Curva suave entre dois nós. */
function link(from: string, to: string) {
  const [[x1, y1], [x2, y2]] = [NODES[from], NODES[to]]
  return `M${x1} ${y1}Q${(x1 + x2) / 2 + (y2 - y1) / 8} ${(y1 + y2) / 2 - (x2 - x1) / 8} ${x2} ${y2}`
}

type Props = {
  ratings: Profile['ratings']
  onTrain?: (subject: string, from: HTMLElement) => void
  /** No resumo: só estas matérias ficam acesas. */
  trained?: string[]
  /** No Início, depois de jogar: um pulso de luz sai destas matérias pelas ligações. */
  pulse?: string[]
  /** Subiu de nível: a rede inteira acende em cadeia. */
  cascade?: boolean
  /** Ratings de antes: o número de cada nó rola deles até o atual. Sem eles, sobe do zero. */
  from?: Profile['ratings']
}

/** Ordem em que a luz chega a cada matéria, partindo das que pulsaram (ou da primeira). */
function waves(starts: string[]) {
  const order: Record<string, number> = Object.fromEntries(starts.map((s) => [s, 0]))
  let layer = starts
  for (let step = 1; layer.length; step++) {
    layer = LINKS.flatMap(([a, b]) => (layer.includes(a) ? [b] : layer.includes(b) ? [a] : [])).filter((s) => !(s in order))
    for (const subject of layer) order[subject] = step
  }
  return order
}

/** A rede de sinapses: cada matéria é um nó que cresce com o rating. Clicar treina a matéria. */
export default function Network({ ratings, onTrain, trained, pulse = [], cascade = false, from }: Props) {
  const lit = still() ? [] : cascade ? Object.keys(NODES) : pulse
  const order = waves(cascade ? [pulse[0] ?? 'ciencias'] : pulse)
  return (
    <div role="group" aria-label={onTrain ? 'Treinar uma matéria' : 'Rede de matérias'} className="relative aspect-[100/80] w-full">
      <svg viewBox="0 0 100 80" aria-hidden className="absolute inset-0 size-full overflow-visible">
        {LINKS.map(([from, to], index) => {
          const path = link(from, to)
          return (
            <g key={path}>
              {/* Pulso: a luz corre da matéria jogada até a vizinha; na festa, de onda em onda pela rede. */}
              {(cascade ? lit.length > 0 : lit.includes(from) || lit.includes(to)) && (
                <motion.path
                  d={(order[from] ?? 9) <= (order[to] ?? 9) ? path : link(to, from)}
                  fill="none"
                  stroke={`var(--color-${(order[from] ?? 9) <= (order[to] ?? 9) ? from : to})`}
                  strokeWidth={0.9}
                  strokeLinecap="round"
                  style={{ filter: 'drop-shadow(0 0 1.2px currentColor)' }}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                  transition={{
                    duration: 1.4,
                    times: [0, 0.6, 1],
                    delay: 0.6 + 0.5 * Math.min(order[from] ?? 9, order[to] ?? 9),
                    repeat: cascade ? 1 : 2,
                    repeatDelay: cascade ? 1.5 : 1.2,
                  }}
                />
              )}
              <path d={path} fill="none" stroke="var(--color-text-muted)" strokeOpacity={0.35} strokeWidth={0.3} />
              {(!trained || trained.includes(from) || trained.includes(to)) && (
                <circle
                  r={0.9}
                  fill={`var(--color-${from})`}
                  className="animate-spark motion-reduce:hidden"
                  style={{ offsetPath: `path('${path}')`, animationDelay: `${-index * 1.7}s`, animationDuration: `${4 + (index % 4)}s` }}
                />
              )}
            </g>
          )
        })}
      </svg>
      {ratings.map(({ subject, rating }, index) => {
        const [x, y] = NODES[subject]
        // De 800 a 1600 de rating, o nó vai de 48 a 88 px.
        const size = 48 + 40 * Math.min(1, Math.max(0, (rating - 800) / 800))
        return (
          <button
            key={subject}
            aria-label={`${onTrain ? 'Treinar ' : ''}${SUBJECTS[subject]}, rating ${Math.round(rating)}`}
            disabled={!onTrain}
            className={`group absolute flex animate-land flex-col items-center enabled:cursor-pointer ${
              trained && !trained.includes(subject) ? 'saturate-30 *:opacity-40' : ''
            }`}
            style={{ ...tint(subject), left: `${x}%`, top: `${(y / 80) * 100}%`, translate: '-50% -50%', animationDelay: `${index * 50}ms` }}
            onClick={(event) => onTrain?.(subject, event.currentTarget.firstElementChild as HTMLElement)}
          >
            {lit.includes(subject) && (
              <motion.span
                aria-hidden
                className="absolute rounded-full bg-subject"
                style={{ width: size, height: size, filter: 'blur(14px)' }}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: [0, 0.7, 0], scale: [0.6, 1.5, 1.8] }}
                transition={{ duration: 1.2, delay: 0.4 + 0.5 * (order[subject] ?? 0), repeat: cascade ? 1 : 2, repeatDelay: 1.4 }}
              />
            )}
            {trained?.includes(subject) && (
              <span
                aria-hidden
                className="absolute animate-ripple rounded-full border-2 border-subject motion-reduce:hidden"
                style={{ width: size, height: size }}
              />
            )}
            <span
              className="grid place-items-center rounded-full border-2 border-subject bg-[radial-gradient(circle_at_35%_30%,color-mix(in_srgb,var(--subject)_55%,var(--color-surface)),color-mix(in_srgb,var(--subject)_14%,var(--color-surface)))] font-display text-sm font-bold shadow-[0_0_28px_-6px_var(--subject)] transition-transform duration-(--duration-base) ease-spring motion-safe:group-hover:scale-115"
              style={{ width: size, height: size }}
            >
              <Count to={Math.round(rating)} from={from && Math.round(from.find((old) => old.subject === subject)?.rating ?? rating)} />
            </span>
            <span className="mt-1 rounded-pill bg-bg/80 px-2 text-sm font-medium whitespace-nowrap text-subject">
              {SUBJECTS[subject]}
            </span>
          </button>
        )
      })}
    </div>
  )
}
