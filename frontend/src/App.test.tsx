import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'
import { arc, heat } from './Globe'
import { place } from './Learn'
import { SUBJECTS } from './styles'

const PROFILE = {
  name: 'Arthur',
  avatar: null,
  daily_goal_min: 15,
  ratings: Object.keys(SUBJECTS).map((subject) => ({ subject, rating: 1000, answers_count: 0 })),
  xp: 120,
  level: 1,
  next_level_xp: 400,
  streak: 3,
  minutes_today: 4,
  due: 2,
  daily: null,
}
const ITEM = {
  id: 5,
  game_type: 'quiz_matematica',
  subject: 'matematica',
  payload: { prompt: '47 + 38', format: 'Digite um número.' },
}
const RESULT = {
  id: 1,
  score: 0,
  correct_answer: '85',
  explanation: 'Some as dezenas.',
  rating_before: 1000,
  rating_after: 977,
}

const fetchMock = vi.fn<typeof fetch>()
/** A curiosidade do dia aparece no Início: responde à parte, sem entrar na fila das outras respostas. */
let curiosities: unknown[] = []
vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
  url === '/api/curiosities' ? Promise.resolve(Response.json(curiosities)) : fetchMock(url, init),
)

const reply = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }))

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
})

async function openGame(name: RegExp, item: typeof ITEM | object) {
  reply(PROFILE)
  reply({ id: 3 }, 201)
  reply(item)
  render(<App />)
  await pick(name)
}

/** O jogo pode estar no Início (Desafio, Conexões) ou só na aba Jogos. */
async function pick(name: RegExp) {
  await screen.findByRole('button', { name: 'Jogar agora' })
  if (!screen.queryAllByRole('button', { name }).length) fireEvent.click(screen.getByRole('button', { name: 'Jogos' }))
  fireEvent.click(await screen.findByRole('button', { name }))
}

async function openQuiz() {
  await openGame(/^Matemática ?De/, ITEM)
  await screen.findByText('47 + 38')
}

const sent = (call: number) => JSON.parse(fetchMock.mock.calls[call][1]!.body as string)

function answer(value: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
}

test('responde, vê a explicação, avança e volta com Esc', async () => {
  await openQuiz()
  reply(RESULT, 201)
  answer('84')

  await screen.findByText('Ainda não')
  screen.getByText('85')
  screen.getByText('Some as dezenas.')
  screen.getByText('Rating: 1000 → 977')
  const [url, init] = fetchMock.mock.calls[3]
  expect(url).toBe('/api/attempts')
  expect(JSON.parse(init!.body as string)).toMatchObject({
    item_id: 5,
    session_id: 3,
    answer_given: '84',
  })

  reply({ ...ITEM, id: 6, payload: { ...ITEM.payload, prompt: '12 × 7' } })
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  await screen.findByText('12 × 7')
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('')

  reply({ ...PROFILE, xp: 135, ratings: PROFILE.ratings.map((r) => r.subject === 'matematica' ? { ...r, rating: 977, answers_count: 1 } : r) }) // prettier-ignore
  fireEvent.keyDown(window, { key: 'Escape' })
  await screen.findByText('Sessão concluída')
  expect((await screen.findByText(/XP$/)).textContent).toBe('+15 XP')
  expect(screen.getByRole('list', { name: 'Matérias treinadas' }).textContent).toBe('Matemática −23')

  reply({ ...PROFILE, xp: 135 })
  fireEvent.keyDown(window, { key: 'Escape' })
  await screen.findByRole('heading', { name: /Escolha/ }) // volta para a aba de onde saiu
  expect(screen.queryByText('+15 XP')).toBeNull() // o resumo já mostrou
})

test('resposta ilegível mostra o aviso e mantém o que foi digitado', async () => {
  await openQuiz()
  reply({ detail: 'Não entendi.' }, 400)
  answer('abc')

  await screen.findByText('Não entendi.')
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('abc')
})

