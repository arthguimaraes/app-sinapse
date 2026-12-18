import { useEffect, useRef } from 'react'

/** Clima do fundo: a sequência de acertos acelera e acende; o erro sacode. */
const mood = { heat: 0, shakeAt: -1e9 }
export function feel(hit: boolean, streak: number) {
  if (hit) mood.heat = Math.min(streak, 6)
  else {
    mood.heat = 0
    mood.shakeAt = performance.now()
  }
}

type Point = { x: number; y: number }
type Draw = (c: CanvasRenderingContext2D, t: number, mouse: Point) => void
type Make = (w: number, h: number) => Draw

/** Aleatório com semente: o desenho não pula quando a janela muda de tamanho. */
function seeded(seed = 11) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
/** Opacidade que cresce com a sequência de acertos. */
const alpha = (c: CanvasRenderingContext2D, value: number) =>
  (c.globalAlpha = Math.max(0, Math.min(1, value * (1 + mood.heat * 0.15))))
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}

/** Curvas de nível ondulando e cidades piscando. */
const geografia: Make = (w, h) => {
  const r = seeded()
  const cities = Array.from({ length: 45 }, () => ({ x: r() * w, y: r() * h, phase: r() * 9 }))
  return (c, t) => {
    for (let k = 0; k < 16; k++) {
      const base = (h * (k + 0.5)) / 16
      alpha(c, 0.1 + 0.08 * Math.sin(k + t * 0.3))
      c.beginPath()
      for (let x = -20; x <= w + 20; x += 20)
        c.lineTo(x, base + 22 * Math.sin(x / 190 + t * 0.35 + k * 0.7) + 9 * Math.sin(x / 60 - t * 0.2 + k * 1.3))
      c.stroke()
    }
    for (const city of cities) {
      const glow = Math.max(0, Math.sin(t * 1.2 + city.phase)) ** 6
      alpha(c, 0.15 + 0.7 * glow)
      dot(c, city.x, city.y, 2 + glow * 2)
      alpha(c, 0.25 * glow)
      dot(c, city.x, city.y, 6 + glow * 14)
    }
  }
}

/** Duas linhas do tempo passando, com datas que acendem e apagam. */
const historia: Make = (w, h) => {
  const r = seeded()
  const years = Array.from({ length: 60 }, () => String(Math.round(-800 + r() * 2800)).replace('-', '') + (r() < 0.25 ? ' a.C.' : ''))
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI']
  const line = (t: number, y: number, gap: number, speed: number, labels: string[], c: CanvasRenderingContext2D, size: number) => {
    alpha(c, 0.18)
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(w, y)
    c.stroke()
    const run = t * speed
    const first = Math.floor(run / gap)
    c.font = `${size}px 'JetBrains Mono Variable', monospace`
    c.textAlign = 'center'
    for (let i = first - 1; i < first + w / gap + 2; i++) {
      const x = i * gap - run
      const index = ((i % labels.length) + labels.length) % labels.length
      alpha(c, 0.25)
      c.fillRect(x - 1, y - 8, 2, 16)
      alpha(c, 0.08 + 0.4 * Math.max(0, Math.sin(t * 0.7 + i * 1.7)) ** 2)
      c.fillText(labels[index], x, y - 18)
    }
  }
  return (c, t) => {
    line(t, h * 0.68, 160, 26, years, c, 15)
    line(t, h * 0.3, 220, -14, roman, c, 20)
  }
}

