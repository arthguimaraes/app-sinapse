import { useState } from 'react'
import type { Circuit } from './api'
import { button } from './styles'

type Props = { circuit: Circuit; busy: boolean; onAnswer: (lines: string[]) => void }
type Gate = { kind: string; a: string; b: string }

const TIPS: Record<string, string> = {
  AND: 'Dá 1 só quando as duas entradas são 1.',
  OR: 'Dá 1 quando pelo menos uma entrada é 1.',
  NOT: 'Inverte a entrada: 0 vira 1 e 1 vira 0.',
  XOR: 'Dá 1 quando as entradas são diferentes.',
  NAND: 'O contrário de AND: dá 0 só quando as duas entradas são 1.',
  NOR: 'O contrário de OR: dá 1 só quando as duas entradas são 0.',
}
const select = 'key rounded-lg px-2 py-2 font-mono'

/** Circuito montado por menus: cada porta usa as entradas e as portas de cima. */
export default function Gates({ circuit, busy, onAnswer }: Props) {
  const { inputs, outputs, gates, table, max } = circuit
  const [placed, setPlaced] = useState<Gate[]>([{ kind: '', a: '', b: '' }])
  const [wired, setWired] = useState<Record<string, string>>({})
  const wires = (count: number) => [...inputs, ...placed.slice(0, count).map((_, i) => `G${i + 1}`)]

  const change = (index: number, part: Partial<Gate>) =>
    setPlaced(placed.map((gate, i) => (i === index ? { ...gate, ...part } : gate)))

  function remove() {
    const gone = `G${placed.length}`
    setPlaced(placed.slice(0, -1))
    setWired(Object.fromEntries(Object.entries(wired).filter(([, wire]) => wire !== gone)))
  }

  const complete =
    placed.every(({ kind, a, b }) => kind && a && (kind === 'NOT' || b)) &&
    outputs.every((output) => wired[output])

  const submit = () =>
    onAnswer([
      ...placed.map(({ kind, a, b }, i) => `G${i + 1}=${kind} ${kind === 'NOT' ? a : `${a} ${b}`}`),
      ...outputs.map((output) => `${output}=${wired[output]}`),
    ])

  const wire = (label: string, value: string, options: string[], onChange: (value: string) => void) => (
    <select aria-label={label} className={select} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>
        fio
      </option>
      {options.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  )

  return (
    <div className="flex flex-wrap gap-8">
      <table className="self-start text-center font-mono">
        <caption className="pb-2 text-left text-sm text-text-muted">Tabela-verdade</caption>
        <thead>
          <tr>
            {[...inputs, ...outputs].map((name) => (
              <th
                key={name}
                data-tip={outputs.includes(name) ? `Saída ${name}\nO valor que o seu circuito precisa dar em cada linha.` : `Entrada ${name}\nO valor que chega ao circuito em cada linha.`}
                scope="col" className={`px-3 ${outputs.includes(name) ? 'text-present' : ''}`}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.map((row, index) => (
            <tr key={index} className="border-t border-border">
              {row.map((bit, column) => (
                <td key={column} className={`px-3 py-1 ${column >= inputs.length ? 'text-present' : ''}`}>
                  {bit}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex grow flex-col gap-3">
        <p className="text-sm text-text-muted">Portas permitidas:{' '}
          {gates.map((gate) => (
            <span key={gate} data-tip={`${gate}\n${TIPS[gate]}`} className="mr-2 inline-block rounded-md bg-elevated px-2 font-mono text-text">
              {gate}
            </span>
          ))}
        </p>
        <ol className="flex flex-col gap-2">
          {placed.map(({ kind, a, b }, index) => {
            const name = `G${index + 1}`
            return (
              <li
                key={name}
                className="flex animate-enter flex-wrap items-center gap-2 rounded-card border border-border bg-bg/50 p-2 font-mono"
              >
                {name} =
                <select
                  aria-label={`Porta ${name}`}
                  className={select}
                  value={kind}
                  onChange={(e) => change(index, { kind: e.target.value })}
                  autoFocus={index === 0}
                >
                  <option value="" disabled>
                    porta
                  </option>
                  {gates.map((gate) => (
                    <option key={gate}>{gate}</option>
                  ))}
                </select>
                {wire(`Primeiro fio de ${name}`, a, wires(index), (value) => change(index, { a: value }))}
                {kind !== 'NOT' &&
                  wire(`Segundo fio de ${name}`, b, wires(index), (value) => change(index, { b: value }))}
              </li>
            )
          })}
        </ol>
        <div className="flex gap-4 text-sm">
          <button
            className="cursor-pointer font-semibold text-subject disabled:opacity-40"
            onClick={() => setPlaced([...placed, { kind: '', a: '', b: '' }])}
            disabled={placed.length >= max}
          >
            + Porta
          </button>
          <button
            className="cursor-pointer text-text-muted disabled:opacity-40"
            onClick={remove}
            disabled={placed.length === 1}
          >
            Tirar a última
          </button>
        </div>
        {outputs.map((output) => (
          <div key={output} className="flex items-center gap-2 font-mono text-present">
            {output} ={' '}
            {wire(`Saída ${output}`, wired[output] ?? '', wires(placed.length), (value) =>
              setWired({ ...wired, [output]: value }),
            )}
          </div>
        ))}
        <button className={`${button} self-start`} onClick={submit} disabled={busy || !complete}>
          Responder
        </button>
      </div>
    </div>
  )
}
