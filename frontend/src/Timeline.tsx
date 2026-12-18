import { useState } from 'react'
import { button } from './styles'

type Props = { cards: string[]; busy: boolean; onAnswer: (order: string[]) => void }

const arrow =
  'size-10 shrink-0 cursor-pointer rounded-lg border border-border hover:border-subject disabled:opacity-30'

/** Cartas para ordenar: arrastar com o mouse ou mover com os botões. */
export default function Timeline({ cards, busy, onAnswer }: Props) {
  const [order, setOrder] = useState(cards)
  const [dragged, setDragged] = useState<string>()

  function move(card: string, to: number) {
    const next = order.filter((other) => other !== card)
    next.splice(to, 0, card)
    setOrder(next)
  }

  return (
    <div className="flex flex-col gap-4">
      <ol aria-labelledby="prompt" className="flex flex-col gap-3 border-l-4 border-subject/50 pl-5">
        {order.map((card, index) => (
          <li
            key={card}
            draggable
            onDragStart={() => setDragged(card)}
            onDragEnd={() => setDragged(undefined)}
            onDragOver={(event) => {
              event.preventDefault()
              if (dragged && dragged !== card) move(dragged, index)
            }}
            className={`relative flex cursor-grab items-center gap-3 rounded-card border bg-elevated p-3 shadow-[0_8px_20px_-14px_var(--shade)] before:absolute before:-left-7.5 before:size-4 before:rounded-full before:border-4 before:border-surface before:bg-subject ${
              dragged === card ? 'border-subject' : 'border-border'
            }`}
          >
            <span className="font-display font-bold text-subject">{index + 1}</span>
            <span className="grow">{card}</span>
            <button
              className={arrow}
              aria-label={`Subir ${card}`}
              disabled={index === 0}
              onClick={() => move(card, index - 1)}
            >
              ↑
            </button>
            <button
              className={arrow}
              aria-label={`Descer ${card}`}
              disabled={index === order.length - 1}
              onClick={() => move(card, index + 1)}
            >
              ↓
            </button>
          </li>
        ))}
      </ol>
      <button className={`${button} self-start`} disabled={busy} onClick={() => onAnswer(order)}>
        Responder
      </button>
    </div>
  )
}
