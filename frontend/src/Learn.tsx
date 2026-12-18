import { useEffect, useRef, useState } from 'react'
import { getLearn, shapeUrl, type Card, type Item } from './api'
import { button, ghost } from './styles'

const NOBLE_GASES = [0, 2, 10, 18, 36, 54, 86, 118]

/** Linha e coluna na tabela de 18 colunas; lantanídeos e actinídeos ficam nas linhas 9 e 10. */
export function place(number: number): [row: number, column: number] {
  const period = NOBLE_GASES.findIndex((gas) => number <= gas)
  const offset = number - NOBLE_GASES[period - 1]
  const size = NOBLE_GASES[period] - NOBLE_GASES[period - 1]
  if (offset <= 2 && number !== 2) return [period, offset]
  if (size === 32 && offset < 18) return [period + 3, offset]
  return [period, offset + 18 - size]
}

function PeriodicTable({ element }: { element: number }) {
  return (
    <div
      role="img"
      aria-label={`Posição do elemento ${element} na tabela periódica`}
      className="grid grid-cols-[repeat(18,0.6rem)] grid-rows-[repeat(10,0.6rem)] gap-0.5"
    >
      {Array.from({ length: 118 }, (_, index) => {
        const [gridRow, gridColumn] = place(index + 1)
        return (
          <span
            key={index}
            className={`rounded-xs ${index + 1 === element ? 'animate-urgent bg-subject' : 'bg-absent'}`}
            style={{ gridRow, gridColumn }}
          />
        )
      })}
    </div>
  )
}

function Topic({ card }: { card: Card }) {
  return (
    <article className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h3 className="font-display text-2xl font-bold text-subject">{card.title}</h3>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 text-sm">
            {card.facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-text-muted">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {card.shape && (
          <img
            src={shapeUrl(card.shape)}
            alt={`Contorno: ${card.title}`}
            className="size-32 shrink-0 object-contain"
          />
        )}
        {card.element && <PeriodicTable element={card.element} />}
      </div>
      {card.summary && <p className="leading-relaxed">{card.summary}</p>}
      {card.meanings && (
        <ol className="list-decimal pl-5">
          {card.meanings.map((meaning) => (
            <li key={meaning}>{meaning}</li>
          ))}
        </ol>
      )}
      <p className="text-xs text-text-muted">
        {card.rewritten ? 'Resumido por IA a partir de: ' : 'Fonte: '}
        <a className="underline" href={card.url} target="_blank" rel="noreferrer">
          {card.source}, “{card.title}”
        </a>{' '}
        (CC BY-SA 4.0)
      </p>
    </article>
  )
}

type Props = { item: Item; onClose: () => void; onPractice: () => void }

/** Cartão do tema, aberto sobre o resultado. Não dá pontos nem conta como revisão. */
export default function Learn({ item, onClose, onPractice }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [content, setContent] = useState<Awaited<ReturnType<typeof getLearn>>>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    dialog.current!.showModal()
    getLearn(item).then(setContent, () => setFailed(true))
  }, [item])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="learn-title"
      className="m-auto max-h-[85vh] w-full max-w-2xl panel animate-land overflow-y-auto rounded-stage p-6 text-text backdrop:bg-black/60 sm:p-8"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
      // O Esc fecha só o cartão, não a sessão.
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="flex flex-col gap-6">
        <h2 id="learn-title" className="text-sm text-text-muted">
          Aprender conteúdo
        </h2>
        {failed && <p role="alert">Não foi possível abrir o conteúdo.</p>}
        {!content && !failed && <p role="status">Carregando</p>}
        {content?.cards.map((card) => <Topic key={card.url} card={card} />)}
        <div className="flex items-center gap-4">
          {content?.practice && (
            <button className={button} onClick={onPractice}>
              Praticar este tema
            </button>
          )}
          <button
            className={ghost}
            onClick={() => dialog.current!.close()}
          >
            Fechar (Esc)
          </button>
        </div>
      </div>
    </dialog>
  )
}
