import type { ReactNode } from 'react'

const letter = {
  fill: 'currentColor',
  stroke: 'none',
  fontSize: 9,
  fontWeight: 700,
  textAnchor: 'middle',
  fontFamily: 'var(--font-display)',
} as const

const ICONS: Record<string, ReactNode> = {
  quiz_matematica: (
    <>
      <path d="M8 15h12M14 9v12M29 15h12M10 30l8 8M18 30l-8 8M29 31h12M29 37h12" />
    </>
  ),
  nerdle: (
    <>
      <g><rect x="4" y="18" width="12" height="12" rx="2.5" /><text x="10" y="27.3" {...letter}>7</text></g><g><rect x="18" y="18" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="24" y="27.3" {...letter}>×</text></g><g><rect x="32" y="18" width="12" height="12" rx="2.5" /><text x="38" y="27.3" {...letter}>6</text></g><path d="M16 37h16M16 41h16" />
    </>
  ),
  relogio: (
    <>
      <circle cx="24" cy="27" r="15" /><path d="M24 27V18M20 6h8M24 6v6M36 13l3-3" /><path d="M24 27V12a15 15 0 0 1 13 22z" fill="currentColor" fillOpacity={0.25} stroke="none" />
    </>
  ),
  quiz_geografia: (
    <>
      <circle cx="24" cy="24" r="17" /><path d="M7 24h34M24 7q-16 17 0 34q16-17 0-34" />
    </>
  ),
  flagle: (
    <>
      <path d="M10 43V6M10 8q8-5 15 0t14 0v19q-7 5-14 0t-15 0" /><path d="M10 14.500q8-5 15 0t14 0v6q-7 5-14 0t-15 0z" fill="currentColor" fillOpacity={0.35} stroke="none" />
    </>
  ),
  globo: (
    <>
      <circle cx="23" cy="21" r="14" />
      <path d="M13 12q7 4 4 9t4 13M27 8q-2 6 3 8t6 8" />
      <path d="M33 31A14 14 0 0 1 11 28M36 7a19 19 0 0 1-26 28M23 40v4M15 44h16" />
      <circle cx="28" cy="22" r="3" fill="currentColor" />
    </>
  ),
  contorno: (
    <>
      <path d="M15 7l9 3 8-2 6 9-3 8 2 5-9 5-3 7-6-5 1-8-8-5-3-8z" fill="currentColor" fillOpacity={0.3} />
    </>
  ),
  clique_no_mapa: (
    <>
      <path d="M5 13l12-5 14 5 12-5v28l-12 5-14-5-12 5z" /><path d="M24 33c-6-7-7-9-7-12a7 7 0 0 1 14 0c0 3-1 5-7 12z" fill="currentColor" fillOpacity={0.35} /><circle cx="24" cy="21" r="2" />
    </>
  ),
  maior_menor_paises: (
    <>
      <rect x="7" y="25" width="12" height="16" rx="2" /><rect x="28" y="9" width="12" height="32" rx="2" fill="currentColor" fillOpacity={0.3} /><path d="M13 19V9M9 13l4-4 4 4" />
    </>
  ),
  quiz_quimica: (
    <>
      <path d="M19 6h10M21 6v13L9 38q-1 4 3 4h24q4 0 3-4L27 19V6" /><path d="M16 28h16l6 10q1 3-2 3H12q-3 0-2-3z" fill="currentColor" fillOpacity={0.35} stroke="none" />
    </>
  ),
  elementle: (
    <>
      <rect x="9" y="7" width="30" height="34" rx="4" /><text x="24" y="31" {...letter} fontSize={18}>Au</text><path d="M14 13h5" />
    </>
  ),
  maior_menor_elementos: (
    <>
      <circle cx="14" cy="31" r="7" /><circle cx="32" cy="20" r="12" fill="currentColor" fillOpacity={0.3} />
    </>
  ),
  quiz_historia: (
    <>
      <path d="M6 17L24 7l18 10zM10 22v14M19 22v14M29 22v14M38 22v14M6 41h36" />
    </>
  ),
  linha_do_tempo: (
    <>
      <path d="M5 24h38" /><circle cx="12" cy="24" r="4" fill="currentColor" /><circle cx="25" cy="24" r="4" /><circle cx="37" cy="24" r="4" /><path d="M12 19V9h8M25 29v10h8" />
    </>
  ),
  quem_veio_antes: (
    <>
      <rect x="5" y="12" width="16" height="24" rx="3" /><rect x="27" y="12" width="16" height="24" rx="3" /><path d="M13 20v8M9 24h8" /><path d="M24 6v36" strokeDasharray="3 3" />
    </>
  ),
  fronteiras: (
    <>
      <circle cx="9" cy="38" r="4" fill="currentColor" /><circle cx="39" cy="10" r="4" /><path d="M12 35l7-7 5 4 6-9 6-10" /><path d="M19 28v-6h-6M30 23h5" />
    </>
  ),
  que_seculo: (
    <>
      <path d="M12 6h24M12 42h24M15 6c0 12 18 12 18 36M33 6c0 12-18 12-18 36" /><path d="M18 40q6-9 12 0z" fill="currentColor" />
    </>
  ),
  quiz_ciencias: (
    <>
      <circle cx="24" cy="24" r="4" fill="currentColor" /><ellipse cx="24" cy="24" rx="19" ry="7" /><ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(60 24 24)" /><ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(120 24 24)" />
    </>
  ),
  astrodle: (
    <>
      <circle cx="24" cy="24" r="10" fill="currentColor" fillOpacity={0.3} /><path d="M15 29C3 37 2 33 12 25M33 19c12-8 13-4 3 4C29 28 20 32 14 33" />
    </>
  ),
  classifique: (
    <>
      <path d="M24 8v8M24 16H11v8M24 16h13v8M11 32v3H6v5M11 35h6v5" /><circle cx="24" cy="7" r="3" fill="currentColor" /><circle cx="11" cy="28" r="4" /><circle cx="37" cy="28" r="4" />
    </>
  ),
  maior_menor_astros: (
    <>
      <circle cx="35" cy="14" r="5" /><circle cx="19" cy="28" r="14" fill="currentColor" fillOpacity={0.3} /><path d="M9 22q10 5 23 1" />
    </>
  ),
  tempos_verbais: (
    <>
      <path d="M4 24h40M24 13v22" /><circle cx="12" cy="24" r="4" fill="currentColor" /><path d="M29 24h9M34 19l5 5-5 5" strokeWidth={3} />
    </>
  ),
  vocabulario: (
    <>
      <path d="M6 9h22v17H16l-6 6v-6H6zM32 18h10v17h-4v6l-6-6H20v-5" /><path d="M12 15h10M12 20h6" />
    </>
  ),
  termo_en: (
    <>
      <g><rect x="4" y="11" width="12" height="12" rx="2.5" /><text x="10" y="20.3" {...letter}>W</text></g><g><rect x="18" y="11" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="24" y="20.3" {...letter}>O</text></g><g><rect x="32" y="11" width="12" height="12" rx="2.5" /><text x="38" y="20.3" {...letter}>R</text></g><g><rect x="11" y="26" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="17" y="35.3" {...letter}>D</text></g><g><rect x="25" y="26" width="12" height="12" rx="2.5" /><text x="31" y="35.3" {...letter}>S</text></g>
    </>
  ),
  termo: (
    <>
      <g><rect x="4" y="18" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="10" y="27.3" {...letter}>S</text></g><g><rect x="18" y="18" width="12" height="12" rx="2.5" /><text x="24" y="27.3" {...letter}>O</text></g><g><rect x="32" y="18" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="38" y="27.3" {...letter}>L</text></g>
    </>
  ),
  dueto: (
    <>
      <g><rect x="5" y="11" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="11" y="20.3" {...letter}>A</text></g><g><rect x="5" y="26" width="12" height="12" rx="2.5" /><text x="11" y="35.3" {...letter}>R</text></g><g><rect x="31" y="11" width="12" height="12" rx="2.5" /><text x="37" y="20.3" {...letter}>M</text></g><g><rect x="31" y="26" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="37" y="35.3" {...letter}>E</text></g>
    </>
  ),
  quarteto: (
    <>
      <g><rect x="8" y="8" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="14" y="17.3" {...letter}>F</text></g><g><rect x="28" y="8" width="12" height="12" rx="2.5" /><text x="34" y="17.3" {...letter}>É</text></g><g><rect x="8" y="28" width="12" height="12" rx="2.5" /><text x="14" y="37.3" {...letter}>L</text></g><g><rect x="28" y="28" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.35} /><text x="34" y="37.3" {...letter}>U</text></g>
    </>
  ),
  quiz_computacao: (
    <>
      <path d="M17 14L7 24l10 10M31 14l10 10-10 10M27 9l-6 30" />
    </>
  ),
  bits: (
    <>
      <text x="24" y="21" {...letter} fontSize={15}>101</text><text x="24" y="38" {...letter} fontSize={15}>0xF</text>
    </>
  ),
  porta_logica: (
    <>
      <path d="M14 11h9a13 13 0 0 1 0 26h-9z" fill="currentColor" fillOpacity={0.25} /><path d="M4 18h10M4 30h10M36 24h8" />
    </>
  ),
  resultado: (
    <>
      <rect x="5" y="8" width="38" height="32" rx="4" /><path d="M12 18l6 6-6 6M22 31h11" />
    </>
  ),
  conexoes: (
    <>
      <path d="M12 12h24v24H12zM12 12l24 24" /><circle cx="12" cy="12" r="6" fill="currentColor" /><circle cx="36" cy="12" r="6" /><circle cx="12" cy="36" r="6" /><circle cx="36" cy="36" r="6" fill="currentColor" />
    </>
  ),
  curiosidade: (
    <>
      <path d="M18 34c0-4-6-7-6-15a12 12 0 0 1 24 0c0 8-6 11-6 15zM19 40h10M21 45h6" /><path d="M24 12v-6M36 9l-3 4M12 9l3 4" />
    </>
  ),
  diario: (
    <>
      <rect x="7" y="10" width="34" height="31" rx="4" /><path d="M7 19h34M16 6v8M32 6v8M16 30l6 6 10-11" />
    </>
  ),
}

/** Ícone do jogo, na cor do texto em volta. */
export default function GameIcon({ type, className = 'size-12' }: { type: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[type]}
    </svg>
  )
}
