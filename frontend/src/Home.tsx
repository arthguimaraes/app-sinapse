import { motion } from 'motion/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { type Curiosity, getCuriosities, type Mode, type Profile } from './api'
import { Count, Magnetic, Reveal, spot } from './fx'
import GameIcon from './GameIcon'
import Network from './Network'
import Reward from './Reward'
import { button, quiet, SUBJECTS, tint } from './styles'

type Props = {
  profile: Profile
  before?: Profile
  /** Perfil de antes da última partida, para o pulso da rede. */
  played?: Profile
  play: (mode: Mode, from?: HTMLElement) => void
  onCuriosities: () => void
}

// A abertura (rede acendendo em cadeia, números subindo) toca só na primeira visita desde que o app abriu.
let greeted = false

const hello = () => {
  const hour = new Date().getHours()
  return hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'
}

/** Início: a rede de sinapses abre a tela; os modos e a curiosidade de hoje ficam abaixo, discretos. */
export default function Home({ profile, before, played, play, onCuriosities }: Props) {
  const [today, setToday] = useState<Curiosity>()
  const [first] = useState(!greeted)
  useEffect(() => {
    greeted = true
    getCuriosities().then((days) => setToday(days[0]), () => {})
  }, [])
  const daily = profile.daily
  const goal = Math.min(1, profile.minutes_today / profile.daily_goal_min)
  // A matéria em foco é a de menor rating: ela pinta a aba. O dourado fica para a marca e o botão principal.
  const focus = profile.ratings.reduce<Profile['ratings'][number] | undefined>((low, r) => (!low || r.rating < low.rating ? r : low), undefined)?.subject
  const modes = [
    {
      name: 'Desafio do dia',
      about: !daily
        ? 'Uma pergunta por matéria.'
        : daily.done < daily.total
          ? `Faltam ${daily.total - daily.done} de ${daily.total}.`
          : `Feito: ${daily.hits} de ${daily.total} certas.`,
      icon: 'diario',
      color: 'ingles',
      mode: { daily: true } as Mode,
    },
    { name: 'Conexões', about: '16 cartas, 4 grupos escondidos.', icon: 'conexoes', color: 'portugues', mode: { game_type: 'conexoes' } as Mode },
  ]
  const stats = [
    [profile.level, 'nível'],
    [profile.xp, 'XP'],
    [profile.streak, profile.streak === 1 ? 'dia seguido' : 'dias seguidos'],
  ] as const

  return (
    <main style={tint(focus)} className="mx-auto grid max-w-7xl auto-rows-min gap-4 p-4 sm:p-8 lg:grid-cols-12">
      <motion.section
        initial={first ? { opacity: 0, scale: 0.97 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 140, damping: 20 }}
        onPointerMove={spot}
        className="tile panel relative grid items-center gap-8 overflow-hidden rounded-[28px] p-7 sm:p-10 lg:col-span-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
      >
        <div className="flex flex-col gap-6">
          <p className="text-text-muted first-letter:uppercase">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="font-display text-hero leading-[0.95] font-semibold text-balance">
            <Reveal text={`${hello()}, ${profile.name}.`} />
          </h1>
          <p className="max-w-md text-lg text-text-muted">
            {profile.due
              ? `${profile.due} ${profile.due === 1 ? 'revisão vencida espera' : 'revisões vencidas esperam'} por você, misturadas com perguntas novas.`
              : 'Uma mistura de todas as matérias, no nível em que você está.'}
            {focus && (
              <>
                {' '}
                O foco de hoje é <b className="font-semibold text-subject">{SUBJECTS[focus]}</b>, sua matéria com menor rating.
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <Magnetic
              style={{ '--subject': 'var(--color-accent)', '--on-subject': 'var(--color-bg)' } as CSSProperties}
              className={`${button} px-10! py-5!`}
              onClick={(event) => play({}, event.currentTarget)}
            >
              Jogar agora
            </Magnetic>
            <div className="flex items-center gap-3" data-tip={`Meta de hoje\n${profile.minutes_today} de ${profile.daily_goal_min} minutos.`}>
              <svg viewBox="0 0 36 36" className="size-12 -rotate-90" aria-label={`Meta de hoje: ${profile.minutes_today} de ${profile.daily_goal_min} minutos`}>
                <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-elevated)" strokeWidth="4" />
                <motion.circle
                  cx="18" cy="18" r="15" fill="none" stroke="var(--subject)" strokeWidth="4" strokeLinecap="round"
                  initial={{ pathLength: first ? 0 : goal }} animate={{ pathLength: goal }} transition={{ delay: 0.6, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>
              <span className="text-sm leading-tight text-text-muted">
                <b className="block font-display text-xl text-text">{profile.minutes_today}/{profile.daily_goal_min}</b>
                minutos hoje
              </span>
            </div>
          </div>
        </div>
        <figure className="flex flex-col gap-2">
          <Network
            ratings={profile.ratings}
            from={first ? undefined : (played ?? profile).ratings}
            onTrain={(subject, from) => play({ subject }, from)}
            pulse={played ? profile.ratings.filter((r) => r.answers_count > (played.ratings.find((b) => b.subject === r.subject)?.answers_count ?? 0)).map((r) => r.subject) : []}
            cascade={first || (!!played && profile.level > played.level)}
          />
          <figcaption className="flex flex-wrap justify-center gap-x-8 gap-y-1 text-text-muted">
            {stats.map(([value, label]) => (
              <span key={label}>
                <b className="font-display text-2xl text-text">{first ? <Count to={value} /> : value.toLocaleString('pt-BR')}</b> {label}
              </span>
            ))}
          </figcaption>
        </figure>
      </motion.section>

      {modes.map(({ name, about, icon, color, mode }) => (
        <motion.button
          key={name}
          whileTap={{ scale: 0.97 }}
          style={tint(color)}
          className={`${quiet} flex cursor-pointer items-center gap-4 p-5 text-left hover:border-subject lg:col-span-3`}
          onClick={(event) => play(mode, event.currentTarget)}
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-subject/12 text-subject">
            <GameIcon type={icon} className="size-9" />
          </span>
          <span>
            <span className="block font-display text-xl font-semibold">{name}</span>
            <span className="block text-sm text-text-muted">{about}</span>
          </span>
        </motion.button>
      ))}

      {today && (
        <motion.button
          whileTap={{ scale: 0.98 }}
          style={tint(today.subject)}
          aria-label={`Curiosidade de hoje: ${today.text}`}
          className={`${quiet} flex cursor-pointer flex-col gap-2 p-5 text-left hover:border-subject lg:col-span-6`}
          onClick={onCuriosities}
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-subject">
            <GameIcon type="curiosidade" className="size-5" /> Curiosidade de hoje
          </span>
          <span className="font-display text-xl leading-snug">{today.text}</span>
        </motion.button>
      )}
      {before && profile.xp > before.xp && <Reward key={profile.xp} before={before} after={profile} />}
    </main>
  )
}
