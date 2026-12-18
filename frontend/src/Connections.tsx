import { useState } from 'react'
import { postConnection, type ConnectClue, type Item } from './api'
import { play } from './sound'
import { button } from './styles'

const MAX_MISTAKES = 4

type Props = { item: Item; busy: boolean; answered: boolean; onAnswer: (guesses: string[]) => void }

export default function Connections({ item, busy, answered, onAnswer }: Props) {
  const cards = item.payload.connect!
  const [picked, setPicked] = useState<number[]>([])
  const [guesses, setGuesses] = useState<ConnectClue[]>([])
  const [message, setMessage] = useState('')
  const [checking, setChecking] = useState(false)

  const found = guesses.filter(({ correct }) => correct)
  const mistakes = guesses.length - found.length
  const finished = answered || found.length === 4 || mistakes === MAX_MISTAKES
  const solved = found.flatMap((group) => group.cards)
  const key = (list: number[]) => [...list].sort((a, b) => a - b).join(',')
  const send = (list: ConnectClue[]) => onAnswer(list.map((guess) => key(guess.cards)))

  const toggle = (card: number) => {
    play('key')
    setPicked(
      picked.includes(card)
        ? picked.filter((other) => other !== card)
        : picked.length < 4
          ? [...picked, card]
          : picked,
    )
  }

  async function confirm() {
    if (finished) return send(guesses) // o envio anterior falhou
    if (guesses.some((guess) => key(guess.cards) === key(picked))) {
      setMessage('Você já tentou esse grupo.')
      return
    }
    setChecking(true)
    try {
      const clue = await postConnection(item, picked)
      const all = [...guesses, clue]
      setGuesses(all)
      setMessage(clue.correct ? '' : clue.near ? 'Quase: 3 das 4 são do mesmo grupo.' : 'Não é um grupo.')
      if (clue.correct) setPicked([])
      const right = all.filter(({ correct }) => correct).length
      if (right === 4 || all.length - right === MAX_MISTAKES) send(all)
    } catch {
      setMessage('Não foi possível conferir o grupo.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p id="prompt" className="text-center font-display text-2xl font-semibold">
        {item.payload.prompt}
      </p>
      <ul aria-label="Grupos achados" className="flex flex-col gap-2">
        {found.map((group, index) => (
          <li
            key={group.rule}
            // Os quatro achados: os grupos pulam em sequência.
            className={`rounded-card border-2 border-correct bg-correct/15 p-3 text-center ${found.length === 4 ? 'animate-hop' : 'animate-land'}`}
            style={{ animationDelay: found.length === 4 ? `${index * 130}ms` : undefined }}
          >
            <b>{group.rule}</b>
            <br />
            {group.cards.map((card) => cards[card]).join(', ')}
          </li>
        ))}
      </ul>
      <div role="group" aria-labelledby="prompt" className="grid grid-cols-4 gap-2">
        {cards.map(
          (card, index) =>
            !solved.includes(index) && (
              <button
                key={card}
                aria-pressed={picked.includes(index)}
                className={`key min-h-20 rounded-card p-2 text-sm font-semibold break-words sm:text-base ${
                  picked.includes(index) ? '-translate-y-1 border-subject! bg-subject! text-(--on-subject)' : ''
                }`}
                onClick={() => toggle(index)}
                disabled={finished}
              >
                {card}
              </button>
            ),
        )}
      </div>
      {!answered && (
        <div className="flex flex-wrap items-center gap-4">
          <button className={button} onClick={confirm} disabled={busy || checking || (!finished && picked.length < 4)}>
            {finished ? 'Enviar' : 'Confirmar grupo'}
          </button>
          <span
            className="text-text-muted"
            data-tip={`Erros\nCada grupo errado gasta uma bolinha. Com ${MAX_MISTAKES} erros, a partida acaba.`}
          >
            Erros: {mistakes} de {MAX_MISTAKES}
          </span>
          <span aria-hidden className="flex gap-1.5">
            {Array.from({ length: MAX_MISTAKES }, (_, index) => (
              <span key={index} className={`size-3 rounded-full ${index < mistakes ? 'bg-wrong' : 'bg-subject'}`} />
            ))}
          </span>
          <span role="status">{message}</span>
        </div>
      )}
    </div>
  )
}