test('avisa quando a resposta não foi salva', async () => {
  await openQuiz()
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }))
  answer('85')
  await screen.findByText(/Não foi possível salvar/)
})

test('backend fora do ar: mostra o erro e permite tentar de novo', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError())
  reply(PROFILE)
  render(<App />)

  fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
  await screen.findByLabelText(/, Arthur\./)
})

test('múltipla escolha responde com a tecla do número', async () => {
  await openGame(/^Geografia ?Capitais/, {
    ...ITEM,
    subject: 'geografia',
    payload: { prompt: 'Peru: qual é a capital?', options: ['Quito', 'Lima'] },
  })
  await screen.findByText('Lima')
  expect(sent(1)).toEqual({ game_type: 'quiz_geografia' })
  reply({ ...RESULT, score: 1 }, 201)
  fireEvent.keyDown(window, { key: '2' })

  await screen.findByText('Certo')
  expect(sent(3).answer_given).toBe('Lima')
})

const clue = (name: string, correct = false) => ({
  name,
  correct,
  distance_km: correct ? 0 : 15246,
  bearing: correct ? 0 : 45,
  proximity: correct ? 100 : 23,
})

async function openGuessGame(name: RegExp, game_type: string) {
  fetchMock.mockImplementation(async (url) =>
    url === '/api/countries' ? Response.json(['Chile', 'Peru']) : Response.error(),
  )
  await openGame(name, { ...ITEM, game_type, subject: 'geografia', payload: { prompt: 'País?' } })
  await screen.findByText('Restam 6 tentativas')
}

