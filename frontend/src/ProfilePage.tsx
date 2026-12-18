import { useEffect, useState, type SubmitEvent } from 'react'
import { getStats, saveProfile, type Profile, type Stats } from './api'
import { gameName } from './games'
import Medal from './Medal'
import Scene from './Scene'
import { button, input, SUBJECTS, tint } from './styles'

const MODES: Record<string, string> = {
  misto: 'Sessão mista',
  jogo: 'Jogo',
  materia: 'Treino',
  diario: 'Desafio do dia',
}
const panel = 'panel rounded-stage p-5 animate-enter'
const DAY = 86_400_000

const isoDay = (time: number) => {
  const day = new Date(time)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}
const shortDay = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/')

/** Radar do rating de cada matéria, de 800 (centro) a 1600 (borda), ou mais se alguém passar disso. */
function Radar({ ratings }: { ratings: Profile['ratings'] }) {
  const top = Math.max(1600, ...ratings.map(({ rating }) => rating))
  const point = (index: number, size: number) => {
    const angle = (2 * Math.PI * index) / ratings.length - Math.PI / 2
    return [100 * size * Math.cos(angle), 100 * size * Math.sin(angle)]
  }
  const polygon = (size: (index: number) => number) =>
    ratings.map((_, index) => point(index, size(index)).join(',')).join(' ')
  const share = (rating: number) => Math.max(0.05, (rating - 800) / (top - 800))
  return (
    <svg viewBox="-200 -125 400 250" role="img" aria-label="Radar do rating por matéria" className="w-full">
      {[0.25, 0.5, 0.75, 1].map((size) => (
        <polygon key={size} points={polygon(() => size)} fill="none" stroke="var(--color-border)" />
      ))}
      <polygon
        points={polygon((index) => share(ratings[index].rating))}
        fill="var(--subject)"
        fillOpacity={0.3}
        stroke="var(--subject)"
        strokeWidth={2}
        className="animate-land"
      />
      {ratings.map(({ subject, rating }, index) => {
        const [x, y] = point(index, 1.12)
        return (
          <text
            key={subject}
            x={x}
            y={y}
            dy={4}
            fontSize={10}
            fill={`var(--color-${subject})`}
            textAnchor={Math.abs(x) < 10 ? 'middle' : x > 0 ? 'start' : 'end'}
          >
            {SUBJECTS[subject]} {Math.round(rating)}
          </text>
        )
      })}
    </svg>
  )
}