/** Estrelas que seguem o mouse em camadas e órbitas girando. */
const ciencias: Make = (w, h) => {
  const r = seeded()
  const stars = Array.from({ length: 240 }, () => ({ x: r() * w, y: r() * h, z: 0.2 + r(), phase: r() * 9 }))
  const orbits = [90, 150, 230, 320].map((radius, i) => ({ radius, speed: 0.5 / (i + 1), phase: r() * 7 }))
  return (c, t, mouse) => {
    const [dx, dy] = [(mouse.x - w / 2) * 0.03, (mouse.y - h / 2) * 0.03]
    for (const star of stars) {
      alpha(c, (0.25 + 0.5 * Math.abs(Math.sin(t * star.z + star.phase))) * star.z * 0.8)
      dot(c, star.x - dx * star.z, star.y - dy * star.z, star.z * 1.3)
    }
    const [cx, cy] = [w * 0.8 - dx * 2, h * 0.25 - dy * 2]
    alpha(c, 0.5)
    dot(c, cx, cy, 10)
    for (const orbit of orbits) {
      alpha(c, 0.15)
      c.beginPath()
      c.ellipse(cx, cy, orbit.radius, orbit.radius * 0.38, -0.35, 0, 7)
      c.stroke()
      const angle = t * orbit.speed + orbit.phase
      const [ox, oy] = [Math.cos(angle) * orbit.radius, Math.sin(angle) * orbit.radius * 0.38]
      alpha(c, 0.7)
      dot(c, cx + ox * Math.cos(-0.35) - oy * Math.sin(-0.35), cy + ox * Math.sin(-0.35) + oy * Math.cos(-0.35), 4)
    }
  }
}

/** Colmeia de hexágonos acendendo em reação em cadeia, e bolhas subindo. */
const quimica: Make = (w, h) => {
  const r = seeded()
  const size = 34
  const [dx, dy] = [size * Math.sqrt(3), size * 1.5]
  const cols = Math.ceil(w / dx) + 1
  const rows = Math.ceil(h / dy) + 1
  const energy = new Float32Array(cols * rows)
  const fired = new Uint8Array(cols * rows)
  let queue: { i: number; at: number }[] = []
  let lastSeed = 0
  const bubbles = Array.from({ length: 34 }, () => ({ x: r() * w, y: r() * h, r: 2 + r() * 6, speed: 15 + r() * 30 }))
  let last = 0
  return (c, t) => {
    const step = Math.min(0.1, t - last)
    last = t
    if (t - lastSeed > 1.6) {
      lastSeed = t
      queue.push({ i: Math.floor(r() * energy.length), at: t })
    }
    queue = queue.filter(({ i, at }) => {
      if (at > t) return true
      if (fired[i]) return false
      energy[i] = 1
      fired[i] = 1
      const [col, row] = [i % cols, Math.floor(i / cols)]
      const side = row % 2
      for (const [ncol, nrow] of [[col - 1, row], [col + 1, row], [col - 1 + side, row - 1], [col + side, row - 1], [col - 1 + side, row + 1], [col + side, row + 1]])
        if (ncol >= 0 && ncol < cols && nrow >= 0 && nrow < rows && r() < 0.36) queue.push({ i: nrow * cols + ncol, at: t + 0.12 })
      return false
    })
    for (let i = 0; i < energy.length; i++) {
      energy[i] *= 1 - step * 1.4
      if (energy[i] < 0.03) fired[i] = 0
      const x = (i % cols) * dx + ((Math.floor(i / cols) % 2) * dx) / 2
      const y = Math.floor(i / cols) * dy
      c.beginPath()
      for (let k = 0; k < 6; k++) c.lineTo(x + size * Math.cos(Math.PI / 6 + (k * Math.PI) / 3), y + size * Math.sin(Math.PI / 6 + (k * Math.PI) / 3))
      c.closePath()
      alpha(c, 0.07 + energy[i] * 0.5)
      c.stroke()
      if (energy[i] > 0.05) {
        alpha(c, energy[i] * 0.16)
        c.fill()
      }
    }
    for (const bubble of bubbles) {
      bubble.y -= bubble.speed * step
      if (bubble.y < -10) bubble.y = h + 10
      alpha(c, 0.25)
      c.beginPath()
      c.arc(bubble.x + Math.sin(t + bubble.r) * 8, bubble.y, bubble.r, 0, 7)
      c.stroke()
    }
  }
}

