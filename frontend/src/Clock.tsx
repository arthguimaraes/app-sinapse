import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { getNextItem, postAttempt, startSession, UnreadableAnswer, type Item } from './api'
import GameIcon from './GameIcon'
import { burst } from './motion'
import Scene from './Scene'
import { play, SoundButton } from './sound'
import { button, ghost, input, tint } from './styles'

const SECONDS = 60

/** Contra o relógio: 60 segundos de contas, sem pausa entre elas. */
export default function Clock({ onExit }: { onExit: () => void }) {
  const session = useRef<number>(undefined)
  const shownAt = useRef(0)
  const [item, setItem] = useState<Item>()
  const [answer, setAnswer] = useState('')
  const [last, setLast] = useState<{ text: string; correct: boolean }>()
  const [score, setScore] = useState({ hits: 0, total: 0 })
  const [left, setLeft] = useState(SECONDS)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const over = left <= 0
  const playing = item !== undefined && !over

  async function next() {
    setItem((await getNextItem(session.current!))!)
    setAnswer('')
    shownAt.current = performance.now()
  }

  async function start() {
    setBusy(true)
    setError('')
    try {
      session.current = (await startSession({ game_type: 'relogio' })).id
      await next()
      setScore({ hits: 0, total: 0 })
      setLast(undefined)
      setLeft(SECONDS)
    } catch {
      setError('Não foi possível começar.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!playing) return
    // Pela hora de término, e não contando pulsos, que atrasam com a janela em segundo plano.
    const end = Date.now() + left * 1000
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 200)
    return () => clearInterval(timer)
  }, [playing])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onExit()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onExit])

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (busy || over || !answer.trim()) return
    setBusy(true)
    setError('')
    try {
      const result = await postAttempt({
        item_id: item!.id,
        session_id: session.current!,
        time_ms: Math.round(performance.now() - shownAt.current),
        answer_given: answer,
      })
      const correct = result.score === 1
      if (correct) burst('matematica', 10)
      play(correct ? 'hit' : 'miss')
      setLast({ text: `${item!.payload.prompt} = ${result.correct_answer}`, correct })
      setScore(({ hits, total }) => ({ hits: hits + Number(correct), total: total + 1 }))
      await next()
    } catch (cause) {
      setError(cause instanceof UnreadableAnswer ? 'Digite um número.' : 'Falha ao enviar. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
    <Scene subject="matematica" />
    <main style={tint('matematica')} className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex items-center justify-between">
        <h1 className="flex items-center gap-3 font-display text-xl font-bold text-subject">
          <GameIcon type="relogio" className="size-10" />
          Contra o relógio
        </h1>
        <div className="flex items-center gap-3">
          <SoundButton />
          <button className={`${ghost} shrink-0`} onClick={onExit}>
            Sair (Esc)
          </button>
        </div>
      </header>
      <section className="panel stage relative my-auto flex flex-col gap-6 overflow-hidden rounded-stage p-6 sm:p-10">
        {playing ? (
          <>
            {/* O tempo é a barra do topo, que encolhe até sumir. */}
            <span
              aria-hidden
              className={`absolute inset-x-0 top-0 h-2 origin-left transition-transform duration-1000 ease-linear ${left <= 10 ? 'bg-wrong' : 'bg-subject'}`}
              style={{ transform: `scaleX(${left / SECONDS})` }}
            />
            <div className="flex items-baseline justify-between font-display text-2xl font-bold">
              <span role="timer" className={left <= 10 ? 'animate-urgent text-wrong' : ''}>
                {left} s
              </span>
              <span key={score.hits} className="animate-pop text-subject">
                {score.hits} certas
              </span>
            </div>
            <p id="prompt" key={item.id} className="animate-land py-6 text-center font-mono text-hero font-bold">
              {item.payload.prompt}
            </p>
            <form onSubmit={submit}>
              <input
                aria-labelledby="prompt"
                className={`${input} py-4! text-center font-mono text-4xl!`}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                inputMode="numeric"
                maxLength={20}
                autoComplete="off"
                autoFocus
              />
            </form>
            <p role="status" className={`min-h-6 text-center font-mono ${last?.correct ? 'text-correct' : 'text-wrong'}`}>
              {last && `${last.correct ? '✓' : '✗'} ${last.text}`}
            </p>
          </>
        ) : (
          <>
            {over && (
              <div role="status">
                <p className="animate-land font-display text-hero leading-none font-bold">
                  {score.hits} certas de {score.total}
                </p>
                {score.hits > 0 && (
                  <p className="mt-1 text-text-muted">
                    Fluência: {(SECONDS / score.hits).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s por
                    acerto.
                  </p>
                )}
              </div>
            )}
            <p className="text-text-muted">
              60 segundos de contas de cabeça, mais difíceis a cada acerto. Enter envia.
            </p>
            <button className={`${button} self-start`} onClick={start} disabled={busy} autoFocus>
              {over ? 'Jogar de novo' : 'Começar'}
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
    </>
  )
}
