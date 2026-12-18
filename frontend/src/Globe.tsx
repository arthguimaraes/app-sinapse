import { useEffect, useRef, useState } from 'react'
import { getMap, type MapShape } from './api'
import reliefUrl from './relief.jpg'
import rivers from './rivers.json'
import { ghost } from './styles'

/** Amarelo longe, laranja no meio e vermelho perto. Nenhum país fica a mais de 20.000 km. */
export function heat(km: number) {
  const near = Math.max(0, 1 - km / 20_000) ** 1.4
  return `hsl(${Math.round(52 - 52 * near)} 92% ${Math.round(60 - 10 * near)}%)`
}

export type GlobeMark = { name: string; color: string; hit?: boolean }
type Props = { marks: GlobeMark[]; small: boolean }

const [WIDTH, HEIGHT] = [4096, 2048] // o mapa plano que veste a esfera
const MAX_ZOOM = 5
const RAD = Math.PI / 180

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0, 1); }`

/** Para cada pixel, acha o ponto da esfera que ele mostra e busca a cor no mapa plano. */
const FRAGMENT = `#version 300 es
precision highp float;
#define FLAT (206. / 255.) // o tom do mar e das planícies em relief.jpg
uniform sampler2D map, detail; // detail: relevo no vermelho, nuvens no verde e rios no azul
uniform vec2 size, center; // center: longitude e latitude no meio da tela
uniform float radius, time, pulse; // pulse: segundos desde o acerto, ou -1
uniform vec3 tint, river, target, win; // target: o país certo, visto da tela
out vec4 color;

/** Uma estrela em algumas das casas de uma grade, que anda um pouco com o giro do globo. */
float star(vec2 at) {
  vec2 cell = floor(at);
  float luck = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  vec2 spot = .2 + .6 * fract(luck * vec2(91.7, 47.3));
  float shine = 1. - smoothstep(.02, .09, length(fract(at) - spot));
  return step(.72, luck) * shine * (.55 + .45 * sin(time * 1.5 + luck * 90.));
}