/** Papel milimetrado com gráficos de funções se desenhando. */
const matematica: Make = (w, h) => {
  const curves = [Math.sin, (x: number) => (x * x) / 6 - 2, (x: number) => (x * x * x) / 40, (x: number) => Math.sin(x) * x * 0.5, (x: number) => 2 * Math.cos(x * 0.7) + Math.sin(x * 2) * 0.5, (x: number) => 3 / (1 + Math.exp(-x)) - 1.5]
  return (c, t) => {
    const unit = Math.min(w, h) / 12
    alpha(c, 0.06)
    for (let x = (w / 2) % (unit / 2); x < w; x += unit / 2) c.fillRect(x, 0, 1, h)
    for (let y = (h / 2) % (unit / 2); y < h; y += unit / 2) c.fillRect(0, y, w, 1)
    alpha(c, 0.2)
    c.fillRect(0, h / 2, w, 1)
    c.fillRect(w / 2, 0, 1, h)
    for (const lane of [0, 1]) {
      const time = t + lane * 3.5
      const cycle = Math.floor(time / 7)
      const part = (time % 7) / 7
      const f = curves[(cycle * 2 + lane) % curves.length]
      alpha(c, 0.45 * Math.min(1, (1 - part) * 5))
      c.lineWidth = 2
      c.beginPath()
      for (let x = 0; x <= w * Math.min(1, part * 1.6); x += 6) c.lineTo(x, h / 2 - f((x - w / 2) / unit) * unit)
      c.stroke()
      c.lineWidth = 1
    }
  }
}

/** Placa de circuito com pulsos correndo nas trilhas e um cursor piscando. */
const computacao: Make = (w, h) => {
  const r = seeded()
  const grid = 40
  const traces = Array.from({ length: 30 }, () => {
    let [x, y] = [Math.round((r() * w) / grid) * grid, Math.round((r() * h) / grid) * grid]
    const points = [{ x, y }]
    for (let k = 0; k < 5; k++) {
      const reach = (1 + Math.floor(r() * 5)) * grid * (r() < 0.5 ? -1 : 1)
      if (k % 2) y += reach
      else x += reach
      points.push({ x, y })
    }
    const length = points.slice(1).reduce((sum, p, i) => sum + Math.abs(p.x - points[i].x) + Math.abs(p.y - points[i].y), 0)
    return { points, length, phase: r() * length }
  })
  return (c, t) => {
    for (const trace of traces) {
      alpha(c, 0.14)
      c.beginPath()
      for (const p of trace.points) c.lineTo(p.x, p.y)
      c.stroke()
      for (const p of [trace.points[0], trace.points.at(-1)!]) dot(c, p.x, p.y, 3)
      let left = (t * 110 + trace.phase) % trace.length
      for (let i = 1; i < trace.points.length; i++) {
        const [a, b] = [trace.points[i - 1], trace.points[i]]
        const piece = Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
        if (left <= piece) {
          const k = left / piece
          alpha(c, 0.9)
          dot(c, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 2.5)
          alpha(c, 0.2)
          dot(c, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 9)
          break
        }
        left -= piece
      }
    }
    alpha(c, 0.4)
    c.font = "22px 'JetBrains Mono Variable', monospace"
    c.textAlign = 'left'
    c.fillText('>', 32, h - 40)
    if (t % 1.1 < 0.6) c.fillRect(54, h - 58, 12, 22)
  }
}

/** Letras caindo devagar; de vez em quando uma palavra se monta. */
const letters =
  (alphabet: string, words: string[]): Make =>
  (w, h) => {
    const r = seeded()
    const drops = Array.from({ length: 70 }, () => ({ x: r() * w, y: r() * h, speed: 12 + r() * 30, char: alphabet[Math.floor(r() * alphabet.length)], size: 14 + r() * 22 }))
    let last = 0
    return (c, t) => {
      const step = Math.min(0.1, t - last)
      last = t
      c.textAlign = 'center'
      for (const drop of drops) {
        drop.y += drop.speed * step
        if (drop.y > h + 30) Object.assign(drop, { y: -30, x: r() * w })
        alpha(c, 0.18)
        c.font = `${drop.size}px 'Space Grotesk Variable', sans-serif`
        c.fillText(drop.char, drop.x, drop.y)
      }
      const round = Math.floor(t / 6)
      const pick = seeded(round + 3)
      const word = words[Math.floor(pick() * words.length)]
      const [x, y] = [w * (0.2 + pick() * 0.6), h * (0.2 + pick() * 0.6)]
      const shown = Math.min(word.length, Math.floor(((t % 6) / 0.14)))
      c.font = "700 54px 'Space Grotesk Variable', sans-serif"
      alpha(c, 0.32 * Math.min(1, (6 - (t % 6)) / 1.2))
      for (let i = 0; i < shown; i++) c.fillText(word[i], x + (i - word.length / 2) * 34, y)
    }
  }