function guess(value: string) {
  fireEvent.change(screen.getByRole('combobox'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Adivinhar' }))
}

test('Flagle: começa coberto e cada palpite abre um bloco e mostra as pistas', async () => {
  const open = () =>
    screen.getAllByTestId('tile').filter((tile) => tile.className.includes('opacity-0')).length
  await openGuessGame(/^Flagle/, 'flagle')
  expect(open()).toBe(0)

  reply(clue('Chile'))
  guess('chile')
  await screen.findByText('Restam 5 tentativas')
  expect(open()).toBe(1)
  screen.getByText('15.246 km')
  screen.getByText('23%')
  screen.getByLabelText('direção: nordeste')

  reply(clue('Peru', true))
  reply({ ...RESULT, score: 0.9 }, 201)
  guess('Peru')
  await screen.findByText('Certo')
  expect(open()).toBe(6)
  screen.getByText('100%')
  expect(sent(fetchMock.mock.calls.length - 1).answer_given).toEqual(['Chile', 'Peru'])
})

test('Contorno: país desconhecido ou repetido não gasta tentativa', async () => {
  await openGuessGame(/^Contorno/, 'contorno')
  reply({ detail: 'Não conheço esse país.' }, 400)
  guess('Atlântida')
  await screen.findByText('Não conheço esse país.')
  screen.getByText('Restam 6 tentativas')

  reply(clue('Chile'))
  guess('Chile')
  await screen.findByText('Restam 5 tentativas')
  reply(clue('Chile'))
  guess('Chile')
  await screen.findByText('Você já tentou Chile.')
  screen.getByText('Restam 5 tentativas')
})

const marks = (text: string) =>
  [...text].map((c) => ({ c: 'correct', p: 'present', a: 'absent' })[c])

const typeWord = (word: string) =>
  [...word].forEach((key) => fireEvent.keyDown(window, { key }))
const row = () =>
  [1, 2, 3, 4, 5].map((n) => screen.getAllByLabelText(new RegExp(`^Letra ${n}:`))[0].textContent)

async function openWordGame(name: RegExp, words: number, tries: number) {
  await openGame(name, {
    ...ITEM,
    game_type: name.source.slice(1).split(' ')[0].toLowerCase(),
    subject: 'portugues',
    payload: { words, tries },
  })
  await screen.findByRole('group', { name: 'Teclado' })
}

test('Termo: clica nas casas e preenche fora de ordem', async () => {
  await openWordGame(/^Termo ?1/, 1, 6)
  fireEvent.click(screen.getByLabelText('Letra 5: vazia'))
  typeWord('s')
  typeWord('ass') // volta para a primeira casa vazia
  expect(row()).toEqual(['a', 's', 's', '', 's'])

  fireEvent.keyDown(window, { key: 'Enter' })
  screen.getByText('Complete as 5 casas.')
  fireEvent.click(screen.getByLabelText('Letra 2: s'))
  fireEvent.keyDown(window, { key: 'Backspace' })
  expect(row()).toEqual(['a', '', 's', '', 's'])
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

test('Termo: palavra recusada não gasta tentativa; acerto envia os palpites', async () => {
  await openWordGame(/^Termo ?1/, 1, 6)
  typeWord('asssa')
  reply({ detail: 'Essa palavra não é aceita.' }, 400)
  fireEvent.keyDown(window, { key: 'Enter' })
  await screen.findByText('Essa palavra não é aceita.')
  expect(row()).toEqual([...'asssa'])

  for (const _ of 'asssa') fireEvent.keyDown(window, { key: 'Backspace' })
  typeWord('terço') // teclado com cedilha
  reply({ word: 'terço', boards: [marks('ccccc')] })
  reply({ ...RESULT, score: 1, explanation: null }, 201)
  fireEvent.keyDown(window, { key: 'Enter' })
  await screen.findByText('Certo')
  screen.getByLabelText('ç: lugar certo')
  expect(sent(4).guess).toBe('terco')
  expect(sent(5).answer_given).toEqual(['terço'])
})

test('Dueto: palavra descoberta para de receber palpites', async () => {
  await openWordGame(/^Dueto/, 2, 7)
  for (const [word, boards] of [
    ['parte', [marks('ccccc'), marks('aaaaa')]],
    ['minha', [marks('aaaaa'), marks('ppaaa')]],
  ] as const) {
    typeWord(word)
    reply({ word, boards })
    fireEvent.keyDown(window, { key: 'Enter' })
    await screen.findAllByLabelText(new RegExp(`^${word[0]}: `))
    await vi.waitFor(() => expect(row()).toEqual(['', '', '', '', '']))
  }
  expect(screen.getAllByLabelText(/^p: /)).toHaveLength(2)
  expect(screen.getAllByLabelText(/^m: /)).toHaveLength(1)
})

test('Elementle: mostra se o segredo é maior, menor ou igual', async () => {
  await openGame(/^Elementle/, {
    ...ITEM,
    game_type: 'elementle',
    subject: 'quimica',
    payload: { prompt: 'Que elemento é este?' },
  })
  await screen.findByText('Restam 6 tentativas')
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/elements')).toBe(true)
  reply({
    name: 'Cloro',
    correct: false,
    clues: [
      { value: '17', direction: 'down' },
      { value: '35,45', direction: 'up' },
      { value: '17', direction: 'unknown' },
      { value: '3', direction: 'equal' },
    ],
  })
  guess('Cl')
  await screen.findByText('Restam 5 tentativas')
  screen.getByLabelText('17, o segredo é menor')
  screen.getByLabelText('35,45, o segredo é maior')
  screen.getByLabelText('3, igual')
})

test('Nerdle: aceita × e x como multiplicação', async () => {
  await openGame(/^Nerdle/, {
    ...ITEM,
    game_type: 'nerdle',
    payload: { words: 1, tries: 6, length: 8, keyboard: 'math' },
  })
  await screen.findByRole('group', { name: 'Teclado' })
  typeWord('54x6=32a4')
  screen.getByLabelText('Símbolo 3: ×')
  reply({ word: '54*6=324', boards: [marks('cccccccc')] })
  reply({ ...RESULT, score: 1 }, 201)
  fireEvent.keyDown(window, { key: 'Enter' })
  await screen.findByText('Certo')
  expect(sent(3).guess).toBe('54*6=324')
})

test('tabela periódica: posição dos elementos', () => {
  expect([1, 2, 5, 26, 57, 72, 92, 118].map(place)).toEqual([
    [1, 1], [1, 18], [2, 13], [4, 8], [9, 3], [6, 4], [10, 6], [7, 18],
  ]) // prettier-ignore
})

test('Aprender conteúdo: abre o cartão, Esc fecha só ele, e pratica o tema', async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  const card = {
    title: 'Adição', facts: [], summary: 'Juntar quantidades.', meanings: null, rewritten: true,
    url: 'https://pt.wikipedia.org/wiki/Adi%C3%A7%C3%A3o', source: 'Wikipédia', shape: null, element: null,
  } // prettier-ignore
  await openQuiz()
  reply({ ...RESULT, learn: true }, 201)
  answer('84')
  reply({ cards: [card], practice: true })
  fireEvent.click(await screen.findByRole('button', { name: 'Aprender conteúdo' }))
  await screen.findByText('Juntar quantidades.')
  screen.getByText(/Resumido por IA/)
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  screen.getByText('Ainda não') // a sessão continua

  reply({ ...ITEM, id: 6, payload: { prompt: '12 + 30', format: 'Digite um número.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Praticar este tema' }))
  await screen.findByText('12 + 30')
  expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/sessions/3/next?like=5')
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('Que século foi?: a régua envia o século escolhido e diz quando foi quase', async () => {
  await openGame(/^Que século/, {
    ...ITEM,
    game_type: 'que_seculo',
    subject: 'historia',
    payload: { prompt: 'Em que século?', scale: ['século XVII', 'século XVIII', 'século XIX'] },
  })
  fireEvent.change(await screen.findByRole('slider'), { target: { value: '2' } })
  screen.getByText('século XIX', { selector: 'output' })
  reply({ ...RESULT, score: 0.7, correct_answer: 'século XVIII' }, 201)
  fireEvent.keyDown(screen.getByRole('slider'), { key: 'Enter' })
  await screen.findByText('Quase')
  screen.getByText('século XVIII')
  expect(sent(3).answer_given).toBe('século XIX')
})

test('Linha do tempo: reordena com os botões e arrastando', async () => {
  await openGame(/^Linha do tempo/, {
    ...ITEM,
    game_type: 'linha_do_tempo',
    subject: 'historia',
    payload: { prompt: 'Ordene.', cards: ['A', 'B', 'C'] },
  })
  fireEvent.click(await screen.findByRole('button', { name: 'Subir C' }))
  const cards = screen.getAllByRole('listitem')
  fireEvent.dragStart(cards[0])
  fireEvent.dragOver(cards[2])
  reply({ ...RESULT, score: 0, correct_answer: 'A (1500) → B (1600) → C (1700)' }, 201)
  fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
  await screen.findByText('A (1500) → B (1600) → C (1700)')
  expect(sent(3).answer_given).toEqual(['C', 'B', 'A'])
})

test('Caminho de fronteiras: sugere só países livres, monta o caminho e envia', async () => {
  fetchMock.mockImplementation(async () => Response.json(['Espanha', 'Estônia', 'França', 'Marrocos']))
  await openGame(/^Caminho de fronteiras/, {
    ...ITEM,
    game_type: 'fronteiras',
    subject: 'geografia',
    payload: { prompt: 'Vá de França até Marrocos.', route: { from: 'França', to: 'Marrocos', between: 1 } },
  })
  const field = await screen.findByRole('combobox', { name: 'Próximo país' })
  fireEvent.change(field, { target: { value: 'fra' } })
  expect(screen.queryByRole('listbox')).toBeNull() // a origem não entra nas sugestões
  fireEvent.change(field, { target: { value: 'es' } })
  expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['Espanha', 'Estônia'])
  fireEvent.mouseDown(screen.getAllByRole('option')[0])
  expect(screen.getByRole('list', { name: 'Caminho' }).textContent).toContain('Espanha')
  reply({ ...RESULT, score: 1, correct_answer: 'França → Espanha → Marrocos' }, 201)
  fireEvent.click(screen.getByRole('button', { name: 'Chegar em Marrocos' }))
  await screen.findByText('Certo')
  const attempt = fetchMock.mock.calls.findIndex(([url]) => url === '/api/attempts')
  expect(sent(attempt).answer_given).toEqual(['Espanha'])
})

test('Clique no mapa: pelo teclado, setas movem a mira, Enter marca e Prosseguir responde', async () => {
  fetchMock.mockImplementation(async () => Response.json([{ name: 'Chile', path: 'M0,0,9,0,9,9Z' }]))
  await openGame(/^Clique no mapa/, {
    ...ITEM,
    game_type: 'clique_no_mapa',
    subject: 'geografia',
    payload: { prompt: 'Clique no mapa: Chile', map: { view: [-10, -10, 20, 20], borders: true } },
  })
  const map = await screen.findByRole('application')
  fireEvent.keyDown(map, { key: 'ArrowRight', shiftKey: true })
  fireEvent.keyDown(map, { key: 'ArrowDown' })
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Prosseguir' }).disabled).toBe(true)
  fireEvent.keyDown(map, { key: 'Enter' }) // marca, ainda não responde
  fireEvent.keyDown(map, { key: '+' }) // zoom não mexe na marca
  reply({ ...RESULT, score: 1, correct_answer: 'Chile' }, 201)
  fireEvent.click(screen.getByRole('button', { name: 'Prosseguir' }))
  await screen.findByText('Certo')
  expect(sent(4).answer_given).toBe('10.00,1.00')
})

test('Porta lógica: monta o circuito e liga a saída', async () => {
  await openGame(/^Porta lógica/, {
    ...ITEM,
    game_type: 'porta_logica',
    subject: 'computacao',
    payload: {
      prompt: 'Monte.',
      circuit: { inputs: ['A', 'B'], outputs: ['S'], gates: ['AND', 'NOT'], table: [[0, 0, 1]], max: 8 },
    },
  })
  const choose = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } })
  await screen.findByLabelText('Porta G1')
  choose('Porta G1', 'AND')
  choose('Primeiro fio de G1', 'A')
  choose('Segundo fio de G1', 'B')
  fireEvent.click(screen.getByRole('button', { name: '+ Porta' }))
  choose('Porta G2', 'NOT')
  choose('Primeiro fio de G2', 'G1')
  choose('Saída S', 'G2')
  reply({ ...RESULT, score: 1 }, 201)
  fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
  await screen.findByText('Certo')
  expect(sent(3).answer_given).toEqual(['G1=AND A B', 'G2=NOT G1', 'S=G2'])
})

test('Conexões: quatro erros encerram a partida e enviam os palpites', async () => {
  const connect = Array.from({ length: 16 }, (_, index) => `carta ${index}`)
  await openGame(/^Conexões/, {
    ...ITEM,
    game_type: 'conexoes',
    subject: 'geografia',
    payload: { prompt: 'Ache 4 grupos.', connect },
  })
  const pick = (card: number) => fireEvent.click(screen.getByRole('button', { name: `carta ${card}` }))
  await screen.findByRole('button', { name: 'carta 0' })
  for (const card of [0, 1, 2]) pick(card)
  for (const last of [4, 5, 6, 7]) {
    pick(last)
    reply({ correct: false, near: true, rule: null, cards: [0, 1, 2, last] })
    if (last === 7) reply({ ...RESULT, correct_answer: 'Regras' }, 201)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar grupo' }))
    await screen.findByText(`Erros: ${last - 3} de 4`, {}, { timeout: 2000 }).catch(() => {})
    if (last < 7) pick(last)
  }
  await screen.findByText('Ainda não')
  expect(sent(7).answer_given).toEqual(['0,1,2,4', '0,1,2,5', '0,1,2,6', '0,1,2,7'])
})

test('Contra o relógio: responde em sequência e para no fim do tempo', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  try {
    reply(PROFILE)
    render(<App />)
    await pick(/^Contra o relógio/)
    reply({ id: 3 }, 201)
    reply(ITEM)
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }))
    await screen.findByText('47 + 38')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '85' } })
    reply({ ...RESULT, score: 1 }, 201)
    reply({ ...ITEM, id: 6, payload: { prompt: '9 × 9' } })
    fireEvent.submit(screen.getByRole('textbox').closest('form')!)
    await screen.findByText('9 × 9')
    screen.getByText('1 certas')
    act(() => void vi.advanceTimersByTime(61_000))
    screen.getByText('1 certas de 1')
  } finally {
    vi.useRealTimers()
  }
})

