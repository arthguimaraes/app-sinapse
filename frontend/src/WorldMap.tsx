import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { button } from './styles'
import { getMap, type Item } from './api'
import reliefUrl from './relief.jpg'

type Props = { item: Item; busy: boolean; answered?: string | null; target?: string; onAnswer: (point: string) => void }
type Point = { x: number; y: number }
type View = [left: number, top: number, width: number, height: number]

const STEP = 1 // graus por toque na seta; com Shift, 10
// O mundo inteiro, com folga à direita para a Rússia e Fiji, que passam de 180°.
const WORLD = { left: -180, right: 200, top: -90, bottom: 90 }
const [MIN_WIDTH, MAX_WIDTH] = [4, 380]
// A tela de resultado monta outro mapa: ele herda a vista em que a pergunta foi respondida.
let kept: { item: number; view: View } | undefined

/** Mantém a vista dentro do mundo e com zoom entre os limites, sem mudar a proporção. */
function fit([left, top, width, height]: View, ratio: number): View {
  width = Math.min(Math.max(width, MIN_WIDTH), MAX_WIDTH)
  height = width / ratio
  left = Math.min(Math.max(left, WORLD.left), Math.max(WORLD.left, WORLD.right - width))
  top = Math.min(Math.max(top, WORLD.top), Math.max(WORLD.top, WORLD.bottom - height))
  return [left, top, width, height]
}

/** Mapa em que 1 unidade do SVG é 1 grau. Arrastar move, a roda e os botões dão zoom.
 *  Clicar marca um país; a resposta só vai no Prosseguir. No teclado: setas movem a mira, Enter marca, + e − dão zoom. */
