import { useState } from 'react'
import { button } from './styles'

type Props = { scale: string[]; busy: boolean; onAnswer: (answer: string) => void }

/** Régua do tempo: arrastar ou usar as setas do teclado. */
export default function Ruler({ scale, busy, onAnswer }: Props) {
  const [position, setPosition] = useState(Math.floor(scale.length / 2))
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!busy) onAnswer(scale[position])
      }}
    >
      <output className="text-center font-display text-hero font-bold text-subject">{scale[position]}</output>
      <input
        type="range"
        aria-labelledby="prompt"
        aria-valuetext={scale[position]}
        className="h-8 w-full cursor-pointer rounded-lg accent-(--subject)"
        max={scale.length - 1}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        // No controle deslizante, o Enter não envia o formulário sozinho em todo navegador.
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          if (!event.repeat) event.currentTarget.form!.requestSubmit()
        }}
        autoFocus
      />
      <div className="-mt-3 flex justify-between px-2" aria-hidden>
        {scale.map((mark, index) => (
          <span
            key={mark}
            className={`h-4 w-0.5 origin-top rounded-pill transition-transform duration-(--duration-base) ease-spring ${
              index === position ? 'scale-y-175 bg-subject' : 'scale-y-60 bg-absent'
            }`}
          />
        ))}
      </div>
      <div className="flex justify-between text-sm text-text-muted" aria-hidden>
        <span>{scale[0]}</span>
        <span>{scale.at(-1)}</span>
      </div>
      <button className={`${button} self-start`} disabled={busy}>
        Responder
      </button>
    </form>
  )
}
