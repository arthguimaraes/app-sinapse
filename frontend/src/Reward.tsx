import { useEffect, useState } from 'react'
import type { Profile } from './api'
import { burst, useCount } from './motion'
import { play } from './sound'
import { button } from './styles'

/** Recompensa: o XP ganho, ao voltar do relógio, ou, em tela cheia, o nível novo. */
export default function Reward({ before, after }: { before: Profile; after: Profile }) {
  const [open, setOpen] = useState(true)
  const count = useCount(before.xp, after.xp)
  const leveled = after.level > before.level
  useEffect(() => {
    if (leveled) {
      play('level')
      burst('ingles', 90)
    } else {
      const timer = setTimeout(() => setOpen(false), 5000)
      return () => clearTimeout(timer)
    }
  }, [leveled])
  if (!open) return null

  if (!leveled)
    return (
      <p
        role="status"
        className="panel fixed bottom-6 left-1/2 z-20 animate-land rounded-pill px-6 py-3 font-medium [translate:-50%]"
      >
        <b className="text-correct">+{after.xp - before.xp} XP</b>, total de <span ref={count}>{after.xp}</span>
      </p>
    )
  return (
    <dialog
      ref={(dialog) => dialog?.showModal?.()}
      aria-labelledby="level-title"
      onClose={() => setOpen(false)}
      // Aberto sobre o resumo: o Esc fecha só ele.
      onKeyDown={(event) => event.stopPropagation()}
      className="panel m-auto animate-land rounded-stage p-10 text-center text-text backdrop:bg-black/70"
    >
      <p className="mx-auto grid size-36 place-items-center rounded-full border-4 border-ingles font-display text-hero font-bold text-ingles shadow-[0_0_80px_-10px_var(--color-ingles)]">
        {after.level}
      </p>
      <h2 id="level-title" className="mt-6 font-display text-4xl font-bold">
        Nível {after.level}
      </h2>
      <p className="mt-2 mb-6 text-text-muted">
        Você tem <span ref={count}>{after.xp}</span> XP. O próximo nível vem com {after.next_level_xp}.
      </p>
      <form method="dialog">
        <button className={button} autoFocus>
          Continuar
        </button>
      </form>
    </dialog>
  )
}
