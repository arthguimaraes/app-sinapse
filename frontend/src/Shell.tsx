import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import type { Profile } from './api'
import { useClickBurst } from './fx'
import GameIcon from './GameIcon'
import { SoundButton } from './sound'

export type Tab = 'inicio' | 'jogos' | 'curiosidades' | 'perfil'

const ICONS: Record<Exclude<Tab, 'perfil' | 'curiosidades'>, ReactNode> = {
  inicio: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  jogos: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
}

/** Casca das abas: dock flutuante à esquerda no computador e barra embaixo no celular. */
export default function Shell({ tab, onTab, profile, children }: { tab: Tab; onTab: (tab: Tab) => void; profile?: Profile; children: ReactNode }) {
  useClickBurst()
  const items: [Tab, string, ReactNode][] = [
    ['inicio', 'Início', <svg key="i" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">{ICONS.inicio}</svg>],
    ['jogos', 'Jogos', <svg key="j" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">{ICONS.jogos}</svg>],
    ['curiosidades', 'Curiosidades', <GameIcon key="c" type="curiosidade" className="size-6" />],
    [
      'perfil',
      'Perfil',
      <span key="p" className="grid size-7 place-items-center rounded-full bg-accent font-display text-sm font-bold text-(--on-subject)">
        {profile ? profile.avatar || profile.name[0] : '·'}
      </span>,
    ],
  ]
  return (
    <>
      <nav
        aria-label="Seções"
        className="fixed z-40 flex items-center gap-1 border border-border bg-surface/75 p-2 shadow-[0_20px_60px_-20px_#000] backdrop-blur-xl max-lg:inset-x-3 max-lg:bottom-3 max-lg:justify-around max-lg:rounded-2xl lg:top-1/2 lg:left-5 lg:-translate-y-1/2 lg:flex-col lg:rounded-[22px]"
      >
        <span aria-hidden className="mb-2 hidden font-display text-xl font-bold text-accent italic lg:block">S</span>
        {items.map(([id, label, icon]) => (
          <motion.button
            key={id}
            aria-label={label}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => onTab(id)}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.9 }}
            className={`group relative grid size-14 cursor-pointer place-items-center rounded-2xl transition-colors max-lg:size-12 ${tab === id ? 'text-(--on-subject)' : 'text-text-muted hover:text-text'}`}
          >
            {tab === id && (
              <motion.span
                layoutId="dock-active"
                className="absolute inset-0 rounded-2xl bg-accent shadow-[0_0_30px_-4px_var(--color-accent)]"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative">{icon}</span>
            <span aria-hidden className="pointer-events-none absolute left-full ml-4 -translate-x-2 rounded-md border border-border bg-elevated px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-text opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 max-lg:hidden">
              {label}
            </span>
          </motion.button>
        ))}
        <span aria-hidden className="mx-auto my-1 hidden h-px w-8 bg-border lg:block" />
        <div className="max-lg:hidden">
          <SoundButton />
        </div>
      </nav>
      <div className="relative z-10 pb-28 lg:pb-0 lg:pl-28">{children}</div>
    </>
  )
}
