import { useLayoutEffect, useRef, useState } from 'react'
import { postWord, UnreadableAnswer, type Item, type Mark, type WordClue } from './api'
import { play } from './sound'
import { button } from './styles'

const LETTERS = { rows: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], valid: /^[a-z]$/, name: 'Letra' }
const MATH = { rows: ['1234567890', '+-*/=', ''], valid: /^[-\d+*/=]$/, name: 'Símbolo' }
/** O backend usa * e /; a tela e o teclado aceitam também × e ÷. */
const SHOWN: Record<string, string> = { '*': '×', '/': '÷', '-': '−' }
const TYPED: Record<string, string> = { '×': '*', x: '*', '÷': '/', ':': '/' }
const show = (symbol: string) => SHOWN[symbol] ?? symbol
const COLORS: Record<Mark, string> = {
  correct: 'bg-correct text-bg',
  present: 'bg-present text-bg',
  absent: 'bg-absent',
}
const LABELS: Record<Mark, string> = {
  correct: 'lugar certo',
  present: 'lugar errado',
  absent: 'não tem',
}
const TIPS: Record<Mark, string> = {
  correct: 'Verde: está na resposta, neste lugar.',
  present: 'Amarelo: está na resposta, mas em outro lugar.',
  absent: 'Cinza: não está na resposta, ou já foi marcado todas as vezes que aparece.',
}
const TILE_SIZE: Record<number, string> = {
  1: 'size-[min(3.75rem,14vw)] text-2xl',
  2: 'size-12 text-2xl max-sm:size-[6.25vw] max-sm:text-base',
  4: 'size-9 text-xl max-sm:size-[6.25vw] max-sm:text-base',
}

const plain = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '')

type Props = {
  item: Item
  busy: boolean
  answered: boolean
  onAnswer: (guesses: string[]) => void
}

