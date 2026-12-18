export type Game = { type: string; name: string; about: string }

/** Jogos de cada matéria, na ordem da tela inicial. */
export const GAMES: Record<string, Game[]> = {
  matematica: [
    { type: 'quiz_matematica', name: 'Matemática', about: 'De contas a integrais.' },
    { type: 'nerdle', name: 'Nerdle', about: 'Adivinhe a conta.' },
    { type: 'relogio', name: 'Contra o relógio', about: '60 segundos de contas.' },
  ],
  geografia: [
    { type: 'quiz_geografia', name: 'Geografia', about: 'Capitais e fronteiras.' },
    { type: 'flagle', name: 'Flagle', about: 'O país pela bandeira.' },
    { type: 'contorno', name: 'Contorno', about: 'O país pela silhueta.' },
    { type: 'globo', name: 'Globo', about: 'Gire a Terra e ache o país.' },
    { type: 'clique_no_mapa', name: 'Clique no mapa', about: 'Ache o país no mapa.' },
    { type: 'maior_menor_paises', name: 'Qual país?', about: 'Maior área ou população.' },
    { type: 'fronteiras', name: 'Caminho de fronteiras', about: 'De um país a outro só por vizinhos.' },
  ],
  quimica: [
    { type: 'quiz_quimica', name: 'Química', about: 'Elementos, mols e reações.' },
    { type: 'elementle', name: 'Elementle', about: 'Adivinhe o elemento.' },
    { type: 'maior_menor_elementos', name: 'Qual elemento?', about: 'Maior massa ou fusão.' },
  ],
  historia: [
    { type: 'quiz_historia', name: 'História', about: 'Eventos e seus anos.' },
    { type: 'linha_do_tempo', name: 'Linha do tempo', about: 'Ordene os eventos.' },
    { type: 'que_seculo', name: 'Que século foi?', about: 'Ache o século na régua.' },
    { type: 'quem_veio_antes', name: 'Quem veio antes?', about: 'Dois eventos: qual começou primeiro.' },
  ],
  ciencias: [
    { type: 'quiz_ciencias', name: 'Ciências', about: 'Astros, seres vivos e física.' },
    { type: 'astrodle', name: 'Astrodle', about: 'Adivinhe o astro.' },
    { type: 'classifique', name: 'Classifique', about: 'Do reino à família.' },
    { type: 'maior_menor_astros', name: 'Qual astro?', about: 'Maior raio ou gravidade.' },
  ],
  ingles: [
    { type: 'tempos_verbais', name: 'Tempos verbais', about: 'A linha do tempo do verbo.' },
    { type: 'vocabulario', name: 'Vocabulário', about: 'Do inglês e para o inglês.' },
    { type: 'termo_en', name: 'Termo EN', about: '5 letras, em inglês.' },
  ],
  portugues: [
    { type: 'termo', name: 'Termo', about: '1 palavra, 6 tentativas.' },
    { type: 'dueto', name: 'Dueto', about: '2 palavras, 7 tentativas.' },
    { type: 'quarteto', name: 'Quarteto', about: '4 palavras, 9 tentativas.' },
  ],
  computacao: [
    { type: 'quiz_computacao', name: 'Computação', about: 'Cache, HTTP, SQL e Big O.' },
    { type: 'bits', name: 'Bits e bases', about: 'Binário e hexadecimal.' },
    { type: 'porta_logica', name: 'Porta lógica', about: 'Monte o circuito.' },
    { type: 'resultado', name: 'Qual é o resultado?', about: 'Preveja a saída do código.' },
  ],
}

export const gameName = (type: string) =>
  type === 'conexoes'
    ? 'Conexões'
    : (Object.values(GAMES).flat().find((game) => game.type === type)?.name ?? type)