/** Curva de uma matéria: um ponto por dia praticado. */
function Curve({ points, subject }: { points: { date: string; rating: number }[]; subject: string }) {
  const values = points.map(({ rating }) => rating)
  const low = Math.min(...values) - 20
  const high = Math.max(...values) + 20
  const x = (index: number) => (points.length === 1 ? 150 : 10 + (280 * index) / (points.length - 1))
  const y = (rating: number) => 90 - (80 * (rating - low)) / (high - low)
  return (
    <figure>
      <svg
        viewBox="0 0 300 100"
        role="img"
        aria-label={`Rating de ${SUBJECTS[subject]}: de ${values[0]} a ${values.at(-1)}`}
        className="w-full"
      >
        <polyline
          points={values.map((rating, index) => `${x(index)},${y(rating)}`).join(' ')}
          fill="none"
          stroke={`var(--color-${subject})`}
          strokeWidth={2}
        />
        {points.map(({ date, rating }, index) => (
          <circle key={date} cx={x(index)} cy={y(rating)} r={3} fill={`var(--color-${subject})`}>
            <title>{`${shortDay(date)}: ${rating}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="flex justify-between text-xs text-text-muted">
        <span>
          {shortDay(points[0].date)}: {values[0]}
        </span>
        <span>
          {shortDay(points.at(-1)!.date)}: {values.at(-1)}
        </span>
      </figcaption>
    </figure>
  )
}

/** Últimas 12 semanas, uma coluna por semana. */
function Calendar({ days }: { days: Record<string, number> }) {
  const now = new Date()
  // Meio-dia evita pular ou repetir um dia na troca do horário de verão.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime()
  const start = today - (77 + now.getDay()) * DAY
  const cells = Array.from({ length: 78 + now.getDay() }, (_, index) => isoDay(start + index * DAY))
  return (
    <ul aria-label="Dias praticados" className="grid w-fit grid-flow-col grid-rows-7 gap-1">
      {cells.map((day) => {
        const count = days[day] ?? 0
        const text = `${shortDay(day)}: ${count} respostas`
        return (
          <li
            key={day}
            title={text}
            aria-label={text}
            className="size-5 rounded-md bg-elevated"
            style={
              count
                ? { background: 'var(--color-correct)', opacity: 0.35 + 0.65 * Math.min(1, count / 40) }
                : undefined
            }
          />
        )
      })}
    </ul>
  )
}

export default function ProfilePage({ profile, onExit }: { profile: Profile; onExit: () => void }) {
  const [stats, setStats] = useState<Stats>()
  const [failed, setFailed] = useState(false)
  const [subject, setSubject] = useState('')
  const [name, setName] = useState(profile.name)
  const [avatar, setAvatar] = useState(profile.avatar ?? '')
  const [goal, setGoal] = useState(String(profile.daily_goal_min))
  const [saved, setSaved] = useState('')

  const load = () => {
    setFailed(false)
    getStats().then(setStats, () => setFailed(true))
  }
  useEffect(load, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onExit()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onExit])

  async function save(event: SubmitEvent) {
    event.preventDefault()
    try {
      await saveProfile({ name, avatar: avatar.trim() || null, daily_goal_min: Number(goal) })
      setSaved('Salvo.')
    } catch {
      setSaved('Não foi possível salvar.')
    }
  }

  const practiced = Object.keys(stats?.curve ?? {})
  const shown = subject || practiced[0]

  return (
    <>
    <Scene />
    <main style={tint(shown)} className="mx-auto flex min-h-screen max-w-6xl flex-col gap-5 p-4 sm:p-6">
      <header className="flex items-center justify-between">
        <h1 className="flex items-center gap-4 font-display text-4xl font-bold tracking-tight">
          <span
            aria-hidden
            className="grid size-16 place-items-center rounded-full bg-subject text-2xl text-(--on-subject) shadow-[0_0_40px_-8px_var(--subject)]"
          >
            {profile.avatar || profile.name[0]}
          </span>
          {profile.name}
        </h1>
      </header>
      <section className={`${panel} flex flex-wrap items-center gap-x-8 gap-y-2`}>
        <label className="grow">
          Nível {profile.level}: {profile.xp} de {profile.next_level_xp} XP
          <progress
            className="mt-2 block h-3 w-full"
            value={profile.xp}
            max={profile.next_level_xp}
          />
        </label>
        <p className="text-sm text-text-muted">
          <b className="block font-display text-2xl text-ingles">
            {profile.streak} {profile.streak === 1 ? 'dia' : 'dias'}
          </b>
          de sequência
        </p>
        <p className="text-sm text-text-muted">
          <b className="block font-display text-2xl text-subject">{profile.due}</b>
          revisões vencidas
        </p>
      </section>

      {failed && (
        <p role="alert">
          Não foi possível carregar as estatísticas.{' '}
          <button className="cursor-pointer underline" onClick={load}>
            Tentar de novo
          </button>
        </p>
      )}
      {stats && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className={panel}>
            <h2 className="mb-3 font-display text-xl font-bold">Matérias</h2>
            <Radar ratings={profile.ratings} />
          </section>
          <section className={panel}>
            <h2 className="mb-3 font-display text-xl font-bold">Calendário</h2>
            <Calendar days={stats.calendar} />
            {shown && (
              <>
                <label className="mt-4 mb-2 flex items-center gap-2 text-xl">
                  Curva de
                  <select
                    className="rounded-lg border border-border bg-elevated px-2 py-1 text-base"
                    value={shown}
                    onChange={(event) => setSubject(event.target.value)}
                  >
                    {practiced.map((key) => (
                      <option key={key} value={key}>
                        {SUBJECTS[key]}
                      </option>
                    ))}
                  </select>
                </label>
                {stats.curve[shown].length > 1 ? (
                  <Curve points={stats.curve[shown]} subject={shown} />
                ) : (
                  <p className="text-text-muted">A curva começa no segundo dia de prática.</p>
                )}
              </>
            )}
          </section>
          <section className={panel}>
            <h2 className="mb-3 font-display text-xl font-bold">Pontos fracos</h2>
            {stats.weak.length ? (
              <ul>
                {stats.weak.map(({ game_type, accuracy, answers }) => (
                  <li key={game_type}>
                    {gameName(game_type)}: {Math.round(100 * accuracy)}% de {answers} respostas
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-text-muted">Nenhum jogo abaixo de 70% nas últimas 4 semanas.</p>
            )}
            {stats.misses.length > 0 && (
              <>
                <h3 className="mt-4 mb-1 text-text-muted">O que você mais errou</h3>
                <ul className="flex flex-col gap-1 text-sm">
                  {stats.misses.map(({ prompt, times }) => (
                    <li key={prompt} className="line-clamp-2">
                      {times}× {prompt}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className={panel}>
            <h2 className="mb-3 font-display text-xl font-bold">Conquistas</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {stats.achievements.map(({ id, name, value, goal, done }) => (
                <li key={id} className="group flex flex-col items-center gap-1 text-center text-sm">
                  <Medal id={id} done={done} />
                  <span className={done ? 'font-semibold' : 'text-text-muted'}>{name}</span>
                  {done ? (
                    <span className="text-ingles">Feito</span>
                  ) : (
                    <>
                      <progress aria-label={`${name}: ${value} de ${goal}`} className="h-1.5 w-full" value={value} max={goal} />
                      <span className="text-text-muted">
                        {value}/{goal}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className={panel}>
            <h2 className="mb-3 font-display text-xl font-bold">Últimas sessões</h2>
            <ul className="flex flex-col gap-1 text-sm">
              {stats.history.map(({ date, answers, hits, change, subjects, mode }, index) => (
                <li key={index}>
                  {shortDay(date)}, {MODES[mode]}: {hits} de {answers} certas, rating{' '}
                  {change > 0 ? '+' : ''}
                  {change}
                  <span className="text-text-muted">
                    {' '}
                    ({subjects.length > 2 ? `${subjects.length} matérias` : subjects.map((s) => SUBJECTS[s]).join(' e ')})
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <form className={`${panel} flex flex-col gap-3`} onSubmit={save}>
            <h2 className="text-xl">Editar perfil</h2>
            <label>
              Nome
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
            </label>
            <div className="flex gap-3">
              <label className="grow">
                Avatar (emoji)
                <input className={input} value={avatar} onChange={(e) => setAvatar(e.target.value)} maxLength={4} />
              </label>
              <label className="grow">
                Meta diária (minutos)
                <input
                  className={input}
                  type="number"
                  min={5}
                  max={240}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  required
                />
              </label>
            </div>
            <div className="flex items-center gap-4">
              <button className={button}>Salvar</button>
              <span role="status">{saved}</span>
            </div>
          </form>
        </div>
      )}
    </main>
    </>
  )
}
