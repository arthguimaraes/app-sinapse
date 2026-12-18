import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getNextItem,
  imageUrl,
  postAttempt,
  reportItem,
  startSession,
  UnreadableAnswer,
  type AttemptOut,
  type Item,
  type Mode,
  type Profile,
} from './api'
import Connections from './Connections'
import GuessGame from './GuessGame'
import Learn from './Learn'
import Question, { MONO } from './Question'
import VerbLine from './VerbLine'
import WordGame from './WordGame'
import WorldMap from './WorldMap'
import GameIcon from './GameIcon'
import { gameName } from './games'
import { feel } from './Backdrop'
import { still } from './fx'
import { burst, morph } from './motion'
import Scene from './Scene'
import { play, SoundButton } from './sound'
import { button, ghost, SUBJECTS, tint } from './styles'
import Summary from './Summary'

const GUESS_GAMES: Record<string, typeof GuessGame> = {
  flagle: GuessGame,
  contorno: GuessGame,
  globo: GuessGame,
  elementle: GuessGame,
  astrodle: GuessGame,
  nerdle: WordGame,
  termo: WordGame,
  termo_en: WordGame,
  conexoes: Connections,
  dueto: WordGame,
  quarteto: WordGame,
}
/** Ao acertar, uma luz sai da resposta e corre até o ícone da matéria, que pulsa ao recebê-la. */
function fly(from: DOMRect | undefined, to: HTMLElement | null) {
  if (!from || !to?.animate || still()) return
  const end = to.getBoundingClientRect()
  const [x, y] = [from.left + from.width / 2, from.top + from.height / 2]
  const [dx, dy] = [end.left + end.width / 2 - x, end.top + end.height / 2 - y]
  const dot = document.createElement('i')
  dot.ariaHidden = 'true'
  dot.style.cssText = `position:fixed;z-index:60;pointer-events:none;left:${x - 7}px;top:${y - 7}px;width:14px;height:14px;border-radius:50%;background:var(--color-correct);box-shadow:0 0 22px 6px var(--color-correct)`
  document.body.append(dot)
  dot.animate(
    [{ transform: 'none' }, { transform: `translate(${dx / 2}px,${dy / 2 - 90}px) scale(1.4)`, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.4)` }],
    { duration: 700, easing: 'cubic-bezier(.5,0,.3,1)' },
  ).onfinish = () => {
    dot.remove()
    to.animate([{ scale: 1 }, { scale: 1.35, filter: 'drop-shadow(0 0 12px var(--color-correct))' }, { scale: 1 }], { duration: 450, easing: 'ease-out' })
  }
}

/** Ao errar, o cartão treme de leve, uma vez. */
const shake = (card: HTMLElement | null) =>
  !still() && card?.animate?.([{ translate: '0' }, { translate: '-8px' }, { translate: '7px' }, { translate: '-4px' }, { translate: '0' }], { duration: 380, easing: 'ease-out' })

const PASS_SCORE = 0.5 // igual ao do motor: jogos com tentativas dão nota parcial

/** As respostas da sessão, como uma cadeia de nós. Um acerto liga o nó ao anterior. */
function Trail({ scores }: { scores: number[] }) {
  if (!scores.length) return null
  const hits = scores.filter((score) => score >= PASS_SCORE).length
  return (
    <span
      role="img"
      aria-label={`${hits} certas de ${scores.length}`}
      data-tip={'Suas últimas respostas\nVerde cheio é acerto; contorno vermelho é erro.'}
      className="flex items-center max-sm:hidden">
      {scores.slice(-10).map((score, index, shown) => {
        const hit = score >= PASS_SCORE
        return (
          <span key={scores.length - shown.length + index} className="flex animate-land items-center">
            {index > 0 && <span className={`h-0.5 w-3 ${hit ? 'bg-correct' : 'bg-absent'}`} />}
            <span className={`size-3 rounded-full ${hit ? 'bg-correct' : 'border-2 border-wrong'}`} />
          </span>
        )
      })}
    </span>
  )
}

type Props = { mode: Mode; before: Profile; onExit: () => void }

export default function Session({ mode, before, onExit }: Props) {
  const sessionId = useRef<number>(undefined)
  const shownAt = useRef(0)
  const round = useRef(0)
  /** Acertos seguidos: deixam o fundo mais rápido e brilhante. */
  const streak = useRef(0)
  useEffect(() => () => feel(true, 0), [])
  const sending = useRef(false) // desistir enquanto um palpite é conferido não envia duas vezes
  const [item, setItem] = useState<Item>()
  const [result, setResult] = useState<AttemptOut & { given: string | null }>()
  const icon = useRef<HTMLSpanElement>(null)
  const card = useRef<HTMLElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [learning, setLearning] = useState(false)
  const [over, setOver] = useState(false)
  const [finished, setFinished] = useState(false) // acabaram as perguntas do desafio
  const [reported, setReported] = useState(false)
  const [trail, setTrail] = useState<number[]>([])

  async function next(like?: number) {
    setBusy(true)
    setError('')
    try {
      sessionId.current ??= (await startSession(mode)).id
      const item = await getNextItem(sessionId.current, like)
      if (!item) {
        setFinished(true)
        return setOver(true)
      }
      setItem(item)
      sending.current = false
      setReported(false)
      setResult(undefined)
      setLearning(false)
      round.current++
      shownAt.current = performance.now()
    } catch {
      setError('Não foi possível carregar a pergunta.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    next()
  }, [])

  /** Quem respondeu algo passa pelo resumo antes de voltar ao início. */
  const leave = () => (trail.length && !over ? morph(() => setOver(true)) : onExit())
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && leave()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const answer = useCallback(
    async (given: string | string[] | null) => {
      if (sending.current) return
      sending.current = true
      setBusy(true)
      setError('')
      // De onde a luz do acerto sai: o botão ou campo que enviou a resposta.
      const from = document.activeElement === document.body ? undefined : document.activeElement?.getBoundingClientRect()
      try {
        const saved = await postAttempt({
          item_id: item!.id,
          session_id: sessionId.current!,
          time_ms: Math.round(performance.now() - shownAt.current),
          answer_given: given,
        })
        setResult({ ...saved, given: given && [given].flat().join(', ') })
        setTrail((scores) => [...scores, saved.score])
        // Nos jogos de palpite, a festa espera as casas virarem.
        const delay = item!.game_type in GUESS_GAMES ? 400 : 0
        const hit = saved.score >= PASS_SCORE
        streak.current = hit ? streak.current + 1 : 0
        setTimeout(feel, delay, hit, streak.current)
        if (hit) setTimeout(burst, delay, item!.subject)
        setTimeout(() => (hit ? fly(from, icon.current) : shake(card.current)), delay)
        setTimeout(play, delay, hit ? 'hit' : 'miss')
      } catch (cause) {
        sending.current = false
        setError(
          cause instanceof UnreadableAnswer
            ? cause.message
            : 'Não foi possível salvar a resposta. Tente de novo.',
        )
      } finally {
        setBusy(false)
      }
    },
    [item],
  )

  async function report() {
    try {
      await reportItem(item!)
      setReported(true)
    } catch {
      setError('Não foi possível marcar a pergunta.')
    }
  }

  if (over)
    return (
      <Summary
        title={mode.daily && finished ? 'Desafio de hoje concluído' : 'Sessão concluída'}
        hits={trail.filter((score) => score >= PASS_SCORE).length}
        total={trail.length}
        before={before}
        trail={<Trail scores={trail} />}
        onExit={onExit}
      />
    )

  const correct = result !== undefined && result.score >= PASS_SCORE
  const GuessingGame = item && GUESS_GAMES[item.game_type]
  /** Régua e linha do tempo dão nota parcial: perto, mas não exato. */
  const almost = correct && result.score < 1 && !GuessingGame
  const wide = (item?.payload.words ?? 1) > 1 || item?.payload.map !== undefined || item?.game_type === 'globo'

  const options = item?.payload.options
  const change = result ? Math.round(result.rating_after) - Math.round(result.rating_before) : 0

  return (
    <>
      <Scene subject={item?.subject ?? mode.subject} />
      {result && !correct && (
        <div
          key={round.current}
          aria-hidden
          className="pointer-events-none fixed inset-0 z-10 animate-pulse-wrong shadow-[inset_0_0_140px_var(--color-wrong)]"
        />
      )}
      <main
        style={tint(item?.subject ?? mode.subject)}
        data-look={item?.subject ?? mode.subject}
        className={`mx-auto flex min-h-screen flex-col gap-4 p-4 sm:p-6 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}
      >
        <motion.header
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 22 }}
          className="sticky top-[calc(var(--bar)+12px)] z-30 flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface/80 py-2 pr-2 pl-2 shadow-[0_18px_40px_-20px_#000] backdrop-blur-xl"
        >
          <motion.button
            whileHover={{ x: -3 }}
            whileTap={{ scale: 0.9 }}
            aria-label="Sair (Esc)"
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-elevated text-xl text-text-muted transition-colors hover:text-subject"
            onClick={leave}
          >
            ←
          </motion.button>
          <div className="mr-auto flex min-w-0 items-center gap-3 text-subject">
            {item && (
              <motion.span ref={icon} key={item.game_type} initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} className="grid size-11 place-items-center rounded-xl bg-subject/12">
                <GameIcon type={item.game_type} className="size-8" />
              </motion.span>
            )}
            <h1 className="min-w-0 truncate font-display text-xl leading-tight font-bold">
              {item ? SUBJECTS[item.subject] : 'Carregando'}
              {item && (
                <span className="block text-sm font-normal text-text-muted">{item.game_type.startsWith('quiz_') ? 'Quiz' : gameName(item.game_type)}</span>
              )}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <Trail scores={trail} />
            <span className="rounded-lg bg-elevated px-3 py-1.5 text-sm font-semibold text-text-muted tabular-nums max-sm:hidden">
              Nº {String(trail.length + (result ? 0 : 1)).padStart(2, '0')}
            </span>
            <SoundButton />
          </div>
        </motion.header>

        <div className="my-auto flex flex-col gap-4">
      {!item && !error && (
        <section role="status" className="panel stage relative h-96 overflow-hidden rounded-stage">
          <span className="absolute inset-0 animate-shimmer bg-linear-to-r from-transparent via-elevated to-transparent" />
          <span className="sr-only">Carregando a pergunta</span>
        </section>
      )}
      {item && (
        <motion.section
          ref={card}
          key={round.current}
          data-stamp={item.id}
          initial={{ opacity: 0, x: 120, rotateY: -12, transformPerspective: 1600 }}
          animate={{ opacity: 1, x: 0, rotateY: 0 }}
          transition={{ type: 'spring', stiffness: 160, damping: 22 }}
          className="panel stage relative rounded-stage p-5 sm:p-8"
        >
          <span aria-hidden className="pointer-events-none absolute right-6 -bottom-6 font-display text-[9rem] leading-none font-bold text-subject opacity-[0.06] select-none">
            {String(trail.length + (result ? 0 : 1)).padStart(2, '0')}
          </span>
          {GuessingGame ? (
            <GuessingGame
              key={round.current}
              item={item}
              busy={busy}
              answered={result !== undefined}
              target={result?.correct_answer}
              onAnswer={answer}
            />
          ) : result ? (
            <>
              {item.payload.flag && (
                <img src={imageUrl(item)} alt="Bandeira da pergunta" className="mb-6 h-32 rounded-lg shadow-[0_12px_30px_-10px_var(--shade)]" />
              )}
              <p
                className={`font-display text-3xl leading-snug font-medium whitespace-pre-wrap ${MONO.includes(item.subject) ? 'font-mono' : ''}`}
              >
                {item.payload.prompt}
              </p>
              {item.payload.code && (
                <pre className="mt-4 overflow-x-auto rounded-card bg-bg p-4 font-mono">{item.payload.code}</pre>
              )}
              {item.payload.line && <VerbLine idea={item.payload.line} />}
              {options && (
                <ul aria-label="Alternativas" className="mt-6 grid gap-3 sm:grid-cols-2">
                  {options.map((option) => {
                    const right = option === result.correct_answer
                    const chosen = option === result.given
                    return (
                      <li
                        key={option}
                        data-tip={right ? 'Resposta certa' : chosen ? 'Sua resposta' : undefined}
                        className={`flex items-center gap-3 rounded-card border-2 p-4 ${
                          right
                            ? `border-correct bg-correct/15 ${chosen ? 'animate-hop' : ''}`
                            : chosen
                              ? 'animate-shake border-wrong bg-wrong/15'
                              : 'border-transparent bg-elevated opacity-45'
                        }`}
                      >
                        <span className={`w-4 font-bold ${right ? 'text-correct' : 'text-wrong'}`}>
                          {right ? '✓' : chosen ? '✗' : ''}
                        </span>
                        {item.payload.drawings ? <VerbLine idea={option} /> : <span>{option}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
              {item.payload.map && (
                <div className="mt-6">
                  <WorldMap item={item} busy answered={result.given} target={result.correct_answer} onAnswer={answer} />
                </div>
              )}
            </>
          ) : (
            <Question key={round.current} item={item} busy={busy} onAnswer={answer} />
          )}
          {!result && (
            <button
              className={`${ghost} mx-auto mt-4 block text-sm text-text-muted hover:text-text`}
              data-tip={'Desistir\nMostra a resposta e conta como erro.'}
              onClick={() => answer(null)}
              disabled={busy}
            >
              Desistir
            </button>
          )}
        </motion.section>
      )}

      {error && <p role="alert">{error}</p>}
      {!item && error && (
        <button className={`${button} self-start`} onClick={() => next()} disabled={busy}>
          Tentar de novo
        </button>
      )}

      {result && (
        <motion.section
          initial={{ opacity: 0, y: 70, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 190, damping: 20, delay: GuessingGame ? 0.35 : 0 }}
          data-stamp="resultado"
          className={`result panel flex flex-col gap-5 rounded-stage border-l-8! p-5 sm:px-8 ${
            almost ? 'border-l-present!' : correct ? 'border-l-correct!' : 'border-l-wrong!'
          }`}
        >
          <div role="status" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4">
              <motion.h2
                initial={{ scale: 0.4, rotate: -6, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 12, delay: 0.1 }}
                className={`origin-left font-display text-5xl font-bold drop-shadow-[0_0_24px_currentColor] ${almost ? 'text-present' : correct ? 'text-correct' : 'text-wrong'}`}
              >
                {almost ? 'Quase' : correct ? 'Certo' : 'Ainda não'}
              </motion.h2>
              {change !== 0 && (
                <span
                  aria-hidden
                  data-tip={`Pontos de rating\nQuanto a sua força em ${SUBJECTS[item!.subject]} mudou com esta resposta.`}
                  className={`animate-land rounded-pill px-4 py-1 font-display text-xl font-bold [animation-delay:500ms] ${
                    change > 0 ? 'bg-correct/15 text-correct' : 'bg-wrong/15 text-wrong'
                  }`}
                >
                  {change > 0 ? `+${change}` : `−${-change}`}
                </span>
              )}
            </div>
            <p>
              {result.given === null && 'Você desistiu.'}
              {result.given !== null && !GuessingGame && !item?.payload.map && (
                <>
                  Você respondeu <span className="font-mono">{result.given}</span>.
                </>
              )}
              {(!correct || almost) && !item?.payload.map && (
                <>
                  {' '}
                  A resposta é <span className="font-mono">{result.correct_answer}</span>.
                </>
              )}
            </p>
            {result.explanation && (
              <p className={`whitespace-pre-line ${correct && !almost ? 'text-sm text-text-muted' : ''}`}>{result.explanation}</p>
            )}
            <p
              className="w-fit text-sm text-text-muted"
              data-tip={'Rating\nMede a sua força na matéria. O jogo escolhe perguntas perto desse número, para você acertar cerca de 70%.'}
            >
              {result.rating_before === result.rating_after
                ? 'Retomada: não muda o rating.'
                : `Rating: ${Math.round(result.rating_before)} → ${Math.round(result.rating_after)}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button className={button} onClick={() => next()} disabled={busy} autoFocus>
              Próxima
            </button>
            {result.learn && (
              <button
                className={`${ghost} ${correct ? '' : 'border-subject!'}`}
                onClick={() => setLearning(true)}
              >
                Aprender conteúdo
              </button>
            )}
            <button
              className="ml-auto cursor-pointer text-sm text-text-muted hover:text-text"
              onClick={report}
              disabled={reported}
            >
              {reported ? 'Não aparece mais' : 'Pergunta com erro?'}
            </button>
          </div>
          {learning && (
            <Learn item={item!} onClose={() => setLearning(false)} onPractice={() => next(item!.id)} />
          )}
        </motion.section>
      )}
        </div>
      </main>
    </>
  )
}