test('desafio do dia avisa quando acabou', async () => {
  await openGame(/^Desafio do dia/, ITEM)
  await screen.findByText('47 + 38')
  expect(sent(1)).toEqual({ daily: true })
  reply({ ...RESULT, score: 1 }, 201)
  answer('85')
  await screen.findByText('Certo')
  reply(null)
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
  await screen.findByText('Desafio de hoje concluído')
})

test('perfil mostra as estatísticas e salva a edição', async () => {
  reply(PROFILE)
  render(<App />)
  reply({
    curve: { quimica: [{ date: '2026-12-13', rating: 1000 }, { date: '2026-12-14', rating: 1040 }] },
    calendar: { '2026-12-14': 12 },
    weak: [{ game_type: 'flagle', accuracy: 0.4, answers: 10 }],
    misses: [{ prompt: 'Capital?', times: 2 }],
    history: [
      { date: '2026-12-14', answers: 12, hits: 9, change: 40, subjects: ['quimica'], mode: 'misto' },
    ],
    achievements: [{ id: 'respostas', name: '100 respostas', value: 12, goal: 100, done: false }],
  }) // prettier-ignore
  fireEvent.click(await screen.findByRole('button', { name: /Perfil/ }))
  await screen.findByText('Flagle: 40% de 10 respostas')
  screen.getByRole('img', { name: 'Rating de Química: de 1000 a 1040' })
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Ana' } })
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await screen.findByText('Salvo.')
  expect(sent(2)).toEqual({ name: 'Ana', avatar: null, daily_goal_min: 15 })
})

