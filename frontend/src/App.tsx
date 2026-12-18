import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useEffect, useState } from 'react'
import { getProfile, type Mode, type Profile } from './api'
import Catalog from './Catalog'
import Clock from './Clock'
import Curiosities from './Curiosities'
import Home from './Home'
import { morph } from './motion'
import ProfilePage from './ProfilePage'
import Scene from './Scene'
import Session from './Session'
import Shell, { type Tab } from './Shell'
import Tip from './Tip'
import TitleBar from './TitleBar'
import { button } from './styles'

export default function App() {
  return (
    <>
      <TitleBar />
      <Screens />
      <Tip />
    </>
  )
}

const ENTER: Record<Tab, Variants> = {
  inicio: { from: { opacity: 0, scale: 0.97 }, to: { opacity: 1, scale: 1 }, away: { opacity: 0, scale: 1.02 } },
  jogos: { from: { opacity: 0, y: 80 }, to: { opacity: 1, y: 0 }, away: { opacity: 0, y: -40 } },
  curiosidades: { from: { opacity: 0, rotateX: -14, y: 60 }, to: { opacity: 1, rotateX: 0, y: 0 }, away: { opacity: 0, rotateX: 10, y: -30 } },
  perfil: { from: { opacity: 0, x: 90 }, to: { opacity: 1, x: 0 }, away: { opacity: 0, x: -60 } },
}

function Screens() {
  const [profile, setProfile] = useState<Profile>()
  const [before, setBefore] = useState<Profile>()
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState<Mode>()
  const [tab, setTab] = useState<Tab>('inicio')
  // Perfil de antes da última partida: o Início usa para o pulso da rede (o before some ao sair do resumo).
  const [played, setPlayed] = useState<Profile>()

  function load() {
    setFailed(false)
    getProfile().then(setProfile, () => setFailed(true))
  }
  useEffect(load, [])

  function play(mode: Mode, from?: HTMLElement) {
    setBefore(profile)
    setPlayed(profile)
    morph(() => {
      setPlaying(mode)
      document.documentElement.scrollTop = 0
    }, from)
  }
  function exit() {
    morph(() => setPlaying(undefined))
    load()
  }
  function go(next: Tab) {
    if (tab === 'inicio') setPlayed(undefined) // o pulso aparece uma vez: some depois que o Início o mostrou
    setTab(next)
    document.documentElement.scrollTop = 0
  }

  if (playing?.game_type === 'relogio') return <Clock onExit={exit} />
  if (playing && profile)
    return (
      <Session
        mode={playing}
        before={profile}
        onExit={() => {
          setBefore(undefined) // o resumo da sessão já mostrou o XP
          exit()
        }}
      />
    )

  return (
    <Shell tab={tab} onTab={go} profile={profile}>
      <Scene subject={tab === 'jogos' ? 'computacao' : 'rede'} />
      {failed ? (
        <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4">
          <p>Não foi possível falar com o backend.</p>
          <button className={button} onClick={load}>
            Tentar de novo
          </button>
        </div>
      ) : !profile ? (
        <div role="status" className="m-8 h-96 animate-pulse rounded-[22px] bg-surface">
          <span className="sr-only">Carregando perfil</span>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            variants={ENTER[tab]}
            initial="from"
            animate="to"
            exit="away"
            transition={{ type: 'spring', stiffness: 170, damping: 24 }}
          >
            {tab === 'inicio' && <Home profile={profile} before={before} played={played} play={play} onCuriosities={() => go('curiosidades')} />}
            {tab === 'jogos' && <Catalog play={play} />}
            {tab === 'curiosidades' && <Curiosities onExit={() => go('inicio')} />}
            {tab === 'perfil' && <ProfilePage profile={profile} onExit={() => go('inicio')} />}
          </motion.div>
        </AnimatePresence>
      )}
    </Shell>
  )
}
