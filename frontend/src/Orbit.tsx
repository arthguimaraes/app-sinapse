/** Vitória no Elementle e no Astrodle: elétrons em volta do átomo ou uma lua em volta do astro. */
export default function Orbit({ atom }: { atom: boolean }) {
  const path = atom ? 'M12 50a38 14 0 1 0 76 0a38 14 0 1 0-76 0' : 'M8 50a42 15 0 1 0 84 0a42 15 0 1 0-84 0'
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="mx-auto size-44 animate-land overflow-visible">
      <circle cx="50" cy="50" r={atom ? 7 : 20} fill="var(--subject)" className="drop-shadow-[0_0_8px_var(--subject)]" />
      {!atom && <path d="M33 44q17 7 34 0M31 54q19 8 38 0" fill="none" stroke="var(--on-subject)" strokeOpacity={0.35} strokeWidth={3} />}
      {(atom ? [0, 60, 120] : [-18]).map((angle, index) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <path d={path} fill="none" stroke="var(--subject)" strokeOpacity={0.6} />
          <circle
            r={atom ? 3 : 5}
            fill="var(--color-text)"
            className="animate-spark"
            style={{ offsetPath: `path('${path}')`, animationDuration: `${1.4 + index * 0.3}s` }}
          />
        </g>
      ))}
    </svg>
  )
}
