import { useEffect, useState } from 'react'

const HALF = 152 // metade da largura máxima, mais a margem: o balão não sai da tela

/** Balão de qualquer elemento com `data-tip`. A primeira linha é o título. Montado uma vez, no App. */
export default function Tip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; below: boolean; subject: string }>()

  useEffect(() => {
    let owner: HTMLElement | SVGElement | null = null
    function show(event: Event) {
      owner = (event.target as Element).closest?.<HTMLElement | SVGElement>('[data-tip]')
      place()
    }
    function place() {
      if (!owner?.isConnected) return setTip(undefined)
      const box = owner.getBoundingClientRect()
      const below = box.top < 140
      setTip({
        text: owner.dataset.tip!,
        x: Math.max(HALF, Math.min(innerWidth - HALF, box.left + box.width / 2)),
        y: below ? box.bottom + 8 : box.top - 8,
        below,
        subject: getComputedStyle(owner).getPropertyValue('--subject'),
      })
    }
    function hide() {
      owner = null
      setTip(undefined)
    }
    document.addEventListener('pointermove', show)
    document.addEventListener('focusin', show)
    document.addEventListener('animationend', place) // a linha ainda podia estar caindo no lugar
    document.addEventListener('click', hide)
    window.addEventListener('keydown', hide)
    window.addEventListener('scroll', hide, true)
    return () => {
      document.removeEventListener('pointermove', show)
      document.removeEventListener('focusin', show)
      document.removeEventListener('animationend', place)
      document.removeEventListener('click', hide)
      window.removeEventListener('keydown', hide)
      window.removeEventListener('scroll', hide, true)
    }
  }, [])

  if (!tip) return null
  const [title, ...rest] = tip.text.split('\n')
  return (
    <div
      key={tip.text}
      role="tooltip"
      className="panel pointer-events-none fixed z-40 w-max max-w-72 animate-enter rounded-card border-subject! px-4 py-2.5 text-left text-sm"
      style={
        { '--subject': tip.subject, left: tip.x, top: tip.y, translate: `-50% ${tip.below ? '0' : '-100%'}` } as React.CSSProperties
      }
    >
      <b className="block font-display text-base text-subject">{title}</b>
      {rest.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </div>
  )
}