test('resumo: subir de nível abre a festa, e o Esc fecha só ela', async () => {
  await openQuiz()
  reply({ ...RESULT, score: 1 }, 201)
  answer('85')
  await screen.findByText('Certo')
  reply({ ...PROFILE, xp: 410, level: 2, next_level_xp: 900 })
  fireEvent.click(screen.getByRole('button', { name: 'Sair (Esc)' }))
  await screen.findByRole('heading', { name: 'Nível 2' })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Continuar' }), { key: 'Escape' })
  screen.getByText('Sessão concluída')
})

test('o botão de som guarda a escolha', async () => {
  reply(PROFILE)
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Silenciar' }))
  expect(localStorage.getItem('muted')).toBe('1')
  fireEvent.click(screen.getByRole('button', { name: 'Ligar o som' }))
  expect(localStorage.getItem('muted')).toBeNull()
})

test('Globo: cada palpite traz as pistas e, sem placa de vídeo, o jogo continua', async () => {
  fetchMock.mockImplementation(async () =>
    Response.json([{ name: 'Brasil', path: 'M0,0,9,0,9,9Z', center: [-55, -10] }]),
  )
  await openGame(/^Globo/, {
    ...ITEM,
    game_type: 'globo',
    subject: 'geografia',
    payload: { prompt: 'Que país é este?' },
  })
  await screen.findByText(/não mostra o globo/)
  const field = await screen.findByRole('combobox')
  fireEvent.change(field, { target: { value: 'Brasil' } })
  reply({ name: 'Brasil', correct: false, distance_km: 4296, bearing: 70, proximity: 78, code: 'BRA', capital: 'Brasília', continent: 'América' })  // prettier-ignore
  fireEvent.click(screen.getByRole('button', { name: 'Adivinhar' }))
  await screen.findByText('4.296 km')
  screen.getByText('Capital: Brasília. América.')
  screen.getByText('Restam 5 tentativas')
})

