import { motion } from 'motion/react'

/** Barra da janela: arrasta a janela; os botões de minimizar, maximizar e fechar o Windows desenha à direita. */
export default function TitleBar() {
  if (!document.documentElement.classList.contains('in-app')) return null
  return (
    <header className="title-bar fixed inset-x-0 top-0 z-50 flex h-(--bar) items-center gap-2.5 bg-bg/90 pl-4 backdrop-blur-xl select-none">
      <motion.span
        aria-hidden
        className="grid size-5 place-items-center rounded-md bg-accent font-display text-xs font-bold text-(--on-subject) italic"
        initial={{ rotate: -90, scale: 0 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.2 }}
      >
        S
      </motion.span>
      <span className="font-display text-sm font-semibold tracking-wide text-text italic">Sinapse</span>
      {/* Linha de luz que corre pela borda de baixo. */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-px overflow-hidden bg-border">
        <motion.span
          className="absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-accent to-transparent"
          animate={{ x: ['-100%', '400%'] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', repeatDelay: 2 }}
        />
      </span>
    </header>
  )
}
