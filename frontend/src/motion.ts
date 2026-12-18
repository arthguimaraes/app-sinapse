import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

const still = () =>
  !Element.prototype.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Troca de tela: o elemento clicado cresce até virar a próxima. Sem suporte, troca direto. */
export function morph(update: () => void, from?: HTMLElement) {
  if (!document.startViewTransition) return update()
  if (from) from.style.viewTransitionName = 'stage'
  // Com a janela escondida, o navegador troca a tela e só recusa a animação.
  document.startViewTransition(() => flushSync(update)).ready.catch(() => {})
}

/** Cartão inclina na direção do ponteiro. */
export function tilt(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || still()) return
  const card = event.currentTarget
  const box = card.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width - 0.5
  const y = (event.clientY - box.top) / box.height - 0.5
  card.style.transition = 'transform 120ms ease-out'
  card.style.transform = `perspective(700px) rotateX(${-7 * y}deg) rotateY(${7 * x}deg) translateY(-3px)`
}
export const untilt = (event: React.PointerEvent<HTMLElement>) => {
  // Volta devagar, passando um pouco do ponto, em vez de saltar para a posição inicial.
  event.currentTarget.style.transition = 'transform 700ms cubic-bezier(.34,1.4,.5,1)'
  // Mesmas funções do tilt, zeradas: assim o navegador anima o caminho em vez de pular.
  event.currentTarget.style.transform = 'perspective(700px) rotateX(0deg) rotateY(0deg) translateY(0px)'
}

const GLYPHS: Record<string, string> = {
  geografia: '▲◆●',
  matematica: '+−×÷=π',
  quimica: '⬡⬢',
  ingles: 'ABCXYZ',
  portugues: 'ãçéôú',
  historia: 'IVXLCM',
  ciencias: '★✦',
  computacao: '01{}',
}

/** Acerto: faíscas e símbolos na cor da matéria, saindo do ponto dado. */
export function burst(subject: string, amount = 36, x = innerWidth / 2, y = innerHeight * 0.4) {
  if (still()) return
  const colors = [`var(--color-${subject})`, 'var(--color-correct)', 'var(--color-present)', 'var(--color-text)']
  for (let index = 0; index < amount; index++) {
    const spark = document.createElement('i')
    const size = 5 + Math.random() * 7
    spark.style.cssText = `position:fixed;z-index:50;pointer-events:none;left:${x}px;top:${y}px;width:${size}px;height:${
      index % 3 ? size : size * 3
    }px;border-radius:${index % 3 ? 2 : 9}px;background:${colors[index % colors.length]}`
    if (index % 3 === 1) {
      spark.textContent = GLYPHS[subject][Math.floor(Math.random() * GLYPHS[subject].length)]
      spark.style.cssText += `;background:none;width:auto;height:auto;color:${colors[index % colors.length]};font:700 ${size * 2.6}px var(--font-display)`
      spark.ariaHidden = 'true'
    }
    document.body.append(spark)
    const angle = Math.random() * 2 * Math.PI
    const reach = 120 + Math.random() * 300
    const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach * 0.8]
    spark.animate(
      [
        { transform: 'translate(0, 0) scale(0.4)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy - 60}px) rotate(${angle * 120}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx * 1.15}px, ${dy + 160}px) rotate(${angle * 240}deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 700, easing: 'cubic-bezier(0.15, 0.8, 0.4, 1)' },
    ).onfinish = () => spark.remove()
  }
}

/** Número que sobe de `from` até `to`. O texto final já está na tela desde o começo. */
export function useCount(from: number, to: number) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (still() || from === to) return
    const text = ref.current!.firstChild!
    const start = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, Math.max(0, (now - start) / 900))
      text.nodeValue = String(Math.round(from + (to - from) * (1 - (1 - part) ** 3)))
      if (part < 1) frame = requestAnimationFrame(step)
    })
    return () => {
      cancelAnimationFrame(frame)
      text.nodeValue = String(to)
    }
  }, [from, to])
  return ref
}