void main() {
  vec2 p = (gl_FragCoord.xy - size / 2.) / radius;
  float r = length(p);
  float glow = .55 * exp(-9. * max(r - 1., 0.));
  float z = sqrt(max(1. - r * r, 0.));
  float y = p.y * cos(center.y) + z * sin(center.y);
  float depth = z * cos(center.y) - p.y * sin(center.y);
  float lat = asin(clamp(y, -1., 1.));
  float turn = (center.x + atan(p.x, depth)) / 6.2831853 + .5;
  // Duas versões da mesma longitude: usa a que não salta neste ponto, para não aparecer emenda.
  float a = fract(turn), b = fract(turn + .5) - .5;
  float u = fwidth(a) < fwidth(b) + 1e-5 ? a : b;
  vec2 spot = vec2(u, .5 - lat / 3.1415927);
  vec3 land = texture(map, spot).rgb;
  vec3 extra = texture(detail, spot).rgb;
  land *= extra.r / FLAT; // montanhas clareiam de um lado e escurecem do outro
  land = mix(land, river, extra.b * .85);

  vec2 lines = vec2(u * 24., lat / 3.1415927 * 12.); // um traço a cada 15 graus
  vec2 gap = abs(fract(lines - .5) - .5) / max(fwidth(lines), 1e-6);
  float grid = max((1. - smoothstep(0., 1.2, gap.x)) * smoothstep(0., .3, cos(lat)), 1. - smoothstep(0., 1.2, gap.y));
  land = mix(land, tint, grid * .3);

  float light = max(dot(vec3(p, z), normalize(vec3(-.45, .55, .8))), 0.);
  float cloud = texture(detail, spot + vec2(time * .0015, 0)).g;
  land = mix(land, vec3(1), cloud * .25); // fracas: a cor do país é a pista
  if (pulse >= 0.) {
    // Três ondas que saem do país e somem antes de dar a volta.
    float away = acos(clamp(dot(vec3(p, z), target), -1., 1.));
    float wave = fract(pulse / 1.3) * 1.6;
    land = mix(land, win, (1. - smoothstep(0., .1, abs(away - wave))) * (1. - wave / 1.6));
  }
  land = land * (.5 + .62 * light) + tint * pow(1. - z, 3.) * .45;
  float ball = 1. - smoothstep(-1.5 / radius, 0., r - 1.);
  float sky = star(gl_FragCoord.xy / size.y * 16. + center * vec2(1.5, 1.5)) * (1. - glow);
  color = mix(vec4(tint * glow, glow) + sky, vec4(land, 1), ball);
}`

type Point = { x: number; y: number; front: number }

/** Arco entre dois pontos da esfera, vistos da tela, erguido no meio. Some atrás do globo. */
export function arc(a: Point, b: Point, grown: number) {
  const angle = Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.front * b.front)))
  if (angle < 0.01) return ''
  let [path, hidden] = ['', true]
  for (let step = 0; step <= 32; step++) {
    const part = (step / 32) * grown
    const [from, to] = [Math.sin((1 - part) * angle), Math.sin(part * angle)].map((v) => v / Math.max(Math.sin(angle), 0.001))
    const lift = 1 + (0.4 * Math.sin(part * Math.PI) * angle) / Math.PI
    const [x, y] = [(a.x * from + b.x * to) * lift, (a.y * from + b.y * to) * lift]
    const seen = a.front * from + b.front * to > 0 || Math.hypot(x, y) > 1
    if (seen) path += `${hidden ? 'M' : 'L'}${x.toFixed(3)} ${(-y).toFixed(3)}`
    hidden = !seen
  }
  return path
}

/** O menor giro, em graus, que leva de uma longitude a outra. */
const turn = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180

function compile(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  // A última a ser ativada, TEXTURE0, é o mapa: é ela que muda a cada palpite.
  for (const unit of [gl.TEXTURE1, gl.TEXTURE0]) {
    gl.activeTexture(unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }
  return program
}

/** Nuvens: ruído medido sobre a esfera, para não ter emenda, em tons de verde. */
function drawClouds() {
  const [wide, high] = [512, 256]
  const canvas = document.createElement('canvas')
  canvas.width = wide
  canvas.height = high
  const pen = canvas.getContext('2d')!
  const image = pen.createImageData(wide, high)
  const random = (x: number, y: number, z: number) => {
    const wild = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
    return wild - Math.floor(wild)
  }
  const mix = (a: number, b: number, part: number) => a + (b - a) * part * part * (3 - 2 * part)
  function noise(x: number, y: number, z: number) {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
    const row = (b: number, c: number) => mix(random(i, j + b, k + c), random(i + 1, j + b, k + c), x - i)
    return mix(mix(row(0, 0), row(1, 0), y - j), mix(row(0, 1), row(1, 1), y - j), z - k)
  }
  for (let v = 0; v < high; v++)
    for (let u = 0; u < wide; u++) {
      const [lng, lat] = [(u / wide) * 2 * Math.PI, (v / high - 0.5) * Math.PI]
      const [x, y, z] = [Math.cos(lat) * Math.cos(lng), Math.sin(lat) * 1.8, Math.cos(lat) * Math.sin(lng)]
      let sum = 0
      for (const scale of [2.5, 5, 10, 20]) sum += (noise(x * scale + 9, y * scale + 9, z * scale + 9) * 1.35) / scale
      image.data.set([0, Math.max(0, Math.min(1, (sum - 0.52) * 4)) * 255, 0, 255], (v * wide + u) * 4)
    }
  pen.putImageData(image, 0, 0)
  return canvas
}

/** Relevo, nuvens e rios numa imagem só, um em cada canal de cor: vai uma vez para a placa de vídeo. */
function drawDetail(relief?: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const pen = canvas.getContext('2d')!
  pen.fillStyle = 'rgb(206 206 206)'
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  if (relief) pen.drawImage(relief, 0, 0, WIDTH, HEIGHT)
  pen.globalCompositeOperation = 'multiply'
  pen.fillStyle = '#f00'
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  pen.globalCompositeOperation = 'lighter'
  pen.drawImage(drawClouds(), 0, 0, WIDTH, HEIGHT)
  pen.setTransform(WIDTH / 360, 0, 0, HEIGHT / 180, WIDTH / 2, HEIGHT / 2)
  pen.lineJoin = pen.lineCap = 'round'
  pen.strokeStyle = '#00f'
  for (const [rank, path] of Object.entries(rivers)) {
    pen.lineWidth = 0.34 - 0.04 * Number(rank)
    pen.stroke(new Path2D(path))
  }
  return canvas
}

/** A Terra para girar: arrastar, rodinha, setas e + e −. O último país marcado vem para a frente. */
export default function Globe({ marks, small }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const route = useRef<SVGPathElement>(null)
  const [shapes, setShapes] = useState<MapShape[]>()
  const [failed, setFailed] = useState('')
  /** Tudo o que muda a cada quadro fica fora do estado do React. */
  const view = useRef({
    lng: -20,
    lat: 12,
    zoom: 1,
    spin: [4, 0], // graus por segundo: gira devagar até alguém mexer
    goal: undefined as [number, number] | undefined,
    held: false,
    painting: [] as { mark: GlobeMark; left: number }[],
    stops: [] as [number, number][], // os países marcados, ligados por arcos
    grown: 1, // quanto do último arco já apareceu
    pulse: -1,
  }).current
  const painted = useRef(0)
  const last = marks.at(-1)
  const center = shapes?.find(({ name }) => name === last?.name)?.center
  const place = useRef(center)
  place.current = center

  const load = () => {
    setFailed('')
    getMap().then(setShapes, () => setFailed('Não foi possível carregar o globo.'))
  }
  useEffect(load, [])

  useEffect(() => {
    if (!shapes) return
    const element = canvas.current!
    const gl = element.getContext('webgl2', { premultipliedAlpha: true })
    const flat = document.createElement('canvas')
    const pen = flat.getContext('2d')
    if (!gl || !pen) {
      setFailed('Este computador não mostra o globo, mas as pistas ao lado bastam para jogar.')
      return
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still) view.spin = [0, 0]
    const css = getComputedStyle(element)
    const tone = (name: string) => css.getPropertyValue(name).trim()

    flat.width = WIDTH
    flat.height = HEIGHT
    pen.lineJoin = 'round'
    const paths = new Map(shapes.map((shape) => [shape, new Path2D(shape.path)]))
    function draw(shape: MapShape, color: string, alpha = 1) {
      pen!.globalAlpha = alpha
      pen!.fillStyle = color
      // A Rússia e Fiji passam de 180°: a sobra reaparece do outro lado.
      for (const shift of [0, -360]) {
        pen!.setTransform(WIDTH / 360, 0, 0, HEIGHT / 180, ((180 + shift) * WIDTH) / 360, HEIGHT / 2)
        pen!.lineWidth = 0.14
        pen!.strokeStyle = tone('--color-bg')
        pen!.fill(paths.get(shape)!, 'evenodd')
        pen!.stroke(paths.get(shape)!)
      }
    }
    pen.fillStyle = tone('--color-elevated')
    pen.fillRect(0, 0, WIDTH, HEIGHT)
    pen.fillStyle = tone('--subject')
    const channels = () => [1, 3, 5].map((at) => parseInt(String(pen.fillStyle).slice(at, at + 2), 16) / 255)
    const tint = channels()
    pen.globalAlpha = 0.1
    pen.fillRect(0, 0, WIDTH, HEIGHT)
    for (const shape of shapes) draw(shape, tone('--globe-land'))

    const program = compile(gl)
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const [size, middle, radiusAt] = [uniform('size'), uniform('center'), uniform('radius')]
    const [time, pulse, target] = [uniform('time'), uniform('pulse'), uniform('target')]
    gl.uniform3fv(uniform('tint'), tint)
    pen.fillStyle = tone('--globe-river')
    gl.uniform3fv(uniform('river'), channels())
    pen.fillStyle = tone('--color-correct')
    gl.uniform3fv(uniform('win'), channels())
    gl.uniform1i(uniform('detail'), 1)
    function upload(image = flat) {
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, image)
      gl!.generateMipmap(gl!.TEXTURE_2D)
    }
    upload()
    function uploadDetail(relief?: HTMLImageElement) {
      gl!.activeTexture(gl!.TEXTURE1)
      upload(drawDetail(relief))
      gl!.activeTexture(gl!.TEXTURE0)
    }
    // Se a imagem falhar, o globo fica liso, mas com os rios.
    const relief = new Image()
    relief.onload = () => uploadDetail(relief)
    relief.onerror = () => uploadDetail()
    relief.src = reliefUrl

    /** Onde um lugar aparece: x e y em raios a partir do centro; `front` negativo é atrás. */
    function project([lng, lat]: [number, number]): Point {
      const [across, up, tilt] = [(lng - view.lng) * RAD, lat * RAD, view.lat * RAD]
      const deep = Math.cos(up) * Math.cos(across)
      return {
        x: Math.cos(up) * Math.sin(across),
        y: Math.sin(up) * Math.cos(tilt) - deep * Math.sin(tilt),
        front: Math.sin(up) * Math.sin(tilt) + deep * Math.cos(tilt),
      }
    }

    const started = performance.now()
    let before = started
    let frame = requestAnimationFrame(function step(now) {
      frame = requestAnimationFrame(step)
      const seconds = Math.min(0.05, (now - before) / 1000)
      before = now

      if (view.goal) {
        const part = still ? 1 : 1 - Math.exp(-3.5 * seconds)
        const away = turn(view.lng, view.goal[0])
        view.lng += away * part
        view.lat += (view.goal[1] - view.lat) * part
        if (Math.abs(away) < 0.05) view.goal = undefined
      } else if (!view.held) {
        view.lng += view.spin[0] * seconds
        view.lat += view.spin[1] * seconds
        // A volta lenta do começo não tem atrito; o embalo do arrasto, sim.
        if (Math.hypot(...view.spin) > 4.01) view.spin = view.spin.map((v) => v * Math.exp(-2.5 * seconds))
        else if (painted.current) view.spin = [0, 0]
      }
      view.lat = Math.max(-85, Math.min(85, view.lat))

      if (view.painting.length) {
        // A cor entra aos poucos: cada quadro soma uma camada.
        for (const job of view.painting) {
          job.left -= seconds
          const shape = shapes.find(({ name }) => name === job.mark.name)
          if (shape) draw(shape, job.mark.color, job.left > 0 && !still ? 0.12 : 1)
        }
        view.painting = view.painting.filter(({ left }) => left > 0 && !still)
        upload()
      }

      const density = Math.min(devicePixelRatio, 2)
      const [wide, high] = [element.clientWidth, element.clientHeight]
      if (element.width !== Math.round(wide * density) || element.height !== Math.round(high * density)) {
        element.width = Math.round(wide * density)
        element.height = Math.round(high * density)
        gl.viewport(0, 0, element.width, element.height)
      }
      const radius = Math.min(wide, high) * 0.46 * view.zoom
      gl.uniform2f(size, element.width, element.height)
      gl.uniform2f(middle, view.lng * RAD, view.lat * RAD)
      gl.uniform1f(radiusAt, radius * density)
      gl.uniform1f(time, still ? 0 : (now - started) / 1000)
      if (view.pulse >= 0) view.pulse = view.pulse > 3.9 ? -1 : view.pulse + seconds
      gl.uniform1f(pulse, still ? -1 : view.pulse)
      const points = view.stops.map(project)
      const last = points.at(-1)
      if (last) gl.uniform3f(target, last.x, last.y, last.front)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      if (pin.current && place.current) {
        const { x, y, front } = project(place.current)
        pin.current.style.transform = `translate(${wide / 2 + x * radius}px, ${high / 2 - y * radius}px)`
        pin.current.style.opacity = front > 0.1 ? '1' : '0'
      }
      view.grown = still ? 1 : Math.min(1, view.grown + seconds / 0.9)
      const arcs = points.slice(1).map((to, at) => arc(points[at], to, at === points.length - 2 ? view.grown : 1))
      route.current?.setAttribute('d', arcs.join(''))
      route.current?.setAttribute('transform', `translate(${wide / 2} ${high / 2}) scale(${radius})`)
    })

    // O React escuta a rodinha de forma passiva, e assim a página rolaria junto.
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      zoom(Math.exp(-event.deltaY / 600))
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      relief.onload = relief.onerror = null
      element.removeEventListener('wheel', wheel)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [shapes])

  useEffect(() => {
    if (!shapes || marks.length <= painted.current) return
    view.painting.push(...marks.slice(painted.current).map((mark) => ({ mark, left: 0.5 })))
    for (const { name, hit } of marks.slice(painted.current)) {
      const stop = shapes.find((shape) => shape.name === name)?.center
      if (stop) view.stops.push(stop)
      if (stop && hit) view.pulse = 0
    }
    view.grown = 0
    painted.current = marks.length
    // Sem ir até os polos, o mapa fica de pé na tela.
    view.goal = center ? [center[0], Math.max(-40, Math.min(40, center[1]))] : undefined
  }, [marks, shapes, center])

  const zoom = (times: number) => {
    view.zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom * times))
  }
  const rotate = (lng: number, lat: number) => {
    view.goal = undefined
    view.lng += lng
    view.lat += lat
  }

  function drag(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!view.held) return
    const { clientWidth, clientHeight } = event.currentTarget
    const degrees = 1 / (Math.min(clientWidth, clientHeight) * 0.46 * view.zoom * RAD)
    const [lng, lat] = [-event.movementX * degrees, event.movementY * degrees]
    rotate(lng, lat)
    // Média com o movimento anterior: um tranco no fim não vira um giro brusco.
    view.spin = [view.spin[0] * 0.7 + lng * 60 * 0.3, view.spin[1] * 0.7 + lat * 60 * 0.3]
  }

  function key(event: React.KeyboardEvent) {
    const step = 8 / view.zoom
    const action = {
      ArrowLeft: () => rotate(-step, 0),
      ArrowRight: () => rotate(step, 0),
      ArrowUp: () => rotate(0, step),
      ArrowDown: () => rotate(0, -step),
      '+': () => zoom(1.25),
      '-': () => zoom(0.8),
    }[event.key]
    if (!action) return
    event.preventDefault()
    view.spin = [0, 0]
    action()
  }

  if (failed)
    return (
      <div role="alert" className="grid place-content-center gap-3 rounded-card bg-elevated p-6 text-center">
        {failed}
        {!shapes && (
          <button className={ghost} onClick={load}>
            Tentar de novo
          </button>
        )}
      </div>
    )

  return (
    <div
      className={`relative h-80 animate-land overflow-hidden rounded-card bg-bg/60 sm:h-112 ${
        small ? 'lg:h-[max(20rem,calc(100vh-27rem))]' : 'lg:h-[min(38rem,calc(100vh-11rem))]'
      }`}
    >
      <canvas
        ref={canvas}
        role="application"
        tabIndex={0}
        aria-label="Globo. Setas giram, mais e menos aproximam e afastam."
        className="size-full cursor-grab touch-none rounded-card active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          view.held = true
          view.goal = undefined
          view.spin = [0, 0]
        }}
        onPointerMove={drag}
        onPointerUp={() => (view.held = false)}
        onPointerCancel={() => (view.held = false)}
        onKeyDown={key}
      />
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
        <path
          ref={route}
          fill="none"
          stroke="var(--color-text)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeOpacity={0.75}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {last && center && (
        <div ref={pin} className="pointer-events-none absolute top-0 left-0 transition-opacity">
          <div key={last.name} className="absolute bottom-0 flex w-60 -translate-x-1/2 animate-land flex-col items-center">
            <span className="rounded-pill bg-bg px-3 py-1 text-sm font-semibold shadow-[0_6px_18px_-6px_var(--shade)]">
              {last.name}
            </span>
            <span className="h-5 w-0.5 bg-text" />
            <span className="-mb-1.5 size-3 rounded-full border-2 border-text" style={{ background: last.color }} />
          </div>
        </div>
      )}
      <div className="absolute right-3 bottom-3 flex gap-2">
        <button type="button" className={`${ghost} size-10 p-0!`} aria-label="Afastar" onClick={() => zoom(0.75)}>
          −
        </button>
        <button type="button" className={`${ghost} size-10 p-0!`} aria-label="Aproximar" onClick={() => zoom(1.33)}>
          +
        </button>
      </div>
    </div>
  )
}
