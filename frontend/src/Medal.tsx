/** Desenho de cada conquista, num quadro de 48 × 48 com centro em 24, 20. */
const ICONS: Record<string, string> = {
  respostas: 'M16 20l6 6 11-12',
  sequencia: 'M24 11c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-4 3-7 2 1 3 2 3 4 2-3 2-6 1-10z',
  revisao: 'M32 16a9 9 0 1 0 1 6M33 11v6h-6',
  ilhas: 'M15 28q9-6 18 0M24 25q-1-6 1-10M25 15q-5-4-8 0M25 15q4-5 8 0M25 15q5 0 6 5',
  memoria: 'M24 10l9 5-9 5-9-5zM15 20l9 5 9-5M15 25l9 5 9-5',
  materias: 'M24 11l2.600 5.800 6.400.700-4.800 4.200 1.400 6.300-5.600-3.300-5.600 3.300 1.400-6.300-4.800-4.200 6.400-.700z',
  rating: 'M14 28l7-11 4 5 3-4 6 10zM21 17v-5l4 1.500-4 1.500',
}

/** Medalha: dourada e com brilho ao passar o mouse ou, se ainda falta, apagada. */
export default function Medal({ id, done }: { id: string; done: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative block size-20 overflow-hidden ${
        done ? 'text-ingles drop-shadow-[0_0_12px_color-mix(in_srgb,var(--color-ingles)_55%,transparent)]' : 'text-text-muted opacity-45'
      }`}
    >
      <svg viewBox="0 0 48 48" className="size-full" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 32l-3 13 6-3 4 4 2-9 2 9 4-4 6 3-3-13" fill="currentColor" fillOpacity={done ? 0.45 : 0.1} strokeWidth={1} />
        <circle cx="24" cy="20" r="17" fill="var(--color-surface)" />
        <circle cx="24" cy="20" r="17" fill="currentColor" fillOpacity={done ? 0.25 : 0} />
        <circle cx="24" cy="20" r="13.500" strokeWidth={0.8} strokeDasharray="1 2" />
        <path d={ICONS[id]} />
      </svg>
      {done && (
        <span className="absolute inset-x-1.5 top-0 h-17 overflow-hidden rounded-full">
          <span className="absolute inset-0 -translate-x-full skew-x-12 bg-linear-to-r from-transparent via-white/55 to-transparent transition-transform duration-700 group-hover:translate-x-full motion-reduce:hidden" />
        </span>
      )}
    </span>
  )
}
