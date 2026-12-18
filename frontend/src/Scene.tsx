import Backdrop from './Backdrop'
import { tint } from './styles'

/** Textura de cada matéria: [largura, altura, desenho]. */

/** Fundo da tela: duas luzes lentas e a cena animada da matéria. */
export default function Scene({ subject = 'rede' }: { subject?: string }) {
  const light = 'absolute size-[90vmax] rounded-full animate-drift'
  return (
    <div
      aria-hidden
      style={subject === 'rede' ? undefined : tint(subject)}
      className="fixed inset-0 -z-10 overflow-hidden bg-bg"
    >
      <div
        className={`${light} -top-[45vmax] -left-[20vmax] bg-[radial-gradient(closest-side,var(--subject),transparent)] opacity-20`}
      />
      <div
        className={`${light} -right-[35vmax] -bottom-[55vmax] bg-[radial-gradient(closest-side,var(--subject),transparent)] opacity-12 [animation-direction:alternate-reverse]`}
      />
      <div className="absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,#0004_10%,#000_70%)]">
        <Backdrop subject={subject} />
      </div>
      {/* Grão de papel por cima de tudo e vinheta de lamparina nas bordas. */}
      <div className="absolute inset-0 bg-(image:--grain) opacity-80 mix-blend-overlay" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,transparent_40%,rgb(0_0_0/55%))]" />
    </div>
  )
}
