import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Magnetic, spot } from './fx'
import { getProfile, type Profile } from './api'
import { burst, useCount } from './motion'
import Network from './Network'
import Reward from './Reward'
import Scene from './Scene'
import { play } from './sound'
import { button, quiet, SUBJECTS, tint } from './styles'

function Gain({ amount }: { amount: number }) {
  const count = useCount(0, amount)
  return (
    <>
      +<span ref={count}>{amount}</span>
    </>
  )
}

type Props = {
  title: string
  hits: number
  total: number
  before: Profile
  /** As respostas da sessão, em sequência. */
  trail: ReactNode
  onExit: () => void
}

/** Fim da sessão: acertos, XP e a rede com as matérias treinadas acesas. */
export default function Summary({ title, hits, total, before, trail, onExit }: Props) {
  const [after, setAfter] = useState<Profile>()
  useEffect(() => {
    // Sem o perfil novo, o resumo mostra só os acertos.
    getProfile().then(setAfter, () => {})
    if (!hits) return
    play('end')
    burst('ingles', 50)
  }, [])

  const changes: Record<string, number> = {}
  for (const { subject, rating, answers_count } of after?.ratings ?? []) {
    const old = before.ratings.find((other) => other.subject === subject)
    if (old && answers_count > old.answers_count) changes[subject] = Math.round(rating) - Math.round(old.rating)
  }

  const share = total ? hits / total : 0
  const tile = 'tile panel relative overflow-hidden rounded-[22px] p-6'
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 50, scale: 0.94 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { delay, type: 'spring' as const, stiffness: 170, damping: 20 },
  })

  return (
    <>
      <Scene />
      <main className="mx-auto grid min-h-screen max-w-6xl content-center gap-4 p-4 sm:p-8 lg:grid-cols-12">
        <motion.section {...rise(0)} onPointerMove={spot} className={`${tile} flex flex-col gap-6 sm:p-10 lg:col-span-7`}>
          <h1 className="font-display text-5xl leading-none font-semibold">{title}</h1>
          {total > 0 && (
            <div className="flex items-center gap-6">
              <svg viewBox="0 0 36 36" className="size-32 -rotate-90" aria-hidden>
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--color-elevated)" strokeWidth="3" />
                <motion.circle
                  cx="18" cy="18" r="15.5" fill="none" stroke="var(--color-correct)" strokeWidth="3" strokeLinecap="round"
                  initial={{ pathLength: 0 }} animate={{ pathLength: share }} transition={{ delay: 0.4, duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                  style={{ filter: 'drop-shadow(0 0 4px var(--color-correct))' }}
                />
              </svg>
              <p className="font-display text-hero leading-none font-bold">
                {hits} <span className="block text-2xl font-normal text-text-muted">de {total} {total === 1 ? 'certa' : 'certas'}</span>
              </p>
            </div>
          )}
          {trail}
        </motion.section>

        <motion.section {...rise(0.12)} className={`${quiet} relative flex items-center p-6 pt-12 lg:col-span-5 lg:row-span-2`}>
          <h2 className="absolute top-5 left-6 text-sm font-semibold text-text-muted">Matérias treinadas</h2>
          {after && <Network ratings={after.ratings} from={before?.ratings} trained={Object.keys(changes)} />}
        </motion.section>

        {after && total > 0 && (
          <motion.section {...rise(0.22)} className={`${quiet} flex flex-col justify-center gap-3 p-6 lg:col-span-4`}>
            <b className="font-display text-4xl text-correct">
              <Gain amount={after.xp - before.xp} /> XP
            </b>
            <progress aria-label="Próximo nível" className="h-2 w-full" value={after.xp} max={after.next_level_xp} />
            <span className="text-sm text-text-muted">
              {after.xp} de {after.next_level_xp} para o nível {after.level + 1}
            </span>
          </motion.section>
        )}

        <motion.section {...rise(0.3)} className={`${quiet} flex flex-col justify-between gap-5 p-6 lg:col-span-3`}>
          <ul aria-label="Matérias treinadas" className="flex flex-wrap gap-2">
            {Object.entries(changes).map(([subject, change], index) => (
              <motion.li
                key={subject}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 + index * 0.08, type: 'spring', stiffness: 300, damping: 16 }}
                style={tint(subject)}
                className="rounded-pill border border-subject bg-subject/15 px-3 py-1 text-sm font-medium"
              >
                {SUBJECTS[subject]}{' '}
                <b className={change < 0 ? 'text-text-muted' : 'text-subject'}>
                  {change < 0 ? `−${-change}` : `+${change}`}
                </b>
              </motion.li>
            ))}
          </ul>
          <Magnetic className={button} onClick={onExit} autoFocus>
            Voltar ao início
          </Magnetic>
        </motion.section>
        {after && after.level > before.level && <Reward before={before} after={after} />}
      </main>
    </>
  )
}
