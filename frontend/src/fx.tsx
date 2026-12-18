import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { type ComponentProps, Fragment, type ReactNode, useEffect, useRef } from 'react'

export const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const finePointer = () => window.matchMedia?.('(pointer: fine)').matches

/** Guarda a posição do ponteiro no elemento (--mx, --my) para o holofote e a borda acesa do CSS. */
export function spot(event: React.PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`)
}

/** Botão magnético: escorrega na direção do ponteiro e volta com mola ao sair. */
export function Magnetic({ children, strength = 0.35, ...props }: ComponentProps<typeof motion.button> & { strength?: number }) {
  const x = useSpring(0, { stiffness: 260, damping: 18 })
  const y = useSpring(0, { stiffness: 260, damping: 18 })
  return (
    <motion.button
      {...props}
      style={{ ...props.style, x, y }}
      whileTap={{ scale: 0.94 }}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || still()) return
        const box = event.currentTarget.getBoundingClientRect()
        x.set((event.clientX - box.left - box.width / 2) * strength)
        y.set((event.clientY - box.top - box.height / 2) * strength)
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      {children as ReactNode}
    </motion.button>
  )
}

/** Cartão 3D: inclina com o ponteiro, com mola, e acende o holofote. */
export function Tilt({ children, max = 10, ...props }: ComponentProps<typeof motion.button> & { max?: number }) {
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  // Mola macia: ao sair, o cartão volta devagar e balança de leve, sem saltar.
  const soft = { stiffness: 90, damping: 14, mass: 0.9 }
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), soft)
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), soft)
  return (
    <motion.button
      {...props}
      style={{ ...props.style, rotateX, rotateY, transformPerspective: 900 }}
      whileHover={{ y: -6, scale: 1.02 }}
      whileTap={{ scale: 0.96, y: 0 }}
      transition={{ type: 'spring', stiffness: 160, damping: 18 }}
      onPointerMove={(event) => {
        spot(event)
        if (event.pointerType !== 'mouse' || still()) return
        const box = event.currentTarget.getBoundingClientRect()
        px.set((event.clientX - box.left) / box.width)
        py.set((event.clientY - box.top) / box.height)
      }}
      onPointerLeave={() => {
        px.set(0.5)
        py.set(0.5)
      }}
    >
      {children as ReactNode}
    </motion.button>
  )
}

/** Clique: um anel e faíscas saem do ponto clicado, na cor da matéria do elemento. */
export function useClickBurst() {
  useEffect(() => {
    function onDown(event: PointerEvent) {
      const target = (event.target as Element).closest?.('.burst, .game-card')
      if (!target || still()) return
      const color = getComputedStyle(target).getPropertyValue('--subject').trim() || '#f0c060'
      const ring = document.createElement('i')
      ring.ariaHidden = 'true'
      ring.style.cssText = `position:fixed;z-index:60;pointer-events:none;left:${event.clientX - 20}px;top:${event.clientY - 20}px;width:40px;height:40px;border-radius:50%;border:2px solid ${color};box-shadow:0 0 18px ${color}`
      document.body.append(ring)
      ring.animate([{ transform: 'scale(0.2)', opacity: 1 }, { transform: 'scale(2.2)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => ring.remove()
      for (let index = 0; index < 8; index++) {
        const dot = document.createElement('i')
        dot.ariaHidden = 'true'
        dot.style.cssText = `position:fixed;z-index:60;pointer-events:none;left:${event.clientX - 2}px;top:${event.clientY - 2}px;width:4px;height:4px;border-radius:50%;background:${color}`
        document.body.append(dot)
        const angle = (index / 8) * Math.PI * 2 + Math.random() * 0.4
        const reach = 26 + Math.random() * 22
        dot.animate(
          [{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(angle) * reach}px,${Math.sin(angle) * reach}px) scale(.3)`, opacity: 0 }],
          { duration: 480 + Math.random() * 200, easing: 'cubic-bezier(.2,.8,.3,1)' },
        ).onfinish = () => dot.remove()
      }
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])
}

/** Título que entra letra por letra, subindo de trás de uma máscara. */
export function Reveal({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  let index = 0
  return (
    <span aria-label={text} className={className}>
      {/* Cada palavra fica inteira numa linha: a quebra só acontece entre palavras. */}
      {text.split(' ').map((word, w) => (
        <Fragment key={w}>
        <span aria-hidden className="inline-block whitespace-nowrap">
          {[...word].map((char) => (
            <span key={index} className="inline-block pb-[0.14em] align-bottom [clip-path:inset(-0.5em_-0.4em_0_-0.4em)]">
              <motion.span
                className="inline-block"
                initial={{ y: '110%', rotate: 8 }}
                animate={{ y: 0, rotate: 0 }}
                transition={{ delay: delay + index++ * 0.035, type: 'spring', stiffness: 220, damping: 20 }}
              >
                {char}
              </motion.span>
            </span>
          ))}
        </span>{' '}
        </Fragment>
      ))}
    </span>
  )
}

/** Número que sobe até o valor quando aparece. */
export function Count({ to, from = 0 }: { to: number; from?: number }) {
  const value = useSpring(from, { stiffness: 60, damping: 18 })
  const text = useTransform(value, (v) => Math.round(v).toLocaleString('pt-BR'))
  useEffect(() => value.set(to), [to, value])
  return <motion.span>{still() ? to.toLocaleString('pt-BR') : text}</motion.span>
}
