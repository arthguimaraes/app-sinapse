import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { Mode } from './api'
import { Reveal, Tilt } from './fx'
import GameIcon from './GameIcon'
import { GAMES } from './games'
import { SUBJECTS, tint } from './styles'

const ALL = Object.entries(GAMES).flatMap(([subject, games]) => games.map((game) => ({ ...game, subject })))

/** Aba Jogos: todos os jogos num catálogo, com filtro por matéria e cartões 3D. */
export default function Catalog({ play }: { play: (mode: Mode, from?: HTMLElement) => void }) {
  const [subject, setSubject] = useState('')
  const shown = ALL.filter((game) => !subject || game.subject === subject)
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 p-4 sm:p-8" style={tint(subject || undefined)}>
      <header className="flex flex-col gap-4">
        <h1 className="font-display text-hero leading-[0.9] font-semibold">
          <Reveal text="Escolha o desafio" />
        </h1>
        <p className="text-lg text-text-muted">{ALL.length} jogos em 8 matérias.</p>
      </header>

      <div role="group" aria-label="Filtrar por matéria" className="flex flex-wrap gap-2">
        {['', ...Object.keys(GAMES)].map((key) => (
          <motion.button
            key={key || 'todas'}
            whileTap={{ scale: 0.92 }}
            aria-pressed={subject === key}
            onClick={() => setSubject(key)}
            style={tint(key || undefined)}
            className={`relative cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition-colors ${subject === key ? 'text-(--on-subject)' : 'text-text-muted hover:text-subject'}`}
          >
            {subject === key && (
              <motion.span layoutId="chip" className="absolute inset-0 rounded-full bg-subject" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
            )}
            <span className="relative">{key ? SUBJECTS[key] : 'Todas'}</span>
          </motion.button>
        ))}
      </div>

      <motion.ul layout className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {shown.map((game, index) => (
            <motion.li
              key={game.type}
              layout
              initial={{ opacity: 0, scale: 0.8, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0, transition: { delay: Math.min(index, 12) * 0.03, type: 'spring', stiffness: 220, damping: 22 } }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.18 } }}
            >
              <Tilt
                aria-label={`${game.name} ${game.about}`}
                style={tint(game.subject)}
                className="game-card group relative flex h-full w-full cursor-pointer flex-col items-start gap-4 overflow-hidden rounded-[20px] border border-border bg-surface p-5 text-left"
                onClick={(event) => play({ game_type: game.type }, event.currentTarget)}
              >
                <span aria-hidden className="absolute -top-12 -right-12 size-40 rounded-full bg-subject/10 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:bg-subject/25" />
                <span className="text-sm font-semibold text-subject">{SUBJECTS[game.subject]}</span>
                <span className="relative grid size-20 place-items-center rounded-2xl border border-subject/25 bg-subject/8 text-subject transition-transform duration-500 [transform:translateZ(30px)] group-hover:-translate-y-1 group-hover:rotate-[-6deg]">
                  <GameIcon type={game.type} className="size-12" />
                </span>
                <span className="relative [transform:translateZ(20px)]">
                  <span className="block font-display text-xl leading-tight font-semibold">{game.name}</span>
                  <span className="mt-1 block text-sm leading-snug text-text-muted">{game.about}</span>
                </span>
              </Tilt>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      <details className="pb-6 text-sm text-text-muted">
        <summary className="cursor-pointer">Sobre os dados</summary>
        <p className="mt-2 max-w-prose">
          Países, fronteiras e bandeiras: world-countries, de Mohammed Le Doze
          (github.com/mledoze/countries), sob a licença ODbL 1.0. A base derivada usada neste app
          segue a mesma licença. Contornos, mapa, relevo e rios: Natural Earth (domínio público). Capitais,
          população e eventos históricos: Wikidata (CC0). Nomes em português: Unicode CLDR
          (Unicode License v3). Elementos: PubChem. Astros: NASA/JPL. Seres vivos: GBIF (CC BY
          4.0) e Wikidata. Palavras: fserb/pt-br, copyright 2021 Fernando Serboncini (licença
          MIT). Inglês: FreeDict eng-por (GPL 2 ou posterior), FrequencyWords, de Hermit Dave (CC
          BY-SA 4.0), e dwyl/english-words (Unlicense). Textos do Aprender conteúdo: Wikipédia e
          Wikcionário em português, adaptados sob a CC BY-SA 4.0.
        </p>
      </details>
    </main>
  )
}
