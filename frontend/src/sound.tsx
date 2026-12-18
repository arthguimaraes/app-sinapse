import { useState } from 'react'
import { ghost } from './styles'

/** Cada som é uma lista de notas: frequência em Hz, início e duração em segundos. */
const SOUNDS = {
  key: [[620, 0, 0.05]],
  hit: [[660, 0, 0.14], [880, 0.09, 0.26]],
  miss: [[240, 0, 0.16], [180, 0.12, 0.28]],
  end: [[523, 0, 0.18], [659, 0.1, 0.18], [784, 0.2, 0.4]],
  level: [[523, 0, 0.16], [659, 0.1, 0.16], [784, 0.2, 0.16], [1047, 0.32, 0.7], [1319, 0.36, 0.7]],
} // prettier-ignore
const VOLUME = 0.12

let audio: AudioContext | undefined

/** Toca um som curto, criado na hora, sem arquivo. */
export function play(name: keyof typeof SOUNDS) {
  if (typeof AudioContext === 'undefined' || localStorage.getItem('muted')) return
  audio ??= new AudioContext()
  void audio.resume()
  for (const [pitch, start, length] of SOUNDS[name]) {
    const [note, gain] = [audio.createOscillator(), audio.createGain()]
    const at = audio.currentTime + start
    note.type = 'triangle'
    note.frequency.value = pitch
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(name === 'key' ? VOLUME / 3 : VOLUME, at + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    note.connect(gain).connect(audio.destination)
    note.start(at)
    note.stop(at + length)
  }
}

export function SoundButton() {
  const [muted, setMuted] = useState(localStorage.getItem('muted') !== null)
  function toggle() {
    if (muted) localStorage.removeItem('muted')
    else localStorage.setItem('muted', '1')
    setMuted(!muted)
    play('key')
  }
  return (
    <button className={`${ghost} size-11 shrink-0 p-0!`} aria-label={muted ? 'Ligar o som' : 'Silenciar'} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden className="m-auto size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9v6h4l5 4V5L8 9z" />
        <path d={muted ? 'M17 9l5 6M22 9l-5 6' : 'M17 9a4 4 0 0 1 0 6M19.500 6.500a8 8 0 0 1 0 11'} />
      </svg>
    </button>
  )
}
