/** Desenho da linha do tempo verbal: ponto é ação completa, barra é andamento, seta liga dois momentos. */
const NOW = 150
const main = 'var(--subject)'
const other = 'var(--color-text-muted)'

const dot = (x: number, color = main) => <circle key={x} cx={x} cy={30} r={7} fill={color} />
const bar = (x: number) => <rect x={x - 35} y={22} width={70} height={16} rx={8} fill={main} fillOpacity={0.8} />
const arrow = (from: number, to: number) => (
  <path
    d={`M${from},30H${to - 4}M${to - 14},20L${to - 3},30L${to - 14},40`}
    stroke={main}
    strokeWidth={5}
    fill="none"
  />
)

const DRAWINGS: Record<string, React.ReactNode> = {
  'Vários pontos repetidos': [30, 70, 110, 190, 230, 270].map((x) => dot(x)),
  'Barra em volta do agora': bar(NOW),
  'Ponto fechado no passado': dot(75),
  'Ponto à frente do agora': dot(225),
  'Seta do passado até o agora': arrow(50, NOW),
  'Barra em volta de um ponto do passado': [<g key="bar">{bar(80)}</g>, dot(80, other)],
  'Dois pontos no passado, um antes do outro': [dot(45), dot(105, other)],
  'Seta até um ponto no futuro': [<g key="arrow">{arrow(165, 235)}</g>, dot(245, other)],
}

export default function VerbLine({ idea }: { idea: string }) {
  return (
    <svg viewBox="0 0 300 62" role="img" aria-label={idea} className="w-full max-w-md" data-tip={"Como ler o desenho\nPonto é ação completa, barra é ação em andamento e seta liga dois momentos. O risco do meio é o agora."}>
      <path d="M5,30H295" stroke="var(--color-absent)" strokeWidth={3} />
      <path d={`M${NOW},12V48`} stroke="var(--color-text)" strokeWidth={2} />
      {DRAWINGS[idea]}
      {[
        [40, 'passado'],
        [NOW, 'agora'],
        [260, 'futuro'],
      ].map(([x, label]) => (
        <text key={label} x={x} y={60} fontSize={10} textAnchor="middle" fill="var(--color-text-muted)">
          {label}
        </text>
      ))}
    </svg>
  )
}