test('a cor do Globo esquenta do amarelo ao vermelho', () => {
  const hue = (km: number) => Number(heat(km).match(/\d+/)![0])
  expect(hue(20_000)).toBe(52)
  expect(hue(8000)).toBeGreaterThan(15)
  expect(hue(8000)).toBeLessThan(40)
  expect(hue(0)).toBe(0)
})

test('o arco do Globo liga os dois pontos e some atrás da esfera', () => {
  const [right, left, back] = [
    { x: 0.6, y: 0, front: 0.8 },
    { x: -0.6, y: 0, front: 0.8 },
    { x: 0, y: 0, front: -1 },
  ]
  expect(arc(right, left, 1)).toMatch(/^M0.600 .*L-0.600 -?0.000$/)
  expect(arc(right, back, 1).endsWith('0.000 0.000')).toBe(false)
  expect(arc(right, right, 1)).toBe('')
})

test('palpites: avisa a última tentativa e a sexta encerra a partida', async () => {
  await openGuessGame(/^Contorno/, 'contorno')
  for (const name of ['A', 'B', 'C', 'D', 'E', 'F']) {
    reply(clue(name))
    if (name === 'F') reply({ ...RESULT, correct_answer: 'Peru' }, 201)
    guess(name)
    await screen.findByText(name)
    if (name === 'E') screen.getByText('Última tentativa')
  }
  await screen.findByText('Ainda não')
  screen.getByText('Peru')
  expect(screen.queryByRole('combobox')).toBeNull()
})

