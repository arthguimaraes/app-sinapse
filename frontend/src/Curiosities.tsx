import { useEffect, useState } from 'react'
import { type Curiosity, getCuriosities } from './api'
import GameIcon from './GameIcon'
import Scene from './Scene'
import { button, quiet, SUBJECTS, tint } from './styles'

const when = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Uma curiosidade nova por dia, mais as dos 6 dias anteriores. */
export default function Curiosities({ onExit }: { onExit: () => void }) {
  const [days, setDays] = useState<Curiosity[]>()
  const [failed, setFailed] = useState(false)
  const load = () => {
    setFailed(false)
    getCuriosities().then(setDays, () => setFailed(true))
  }
  useEffect(load, [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onExit()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const [today, ...before] = days ?? []

  return (
    <>
      <Scene subject={today?.subject ?? 'rede'} />
      <main style={tint(today?.subject)} className="mx-auto flex min-h-screen max-w-4xl flex-col gap-8 p-4 sm:p-8">
        <header className="flex items-center justify-between gap-4">
          <h1 className="flex items-center gap-3 font-display text-2xl font-bold">
            <GameIcon type="curiosidade" className="size-9 text-present" />
            Curiosidades
          </h1>
        </header>

        {failed && (
          <div role="alert" className="m-auto flex flex-col items-center gap-4">
            <p>Não foi possível carregar as curiosidades.</p>
            <button className={button} onClick={load}>
              Tentar de novo
            </button>
          </div>
        )}
        {!days && !failed && (
          <div role="status" className="relative h-72 overflow-hidden rounded-stage bg-surface">
            <span className="absolute inset-0 animate-shimmer bg-linear-to-r from-transparent via-elevated to-transparent" />
            <span className="sr-only">Carregando</span>
          </div>
        )}
        {today && (
          <>
            <section
              aria-label="Curiosidade de hoje"
              style={tint(today.subject)}
              className="panel stage relative my-auto flex animate-enter flex-col gap-6 overflow-hidden rounded-stage p-8 sm:p-12"
            >
              <span aria-hidden className="absolute -top-24 -right-24 size-72 rounded-full bg-subject/15 blur-3xl" />
              <p className="flex flex-wrap items-center gap-3 text-sm text-text-muted">
                <span className="rounded-pill bg-subject/15 px-3 py-1 font-semibold text-subject">{SUBJECTS[today.subject]}</span>
                <span className="inline-block first-letter:uppercase">{when(today.day)}</span>
              </p>
              <p className="font-display text-3xl leading-snug font-semibold text-balance sm:text-4xl">{today.text}</p>
              <div className="flex max-w-prose flex-col gap-2 border-l-2 border-subject/50 pl-4">
                <h3 className="font-display text-lg font-semibold text-subject">Por quê</h3>
                <p className="text-lg leading-relaxed text-text">{today.detail}</p>
              </div>
              <p className="text-sm text-text-muted">Amanhã tem outra. Calculada a partir das bases dos jogos.</p>
            </section>

            <section aria-label="Dias anteriores" className="flex flex-col gap-3">
              <h2 className="font-display text-xl font-semibold">Dias anteriores</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {before.map((curiosity) => (
                  <li
                    key={curiosity.day}
                    style={tint(curiosity.subject)}
                    className={`${quiet} flex flex-col gap-2 border-l-4 border-l-subject p-4`}
                  >
                    <span className="block text-xs text-text-muted first-letter:uppercase">
                      {when(curiosity.day)}, <span className="text-subject">{SUBJECTS[curiosity.subject]}</span>
                    </span>
                    <span className="font-semibold">{curiosity.text}</span>
                    <span className="text-sm leading-relaxed text-text-muted">{curiosity.detail}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
    </>
  )
}