export default function WorldMap({ item, busy, answered, target, onAnswer }: Props) {
  const start = item.payload.map!.view as View
  const { borders } = item.payload.map!
  const ratio = start[2] / start[3]
  const [view, setView] = useState<View>(kept?.item === item.id ? kept.view : start)
  kept = { item: item.id, view }
  const [left, top, width, height] = view
  const [shapes, setShapes] = useState<{ name: string | null; path: string }[]>()
  const [failed, setFailed] = useState(false)
  const [aim, setAim] = useState<Point>({ x: start[0] + start[2] / 2, y: start[1] + start[3] / 2 })
  const [chosen, setChosen] = useState<{ point: Point; shape: number | null }>()
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ x: number; y: number; view: View; moved: boolean }>(undefined)
  const load = () => {
    setFailed(false)
    getMap().then(setShapes, () => setFailed(true))
  }
  useEffect(load, [])

  const done = answered !== undefined // null: desistiu, sem clique para mostrar

  /** Ponto da tela em graus. */
  const toMap = (clientX: number, clientY: number) =>
    new DOMPoint(clientX, clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())

  /** Zoom em torno de um ponto do mapa: ele fica parado sob o cursor. */
  function zoom(factor: number, around: Point = { x: left + width / 2, y: top + height / 2 }) {
    setView(([l, t, w, h]) => fit([around.x - (around.x - l) * factor, around.y - (around.y - t) * factor, w * factor, h * factor], ratio))
  }

  // A roda precisa de um ouvinte não passivo para impedir a rolagem da página.
  useEffect(() => {
    const node = svg.current
    if (!node) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const point = toMap(event.clientX, event.clientY)
      zoom(event.deltaY > 0 ? 1.2 : 1 / 1.2, point)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  })

  function choose(point: Point, shape: number | null) {
    if (busy || done) return
    setAim(point)
    setChosen({ point, shape })
  }

  function shapeAt(point: Point) {
    const paths = svg.current?.querySelectorAll<SVGPathElement>('path[data-shape]') ?? []
    for (const path of paths) if (path.isPointInFill?.(new DOMPoint(point.x, point.y))) return Number(path.dataset.shape)
    return null
  }

  function key(event: KeyboardEvent) {
    const size = event.shiftKey ? 10 : STEP
    const move = { ArrowLeft: [-size, 0], ArrowRight: [size, 0], ArrowUp: [0, -size], ArrowDown: [0, size] }[
      event.key
    ]
    if (move) {
      event.preventDefault()
      setAim(({ x, y }) => ({
        x: Math.min(Math.max(x + move[0], WORLD.left), WORLD.right),
        y: Math.min(Math.max(y + move[1], WORLD.top), WORLD.bottom),
      }))
    } else if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault()
      choose(aim, shapeAt(aim))
    } else if (event.key === '+' || event.key === '=') zoom(1 / 1.4)
    else if (event.key === '-') zoom(1.4)
  }

  if (failed)
    return (
      <p role="alert">
        Não foi possível carregar o mapa.{' '}
        <button className="cursor-pointer underline" onClick={load}>
          Tentar de novo
        </button>
      </p>
    )
  if (!shapes) return <div role="status" className="h-96 rounded-card bg-elevated motion-safe:animate-pulse" />

  const [x, y] = answered ? answered.split(',').map(Number) : [aim.x, aim.y]
  const mark = width / 60
  const control = 'grid size-10 cursor-pointer place-items-center rounded-xl border border-border bg-surface/85 text-lg font-bold backdrop-blur hover:text-subject'
  return (
    <div className="flex flex-col gap-3">
    <div className="relative">
    <svg
      ref={(node) => {
        svg.current = node
        if (node && !done && document.activeElement === document.body) node.focus()
      }}
      role="application"
      aria-label={`Mapa. ${item.payload.prompt}. Arraste para mover, use a roda ou + e − para zoom. Setas movem a mira e Enter marca o país.`}
      tabIndex={0}
      viewBox={view.join(' ')}
      className={`max-h-[68vh] w-full touch-none rounded-card select-none ${drag.current?.moved ? 'cursor-grabbing' : done ? 'cursor-grab' : 'cursor-crosshair'}`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, y: event.clientY, view, moved: false }
      }}
      onPointerMove={(event) => {
        const now = drag.current
        if (!now) return
        const [dx, dy] = [event.clientX - now.x, event.clientY - now.y]
        if (!now.moved && Math.hypot(dx, dy) < 5) return
        now.moved = true
        // Pixels da tela em graus: a escala é a largura da vista pela largura do mapa na tela.
        const scale = now.view[2] / event.currentTarget.getBoundingClientRect().width
        setView(fit([now.view[0] - dx * scale, now.view[1] - dy * scale, now.view[2], now.view[3]], ratio))
      }}
      onPointerUp={(event) => {
        const now = drag.current
        drag.current = undefined
        if (now?.moved) return
        // Com o ponteiro capturado, o alvo do evento é o mapa todo: o país sai do ponto.
        const point = toMap(event.clientX, event.clientY)
        choose(point, shapeAt(point))
      }}
      onKeyDown={key}
    >
      <defs>
        {/* O relevo só aparece em terra: o recorte é a soma de todos os países. */}
        <clipPath id="terra">
          {shapes.map(({ path }, index) => (
            <path key={index} d={path} />
          ))}
        </clipPath>
        <radialGradient id="mar" cx="50%" cy="50%" r="70%">
          <stop offset="0" stopColor="color-mix(in srgb, var(--color-ciencias) 16%, var(--color-bg))" />
          <stop offset="1" stopColor="var(--color-bg)" />
        </radialGradient>
      </defs>
      <rect x={-180} y={-90} width={540} height={180} fill="url(#mar)" />
      {/* Paralelos e meridianos a cada 15°. */}
      <path
        d={[...Array.from({ length: 25 }, (_, i) => `M${-180 + i * 15},-90v180`), ...Array.from({ length: 11 }, (_, i) => `M-180,${-75 + i * 15}h540`)].join('')}
        stroke="var(--color-text-muted)"
        strokeOpacity={0.12}
        strokeWidth={0.5}
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {shapes.map(({ name, path }, index) => {
        const right = done && name === target
        const picked = chosen?.shape === index
        return (
          <path
            key={index}
            data-shape={index}
            d={path}
            data-tip={done && name ? `${name}${right ? '\nEra aqui.' : ''}` : undefined}
            fillRule="evenodd"
            vectorEffect="non-scaling-stroke"
            fill={right ? 'var(--color-correct)' : picked ? 'var(--color-present)' : 'color-mix(in srgb, var(--color-geografia) 22%, #4a4232)'}
            stroke={borders || done ? 'var(--color-text-muted)' : 'var(--color-absent)'}
            strokeWidth={0.6}
            className={right ? 'animate-enter' : ''}
          />
        )
      })}
      {/* Relevo sombreado do Natural Earth sobre a terra; a segunda cópia cobre o que passa de 180° (Rússia, Fiji). */}
      <g clipPath="url(#terra)" pointerEvents="none" style={{ mixBlendMode: 'multiply' }} opacity={0.85}>
        <image href={reliefUrl} x={-180} y={-90} width={360} height={180} preserveAspectRatio="none" />
        <image href={reliefUrl} x={180} y={-90} width={360} height={180} preserveAspectRatio="none" />
      </g>
      {/* Fronteiras por cima do relevo: um traço escuro largo e um claro fino, legíveis em qualquer tom de terra.
          Nos níveis sem fronteiras, só o litoral fica marcado. */}
      <g fill="none" pointerEvents="none" strokeLinejoin="round">
        {shapes.map(({ path }, index) => (
          <path key={index} d={path} stroke="#0e0d0b" strokeOpacity={borders || done ? 0.55 : 0.35} strokeWidth={borders || done ? 2.4 : 1.6} vectorEffect="non-scaling-stroke" />
        ))}
        {(borders || done) &&
          shapes.map(({ path }, index) => (
            <path key={index} d={path} stroke="#f3ead8" strokeOpacity={0.8} strokeWidth={0.9} vectorEffect="non-scaling-stroke" />
          ))}
      </g>
      {answered !== null && <path
        d={`M${x - mark},${y}h${2 * mark}M${x},${y - mark}v${2 * mark}`}
        stroke="var(--color-present)"
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />}
    </svg>
      <div className="absolute top-3 right-3 flex flex-col gap-1.5">
        <button type="button" aria-label="Aproximar" className={control} onClick={() => zoom(1 / 1.4)}>+</button>
        <button type="button" aria-label="Afastar" className={control} onClick={() => zoom(1.4)}>−</button>
        <button type="button" aria-label="Voltar à vista inicial" className={`${control} text-sm`} onClick={() => setView(start)}>⟲</button>
      </div>
    </div>
      {!done && (
        <div className="flex flex-wrap items-center gap-4">
          <button className={button} disabled={busy || !chosen} onClick={() => chosen && onAnswer(`${chosen.point.x.toFixed(2)},${chosen.point.y.toFixed(2)}`)}>
            Prosseguir
          </button>
          <span className="text-sm text-text-muted">
            {chosen ? 'País marcado. Pode trocar clicando em outro.' : 'Clique num país para marcar. Arraste para mover; roda do mouse para zoom.'}
          </span>
        </div>
      )}
    </div>
  )
}