test('Desistir mostra a resposta e o balão explica cada pista', async () => {
  await openGuessGame(/^Flagle/, 'flagle')
  reply(clue('Chile'))
  guess('Chile')
  fireEvent.pointerMove(await screen.findByText('23%'))
  expect(screen.getByRole('tooltip').textContent).toMatch(/^Proximidade100% é o país certo/)
  fireEvent.pointerMove(document.body)
  expect(screen.queryByRole('tooltip')).toBeNull()

  reply({ ...RESULT, correct_answer: 'Peru' }, 201)
  fireEvent.click(screen.getByRole('button', { name: 'Desistir' }))
  await screen.findByText('Ainda não')
  screen.getByText(/Você desistiu/)
  screen.getByText('Peru')
  expect(sent(fetchMock.mock.calls.length - 1).answer_given).toBeNull()
  expect(screen.queryByRole('button', { name: 'Desistir' })).toBeNull()
})

test('Curiosidades: mostra a de hoje e as anteriores, e Esc volta', async () => {
  reply(PROFILE)
  render(<App />)
  curiosities = [
    { day: '2026-12-15', subject: 'ciencias', text: 'Saturno boiaria.', detail: 'É menos denso que a água.' },
    { day: '2026-12-14', subject: 'historia', text: 'Waterloo foi em 1815.', detail: 'Fim de Napoleão.' },
  ]
  fireEvent.click(await screen.findByRole('button', { name: /^Curiosidades/ }))
  expect((await screen.findByRole('region', { name: 'Curiosidade de hoje' })).textContent).toContain('Saturno boiaria.')
  expect(screen.getByRole('region', { name: 'Curiosidade de hoje' }).textContent).toContain('É menos denso que a água.')
  screen.getByText('Waterloo foi em 1815.')
  reply(PROFILE)
  fireEvent.keyDown(window, { key: 'Escape' })
  await screen.findByRole('button', { name: 'Jogar agora' })
})
