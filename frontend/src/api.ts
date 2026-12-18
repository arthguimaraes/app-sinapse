export type Profile = {
  name: string
  avatar: string | null
  daily_goal_min: number
  ratings: { subject: string; rating: number; answers_count: number }[]
  xp: number
  level: number
  next_level_xp: number
  streak: number
  minutes_today: number
  due: number
  daily: { total: number; done: number; hits: number } | null
}

export type Stats = {
  curve: Record<string, { date: string; rating: number }[]>
  calendar: Record<string, number>
  weak: { game_type: string; accuracy: number; answers: number }[]
  misses: { prompt: string; times: number }[]
  history: {
    date: string
    answers: number
    hits: number
    change: number
    subjects: string[]
    mode: string
  }[]
  achievements: { id: string; name: string; value: number; goal: number; done: boolean }[]
}

/** O que jogar: um jogo, uma matéria, o desafio do dia ou, vazio, a sessão mista. */
export type Mode = { game_type?: string; subject?: string; daily?: boolean }

export type Circuit = {
  inputs: string[]
  outputs: string[]
  gates: string[]
  table: number[][]
  max: number
}

export type ConnectClue = { correct: boolean; near: boolean; rule: string | null; cards: number[] }

export type Item = {
  id: number
  game_type: string
  subject: string
  payload: {
    prompt?: string
    format?: string
    options?: string[]
    flag?: boolean
    words?: number
    tries?: number
    length?: number
    keyboard?: 'math'
    scale?: string[]
    cards?: string[]
    steps?: { rank: string; options: string[] }[]
    code?: string
    line?: string
    drawings?: boolean
    circuit?: Circuit
    connect?: string[]
    map?: { view: number[]; borders: boolean }
    route?: { from: string; to: string; between: number }
  }
}

/** Posição do segredo em relação ao palpite, em cada propriedade do elemento. */
export type ElementClue = {
  name: string
  correct: boolean
  clues: { value: string; direction: 'up' | 'down' | 'equal' | 'unknown' }[]
}

/** Pistas de um palpite. `bearing` em graus: 0 é norte, 90 é leste. */
export type Clue = {
  name: string
  correct: boolean
  distance_km: number
  bearing: number
  proximity: number
  code: string
  capital: string | null
  continent: string
}

export type Mark = 'correct' | 'present' | 'absent'

/** Palpite com os acentos e, para cada palavra da partida, a cor de cada letra. */
export type WordClue = { word: string; boards: Mark[][] }

export type AttemptIn = {
  item_id: number
  session_id: number
  time_ms: number
  /** null: desistiu. */
  answer_given: string | string[] | null
}

export type AttemptOut = {
  id: number
  score: number
  correct_answer: string
  explanation: string | null
  rating_before: number
  rating_after: number
  learn: boolean
}

export type Card = {
  title: string
  facts: [string, string][]
  summary: string | null
  meanings: string[] | null
  url: string
  source: string
  rewritten: boolean
  shape: string | null
  element: number | null
}

/** Resposta que o backend não conseguiu ler: não conta como tentativa. */
export class UnreadableAnswer extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  if (response.status === 400) throw new UnreadableAnswer((await response.json()).detail)
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  return response.status === 204 ? (undefined as T) : response.json()
}

export const getProfile = () => request<Profile>('/profile')

export const getStats = () => request<Stats>('/profile/stats')

export type Curiosity = { day: string; subject: string; text: string; detail: string }
export const getCuriosities = () => request<Curiosity[]>('/curiosities')

export const saveProfile = (profile: Pick<Profile, 'name' | 'avatar' | 'daily_goal_min'>) =>
  request<void>('/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  })

const post = <T>(path: string, body: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

export const startSession = (mode: Mode) => post<{ id: number }>('/sessions', mode)

/** Com `like`, outra pergunta do mesmo tema desse item. Nulo quando o desafio do dia acabou. */
export const getNextItem = (sessionId: number, like?: number) =>
  request<Item | null>(`/sessions/${sessionId}/next${like ? `?like=${like}` : ''}`)

export const getLearn = (item: Item) =>
  request<{ cards: Card[]; practice: boolean }>(`/items/${item.id}/learn`)

export const shapeUrl = (code: string) => `/api/countries/${code}/shape`

export const flagUrl = (code: string) => `/api/countries/${code}/flag`

/** `center` em longitude e latitude. Sem nome: Antártida e territórios. */
export type MapShape = { name: string | null; path: string; center: [number, number] | null }

export const getMap = () => request<MapShape[]>('/map')

export const getNames = (list: string) => request<string[]>(`/${list}`)

export const imageUrl = (item: Item) => `/api/items/${item.id}/image`

export const postGuess = (item: Item, guess: string) =>
  post<Clue | ElementClue>(`/items/${item.id}/guess`, { guess })

export const postConnection = (item: Item, cards: number[]) =>
  post<ConnectClue>(`/items/${item.id}/guess`, { guess: cards.join(',') })

export const reportItem = (item: Item) => post<void>(`/items/${item.id}/report`, {})

export const postWord = (item: Item, guess: string) =>
  post<WordClue>(`/items/${item.id}/guess`, { guess })

export const postAttempt = (attempt: AttemptIn) => post<AttemptOut>('/attempts', attempt)