/** A rede de sinapses: nós puxados pelo mouse, sinais correndo nas ligações. */
const rede: Make = (w, h) => {
  const r = seeded()
  const nodes = Array.from({ length: Math.round((w * h) / 42000) + 8 }, () => ({ x: r() * w, y: r() * h, phase: r() * 9 }))
  const links = nodes.flatMap((a, i) =>
    nodes
      .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y) }))
      .filter(({ j }) => j > i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2)
      .map(({ j }) => ({ a: i, b: j, phase: r() })),
  )
  return (c, t, mouse) => {
    const spots = nodes.map((node) => {
      const [x, y] = [node.x + Math.sin(t * 0.4 + node.phase) * 10, node.y + Math.cos(t * 0.3 + node.phase) * 10]
      const pull = Math.max(0, 1 - Math.hypot(mouse.x - x, mouse.y - y) / 260) * 0.25
      return { x: x + (mouse.x - x) * pull, y: y + (mouse.y - y) * pull, near: pull }
    })
    for (const link of links) {
      const [a, b] = [spots[link.a], spots[link.b]]
      alpha(c, 0.12 + (a.near + b.near) * 1.2)
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.stroke()
      const k = (t * 0.22 + link.phase) % 1
      alpha(c, 0.8)
      dot(c, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 2)
    }
    for (const spot of spots) {
      alpha(c, 0.35 + spot.near * 2)
      dot(c, spot.x, spot.y, 4 + spot.near * 12)
    }
  }
}

const SCENES: Record<string, Make> = {
  geografia,
  historia,
  ciencias,
  quimica,
  matematica,
  computacao,
  portugues: letters('ABCDEFGHIJLMNOPQRSTUVXZÃÇÉÔÚ', ['sinapse', 'palavra', 'verbo', 'poesia', 'acento', 'leitura', 'memória', 'sílaba', 'crônica']),
  ingles: letters('ABCDEFGHIJKLMNOPQRSTUVWXYZ', ['brain', 'learn', 'word', 'spell', 'story', 'light', 'focus', 'think', 'voice']),
  rede,
}

/** Fundo animado da matéria, desenhado num canvas atrás de tudo. */
export default function Backdrop({ subject }: { subject: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const c = navigator.userAgent.includes('jsdom') ? null : canvas.getContext('2d')
    if (!c) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const mouse = { x: innerWidth / 2, y: innerHeight / 2 }
    const onMove = (event: PointerEvent) => Object.assign(mouse, { x: event.clientX, y: event.clientY })
    let draw: Draw
    let size = ''
    let clock = 3
    let before = performance.now()
    let frame = 0
    function render(now: number) {
      const box = `${innerWidth}x${innerHeight}`
      if (box !== size) {
        size = box
        canvas.width = innerWidth * devicePixelRatio
        canvas.height = innerHeight * devicePixelRatio
        draw = (SCENES[subject] ?? rede)(innerWidth, innerHeight)
      }
      // A sequência de acertos acelera o fundo.
      clock += (Math.min(100, now - before) / 1000) * (1 + mood.heat * 0.3)
      before = now
      c!.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      c!.clearRect(0, 0, innerWidth, innerHeight)
      const shake = 1 - (now - mood.shakeAt) / 450
      if (shake > 0) c!.translate((Math.random() - 0.5) * 16 * shake, (Math.random() - 0.5) * 16 * shake)
      c!.fillStyle = c!.strokeStyle = getComputedStyle(canvas).color
      draw(c!, clock, mouse)
      if (!still) frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    const onResize = () => still && requestAnimationFrame(render)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)
    }
  }, [subject])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full text-subject" />
}
