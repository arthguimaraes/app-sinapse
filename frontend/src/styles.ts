import type { CSSProperties } from 'react'

const press =
  'cursor-pointer rounded-pill font-semibold transition-transform duration-(--duration-fast) ease-out disabled:cursor-default disabled:opacity-50 motion-safe:enabled:hover:-translate-y-0.5 motion-safe:enabled:active:translate-y-1'

/** Botão principal: bloco de latão (ou da matéria) com base grossa. */
export const button = `burst ${press} bg-subject px-6 py-3 font-bold text-base text-(--on-subject) shadow-[inset_0_1px_0_rgb(255_255_255/45%),0_4px_0_color-mix(in_srgb,var(--subject)_45%,#000),0_14px_28px_-12px_var(--subject)] motion-safe:enabled:active:shadow-[inset_0_1px_0_rgb(255_255_255/45%),0_1px_0_color-mix(in_srgb,var(--subject)_45%,#000)]`

export const ghost = `${press} border border-border bg-elevated/70 px-4 py-2 text-sm font-semibold backdrop-blur-sm enabled:hover:border-subject enabled:hover:text-subject`

/** Superfície secundária: sem moldura dupla nem holofote, só a borda acende no hover. */
export const quiet = 'rounded-2xl border border-border bg-surface/70 transition-colors'

export const input =
  'w-full rounded-card border border-border bg-bg px-4 py-3 text-xl transition-colors placeholder:text-text-muted focus:border-subject'

export const SUBJECTS: Record<string, string> = {
  geografia: 'Geografia',
  matematica: 'Matemática',
  quimica: 'Química',
  ingles: 'Inglês',
  portugues: 'Português',
  historia: 'História',
  ciencias: 'Ciências gerais',
  computacao: 'Computação',
}

/** Veste o elemento com a cor da matéria. */
export const tint = (subject?: string) =>
  (subject ? { '--subject': `var(--color-${subject})` } : {}) as CSSProperties