/** Termo, Dueto, Quarteto e Nerdle: mudam as palavras, as tentativas e o teclado. */
export default function WordGame({ item, busy, answered, onAnswer }: Props) {
  const words = item.payload.words!
  const tries = item.payload.tries!
  const length = item.payload.length ?? 5
  const keyboard = item.payload.keyboard === 'math' ? MATH : LETTERS
  const empty: string[] = Array(length).fill('')
  const root = useRef<HTMLDivElement>(null)
  const [clues, setClues] = useState<WordClue[]>([])
  const [letters, setLetters] = useState(empty)
  const [cursor, setCursor] = useState(0)
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState({ text: '', count: 0 })

  const boards = Array.from({ length: words }, (_, index) => index)
  /** Linha em que a palavra foi descoberta, ou -1. */
  const solvedAt = boards.map((board) =>
    clues.findIndex((clue) => clue.boards[board].every((mark) => mark === 'correct')),
  )
  const finished = answered || clues.length === tries || solvedAt.every((row) => row >= 0)

  const warn = (text: string) => setMessage(({ count }) => ({ text, count: count + 1 }))

  function type(letter: string) {
    const next = letters.with(cursor, letter)
    setLetters(next)
    const emptyAfter = next.findIndex((value, index) => index > cursor && !value)
    const target = emptyAfter >= 0 ? emptyAfter : next.indexOf('')
    setCursor(target >= 0 ? target : Math.min(cursor + 1, length - 1))
    play('key')
  }

  function erase() {
    const target = letters[cursor] ? cursor : Math.max(cursor - 1, 0)
    setLetters(letters.with(target, ''))
    setCursor(target)
  }

  async function submit() {
    if (busy || checking) return
    if (finished) return onAnswer(clues.map((clue) => clue.word)) // o envio anterior falhou
    if (letters.includes('')) return warn(`Complete as ${length} casas.`)
    setChecking(true)
    try {
      const clue = await postWord(item, letters.join(''))
      const all = [...clues, clue]
      setClues(all)
      setLetters(empty)
      setCursor(0)
      setMessage({ text: '', count: 0 })
      const won = boards.every((board) =>
        all.some((row) => row.boards[board].every((mark) => mark === 'correct')),
      )
      if (won || all.length === tries) onAnswer(all.map((row) => row.word))
    } catch (cause) {
      warn(cause instanceof UnreadableAnswer ? cause.message : 'Não foi possível conferir.')
    } finally {
      setChecking(false)
    }
  }

  // Antes de pintar a tela: senão, quem digita rápido após um palpite perde a primeira letra.
  useLayoutEffect(() => {
    if (answered) return
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const control = (event.target as Element).closest?.('button')
      if (control && !root.current?.contains(control)) return // ex.: Enter no botão Sair
      const pressed = plain(event.key.toLowerCase())
      const letter = keyboard === MATH ? (TYPED[pressed] ?? pressed) : pressed
      if (event.key === 'Enter') {
        if (!event.repeat) submit()
      } else if (finished || checking) return
      else if (event.key === 'Backspace') erase()
      else if (event.key === 'ArrowLeft') setCursor(Math.max(cursor - 1, 0))
      else if (event.key === 'ArrowRight') setCursor(Math.min(cursor + 1, length - 1))
      else if (event.key === 'Home') setCursor(0)
      else if (event.key === 'End') setCursor(length - 1)
      else if (keyboard.valid.test(letter)) type(letter)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /** Melhor cor da letra em cada palavra; palavra já descoberta apaga a sua parte da tecla. */
  function keyColors(letter: string): string[] {
    return boards.map((board) => {
      const marks = clues.flatMap((clue) =>
        clue.boards[board].filter((_, index) => plain(clue.word)[index] === letter),
      )
      if (marks.length === 0) return 'bg-elevated'
      if (words > 1 && solvedAt[board] >= 0) return 'bg-bg'
      const best = (['correct', 'present', 'absent'] as const).find((mark) => marks.includes(mark))!
      return best === 'absent' ? 'bg-bg' : COLORS[best].split(' ')[0]
    })
  }

  // A conta do Nerdle tem 8 casas e não cabe no tamanho das palavras.
  const size = `${length > 5 ? 'size-[min(3.75rem,9vw)] text-2xl' : TILE_SIZE[words]} grid place-items-center rounded-lg font-display font-bold uppercase`

  return (
    <div ref={root} className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-4 sm:gap-6">
        {boards.map((board) => {
          const solved = solvedAt[board] >= 0
          return (
            <div
              key={board}
              role="group"
              aria-label={`Palavra ${board + 1}`}
              className="flex flex-col gap-1 sm:gap-1.5"
            >
              {Array.from({ length: tries }, (_, row) => {
                const clue = !solved || row <= solvedAt[board] ? clues[row] : undefined
                const current = row === clues.length && !finished && !solved
                return (
                  <div
                    key={current ? `atual-${message.count}` : row}
                    className={`flex gap-1 sm:gap-1.5 ${current && message.count ? 'animate-shake' : ''}`}
                  >
                    {empty.map((_, index) => {
                      if (clue) {
                        const letter = clue.word[index]
                        const mark = clue.boards[board][index]
                        return (
                          <span
                            key={index}
                            role="img"
                            aria-label={`${show(letter)}: ${LABELS[mark]}`}
                            data-tip={`${keyboard.name} ${show(letter).toUpperCase()}\n${TIPS[mark]}`}
                            className={`${size} animate-flip ${COLORS[mark]}`}
                            style={
                              solved && row === solvedAt[board]
                                ? {
                                    // Descobriu: as letras viram e depois pulam em onda.
                                    animation: 'var(--animate-flip), var(--animate-hop)',
                                    animationDelay: `${index * 70}ms, ${750 + index * 90}ms`,
                                  }
                                : { animationDelay: `${index * 70}ms` }
                            }
                          >
                            {show(letter)}
                          </span>
                        )
                      }
                      if (current)
                        return (
                          <button
                            key={index}
                            type="button"
                            tabIndex={-1}
                            aria-label={`${keyboard.name} ${index + 1}: ${show(letters[index]) || 'vazia'}`}
                            aria-pressed={cursor === index}
                            className={`${size} cursor-pointer border-2 bg-bg/40 ${letters[index] ? 'animate-pop' : ''} ${
                              cursor === index ? 'border-b-6 border-subject' : 'border-absent'
                            }`}
                            onClick={() => setCursor(index)}
                          >
                            {show(letters[index])}
                          </button>
                        )
                      return <span key={index} className={`${size} bg-elevated/70`} aria-hidden />
                    })}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      <p role="alert" className="h-6">
        {message.text}
      </p>

      {finished && !answered && (
        <button className={button} onClick={submit} disabled={busy}>
          Enviar resultado
        </button>
      )}
      {!finished && (
        <div aria-label="Teclado" role="group" className="flex w-full max-w-xl flex-col items-center gap-1.5">
          {keyboard.rows.map((row, rowIndex) => (
            <div key={row} className="flex w-full justify-center gap-1 sm:gap-1.5">
              {[...row].map((letter) => (
                <button
                  key={letter}
                  type="button"
                  tabIndex={-1}
                  aria-label={show(letter)}
                  className="key relative h-12 max-w-12 min-w-0 grow basis-0 overflow-hidden rounded-lg font-bold uppercase"
                  onClick={() => type(letter)}
                >
                  <span
                    className={`absolute inset-0 grid ${words > 1 ? 'grid-cols-2' : ''}`}
                    aria-hidden
                  >
                    {keyColors(letter).map((color, board) => (
                      <span key={board} className={`${color} transition-colors delay-300`} />
                    ))}
                  </span>
                  <span
                    className={`relative ${
                      words === 1 && /correct|present/.test(keyColors(letter)[0])
                        ? 'text-bg'
                        : '[text-shadow:0_0_3px_var(--color-bg),0_0_3px_var(--color-bg)]'
                    }`}
                  >
                    {show(letter)}
                  </span>
                </button>
              ))}
              {rowIndex === 1 && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Apagar"
                  className="key h-12 w-12 rounded-lg sm:w-14"
                  onClick={erase}
                >
                  ⌫
                </button>
              )}
              {rowIndex === 2 && (
                <button
                  type="button"
                  tabIndex={-1}
                  className="key h-12 rounded-lg bg-subject! px-3 font-bold text-(--on-subject) disabled:opacity-60 sm:px-5"
                  onClick={submit}
                  disabled={busy || checking}
                >
                  Enter
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
