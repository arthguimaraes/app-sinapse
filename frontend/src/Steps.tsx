import { useState } from 'react'

const TIPS: Record<string, string> = {
  Reino: 'O maior grupo: separa animais, plantas, fungos e outros.',
  Filo: 'Divide o reino pelo plano geral do corpo.',
  Classe: 'Divide o filo. Mamíferos e aves são classes.',
  Ordem: 'Divide a classe. Primatas e carnívoros são ordens.',
  Família: 'Divide a ordem em parentes próximos, como os felinos.',
}

type Props = {
  steps: { rank: string; options: string[] }[]
  busy: boolean
  onAnswer: (chosen: string[]) => void
}

/** Uma escolha por nível; a última envia a resposta. */
export default function Steps({ steps, busy, onAnswer }: Props) {
  const [chosen, setChosen] = useState<string[]>([])
  const step = steps[Math.min(chosen.length, steps.length - 1)]

  function choose(option: string) {
    const all = [...chosen.slice(0, steps.length - 1), option]
    setChosen(all)
    if (all.length === steps.length) onAnswer(all)
  }

  return (
    <div className="flex flex-col gap-4">
      {/* A árvore desce um galho por nível. */}
      <ol aria-label="Níveis" className="flex flex-col gap-1">
        {chosen.map((option, index) => (
          <li
            key={index}
            className="w-fit animate-enter rounded-r-pill border-l-4 border-subject bg-subject/15 px-4 py-1.5"
            style={{ marginLeft: `${index * 1.25}rem` }}
          >
            <span data-tip={`${steps[index].rank}\n${TIPS[steps[index].rank]}`} className="mr-2 text-sm text-text-muted">{steps[index].rank}</span>
            {option}
          </li>
        ))}
      </ol>
      <h2 id="rank" data-tip={`${step.rank}\n${TIPS[step.rank]}`} className="w-fit font-display text-xl font-semibold text-subject">
        {step.rank}
      </h2>
      <ul aria-labelledby="rank" className="grid gap-3 sm:grid-cols-2">
        {step.options.map((option, index) => (
          <li key={option}>
            <button
              // Cada nível recomeça com o foco na primeira opção, para jogar só com o teclado.
              key={step.rank}
              autoFocus={index === 0}
              className="key w-full rounded-card p-4 text-left"
              onClick={() => choose(option)}
              disabled={busy}
            >
              {option}
            </button>
          </li>
        ))}
      </ul>
      {chosen.length > 0 && (
        <button
          className="cursor-pointer self-start text-text-muted hover:text-text"
          onClick={() => setChosen(chosen.slice(0, -1))}
          disabled={busy}
        >
          Voltar um nível
        </button>
      )}
    </div>
  )
}
