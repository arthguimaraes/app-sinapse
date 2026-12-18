# Sinapse: documentação do hub de minijogos educativos

Dec 14, 2026 · @Arthur

Sinapse é um aplicativo desktop com vários minijogos cujo objetivo real é fazer o Arthur aprender: geografia, matemática, química, inglês, história, ciências gerais (biologia e astronomia), computação e engenharia e o que vier depois. Cada partida alimenta um perfil, e o app ajusta sozinho a dificuldade ao desempenho de cada matéria.

## Visão geral

- **Foco:** aprendizado de longo prazo, não pontuação. Jogar é o meio; reter é o fim.
- **Plataforma:** desktop primeiro (janela do Electron ou Tauri), com backend próprio desde o início.
- **Conteúdo:** gerado por código e por bases abertas, em português do Brasil. O app não depende de atualização manual de perguntas.
- **Dificuldade:** adaptativa por matéria (rating Elo), com alvo de cerca de 70% de acerto e repetição espaçada para o que foi errado.
- **Interface:** tema escuro, animações suaves em cada interação, sensação de produto premium.
- **Nome:** Sinapse (provisório). A conexão entre neurônios é a metáfora do que o app treina.

## Fundamentos pedagógicos

O app aplica as referências que o Arthur escolheu. Cada uma vira uma regra de produto, e nenhuma funcionalidade entra se contrariar essas regras.

| Referência | Ideia usada | Decisão no app |
| --- | --- | --- |
| Chase & Simon (1973), "Perception in Chess" | Especialistas reconhecem padrões (chunks), não decoram itens soltos | Agrupar conteúdo em padrões: países por região e formato, elementos por grupo da tabela, tempos verbais por família |
| Bjork & Bjork (1992); Bjork, "dificuldades desejáveis" | Esforço de recuperação fortalece a memória; o que parece fácil engana | Alvo de \~70% de acerto, sem dicas por padrão, e reaparição de itens quando o acesso a eles já está enfraquecendo |
| Roediger & Karpicke (2006) | Fazer teste retém mais do que reler | Todo jogo é um teste. Não há tela de "estude antes": a explicação vem depois da tentativa |
| Pashler, McDaniel, Rohrer & Bjork (2008) | A revisão não sustenta adaptar o ensino a estilos de aprendizagem | Sem configuração de "estilo visual ou auditivo". A adaptação é por desempenho |
| Karpicke & Roediger (2008), pares em suaíli | Continuar recuperando itens já lembrados ajuda a reter; reestudar não substitui | Item acertado não sai da rotação: só espaça mais. Nunca "aposentar" um item após um acerto |
| Rohrer e colegas; Rohrer & Taylor (2007) | Prática misturada supera prática em blocos | Modo Misto como padrão: matérias e tipos de problema alternados na mesma sessão |
| Herbert Simon | Aprender resulta do que o aluno faz e pensa | Respostas digitadas, previsões antes de ver o resultado e pedido de justificativa após erros |

Princípios derivados:

1. **Tentar antes de ver.** O jogador sempre responde antes de receber qualquer informação.
2. **Errar é dado.** O erro entra no modelo do jogador e volta na revisão espaçada.
3. **Mistura por padrão.** Blocos por matéria existem, mas ficam como opção, não como padrão.
4. **Feedback explicativo.** Depois de um erro, uma explicação curta com a regra por trás da resposta.

## Escopo e roadmap

O escopo inclui todos os jogos discutidos. O núcleo (perfil, motor adaptativo e quatro jogos) vem primeiro; o restante entra por fases sobre a mesma base.

| Jogo | Matéria | Fonte do conteúdo | Fase |
| --- | --- | --- | --- |
| Termo (PT) | Português | Lista de palavras de 5 letras | 1 |
| Flagle (bandeira) | Geografia | Dataset de países e bandeiras SVG | 1 |
| País pelo contorno | Geografia | TopoJSON do Natural Earth | 1 |
| Quiz adaptativo | Geografia, matemática, química | Dataset, Wikidata e geradores | 1 |
| Clique no mapa | Geografia | TopoJSON | 2 |
| Maior ou menor | Geografia, química, astronomia e biologia | Dataset de países, tabela periódica e Solar System OpenData | 2 |
| Elementle | Química | Tabela periódica | 2 |
| Nerdle (equações) | Matemática | Gerador próprio | 2 |
| Contra o relógio | Matemática | Gerador próprio | 2 |
| Linha do tempo | História e ciências | Wikidata, com curadoria | 2 |
| Termo EN | Inglês | Lista de palavras em inglês | 3 |
| Tempos verbais | Inglês | Gerador de frases e regras próprias | 3 |
| Vocabulário EN-PT | Inglês | Listas de frequência e tradução em cache | 3 |
| Modo diário e treino | Todas | Semente por data | 4 |
| Quiz de história | História | Wikidata, Wikipédia e Open Trivia DB traduzido | 2 |
| Que século foi? | História | Lista curada e Wikidata | 2 |
| Quiz de ciências gerais | Ciências gerais | Open Trivia DB traduzido, Wikidata e geradores | 2 |
| Astrodle (corpo do Sistema Solar) | Astronomia | Solar System OpenData | 2 |
| Classifique o ser vivo | Biologia | GBIF e Wikidata | 2 |
| Bits e bases | Computação | Gerador próprio | 5 |
| Porta lógica | Computação | Simulador próprio de circuitos | 5 |
| Qual é o resultado? | Computação | Modelos de código e gerador próprio | 5 |
| Quiz de arquitetura e backend | Computação | Geradores e lista curada | 5 |
| Conexões | Todas | Wikidata e listas curadas | 5 |

Fora do escopo por enquanto: versão mobile, multiplayer e ranking online. A arquitetura deixa esses pontos abertos.

*Diagram: Cada fase só começa quando a anterior cumpre seu critério de saída (roadmap · 5 fases com critério de saída)*

As fases têm tamanho parecido e não têm datas fixas: o prazo real depende do ritmo de desenvolvimento no Claude Code.

## Arquitetura e stack

O app roda como um processo desktop que abre uma interface web e conversa com um backend próprio por HTTP local. O mesmo backend pode ser hospedado depois, sem reescrever o front.

*Diagram: Só o backend fala com as fontes externas e com o banco (arquitetura · interface, backend, banco e fontes externas)*

A interface só chama o backend. Só o backend lê as fontes externas, traduz e grava no banco.

| Camada | Escolha | Motivo |
| --- | --- | --- |
| Casca desktop | Electron | Ecossistema maduro e fácil de iniciar o backend junto. Tauri é a alternativa mais leve |
| Front | React, Vite e TypeScript | Componentes reutilizáveis para cada minijogo |
| Estilo e animação | Tailwind, Framer Motion e canvas-confetti | Transições suaves e microinterações |
| Mapas | d3-geo e topojson-client | Renderiza contornos e permite clique no país |
| Backend | Python com FastAPI | Casa com o estudo de Python do Arthur e tem bom suporte a dados |
| Banco | SQLite com SQLAlchemy e Alembic | Zero configuração no desktop e migração simples para PostgreSQL |
| Tarefas em segundo plano | APScheduler | Sincroniza dados, traduz e pré-gera perguntas |
| Testes | Pytest e Vitest | Motor adaptativo e geradores precisam de testes sólidos |

Decisões de arquitetura:

- **Provedores de conteúdo isolados.** Cada fonte (dataset de países, Wikidata, gerador de matemática) implementa a mesma interface e devolve itens no mesmo formato. Trocar uma fonte não afeta os jogos.
- **Tudo passa por cache.** Nenhuma tela chama uma API externa direto. O backend busca, normaliza, traduz uma vez e guarda no banco.
- **Offline por padrão.** Datasets entram no pacote do app. APIs online apenas complementam.
- **Motor adaptativo no backend.** O front pede "próximo item" e envia o resultado. A lógica de Elo e revisão fica em um lugar só, testável.

## Fontes de dados

O conteúdo vem em três camadas, da mais barata e confiável para a mais cara: dados locais e geradores de código, bases abertas com tradução em cache e, só se for preciso, geração por IA.

| Fonte | Uso no app | Licença e limites | Camada |
| --- | --- | --- | --- |
| [mledoze/countries](https://github.com/mledoze/countries) (npm `world-countries`) | Países, capitais, bandeiras SVG, nomes em português (`translations.por`) | ODbL, exige atribuição. Vai embutido no app | 1 |
| [world-atlas](https://github.com/topojson/world-atlas) e [visionscarto-world-atlas](https://github.com/visionscarto/world-atlas) | Contornos dos países em TopoJSON, desenhados com d3-geo | Natural Earth (domínio público). A versão visionscarto corrige problemas de topologia | 1 |
| [Wikidata SPARQL](https://query.wikidata.org/) | Perguntas de geografia com rótulos em português (rios, capitais, população) | Dados abertos. Enviar User-Agent identificável e guardar tudo em cache | 2 |
| [PubChem, tabela periódica](https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON) | Elementos, massa, grupo, período | Sem chave; limite de 5 requisições por segundo. Baixar uma vez e guardar | 2 |
| [Open Trivia DB](https://opentdb.com/api_config.php) | Perguntas gerais de mais categorias | Gratuita, sem chave, licença CC BY-SA 4.0. Apenas em inglês, com pouco mais de 4.000 perguntas | 2 |
| Geradores próprios | Matemática, tempos verbais, equações do Nerdle | Código do projeto, sem limite | 1 |
| Listas de palavras | Termo em português e em inglês | Listas do [Dicio](https://www.dicio.com.br/palavras-com-cinco-letras) mostram palavras raras: verificar a licença e filtrar por frequência | 1 |
| [DeepL API Free](https://www.deepl.com/pro-api) | Traduz perguntas do Open Trivia uma única vez | 500.000 caracteres por mês na camada gratuita | 2 |
| [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate) | Alternativa de tradução, hospedada pelo próprio app | Código aberto e sem cota quando hospedado em máquina própria. A API pública exige chave para uso em produção | 2 |
| API do Claude | Gera perguntas e explicações que nenhuma fonte cobre | Pago por uso. Custos na seção final | 3 |
| Wikipédia (API REST de resumos) | Resumos em português para a explicação após a resposta, em história, biologia e astronomia | Texto sob CC BY-SA. Há limites de uso por usuário: enviar User-Agent identificável e guardar tudo em cache | 2 |
| GBIF (Species API) | Taxonomia e nomes populares de espécies, para Classifique o ser vivo e o quiz de biologia | API pública e gratuita. Nomes populares existem sobretudo no nível de espécie e nem sempre em português: complementar com Wikidata | 2 |
| Solar System OpenData | Planetas, luas e planetas-anões: dimensões, massa, gravidade e temperatura, para o Astrodle | API sob CC BY 4.0. A documentação cita chave gratuita por e-mail: confirmar antes de usar | 2 |

Regras de uso das fontes:

1. Um provedor por fonte, todos com a mesma interface (`fetch`, `normalize`, `to_items`).
2. Resposta externa vira item no banco. O jogo lê só do banco.
3. Cada item guarda `source`, `license` e `fetched_at`, para exibir atribuição e saber o que está velho.
4. Item traduzido por máquina recebe a marca `machine_translated` e entra com dificuldade provisória até acumular respostas.
5. Falha de rede nunca quebra um jogo: o app usa o que já está em cache.

Os limites acima vêm da documentação e de páginas de terceiros encontradas na pesquisa. Confirmar licença e cota de cada fonte antes de publicar o app para outras pessoas.

## Dificuldade adaptativa

O motor combina três peças: um rating Elo por matéria, um alvo de acerto de cerca de 70% e uma fila de revisão espaçada. Ele roda no backend e responde a uma pergunta só: qual é o próximo item?

### Rating Elo por matéria

Cada jogador tem um rating por matéria (geografia, matemática, química, inglês, português, história, ciências gerais e computação) e cada item tem o seu. A chance esperada de acerto e a atualização após a resposta são:

```latex
E = \frac{1}{1 + 10^{(R_{item} - R_{jogador})/400}}

R_{jogador} \leftarrow R_{jogador} + K\,(S - E)

R_{item} \leftarrow R_{item} - K_{item}\,(S - E)
```

`S` vale 1 para acerto e 0 para erro. Jogos com tentativas, como o Termo, usam valores parciais: acertar na 2ª tentativa vale mais do que na 6ª. Para mirar 70% de acerto, o motor sorteia itens com rating em torno de 147 pontos abaixo do rating do jogador, com um pouco de variação para não ficar previsível.

| Parâmetro | Valor inicial | Observação |
| --- | --- | --- |
| Rating inicial do jogador | 1000 por matéria | Sobe rápido nas primeiras respostas |
| K do jogador | 40 nas primeiras 30 respostas, depois 24 e 16 | Calibra rápido e estabiliza |
| K do item | 8 | O item se ajusta devagar ao conjunto de jogadores |
| Rating inicial de item | Fácil 1000, médio 1300, difícil 1600 | Geradores usam 800 + 150 × nível |
| Alvo de acerto | 70% | Configurável entre 60% e 80% |

Os valores são um ponto de partida e devem ser ajustados com dados reais de uso.

### Revisão espaçada

Todo item que o jogador viu entra numa fila com cinco caixas, no estilo Leitner. Acerto avança o item para a caixa seguinte; erro o faz recuar duas caixas, no mínimo para a primeira. Acertar nunca tira o item da fila, só aumenta o intervalo.

| Caixa | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Intervalo até a próxima revisão | 1 dia | 3 dias | 7 dias | 16 dias | 35 dias |

### Composição de cada sessão

1. **Revisões vencidas:** cerca de 30% da sessão, escolhidas pelas caixas.
2. **Itens novos no alvo de 70%:** cerca de 55%.
3. **Desafios:** cerca de 15%, com rating 150 a 250 pontos acima do jogador.
4. **Mistura:** as matérias se alternam na mesma sessão por padrão, e o jogador pode fixar uma só matéria.

### Regras de comportamento

- Sem dicas por padrão. Quando houver dica, ela reduz `S` em vez de ser grátis.
- Três erros seguidos baixam o alvo por alguns itens, para evitar frustração.
- Cinco acertos seguidos elevam o alvo, para a dificuldade escalar com o tempo.
- Toda resposta guarda `item_id`, resultado, tempo, rating antes e depois, para a análise do perfil.

## Explicação e recursos de estudo

Depois de cada resposta, o app explica. Quem erra vê a resposta certa, o porquê e um botão "Aprender conteúdo" com um resumo curto do tema. Os recursos abaixo completam o ciclo de tentar, receber feedback e tentar de novo.

| Recurso | Fase |
| --- | --- |
| Explicação curta após a resposta | 1 |
| Aprender conteúdo | 2 |
| Calibração de confiança | 2 |
| Caderno de erros | 2 |
| Prova-surpresa semanal | 4 |
| Importar apostilas | 5 |

### Explicação após a resposta

A tela de resultado segue sempre a mesma ordem:

1. **Resultado:** o que o jogador respondeu e qual é a resposta correta.
2. **Por quê:** de uma a três frases com a causa, e não só a repetição da resposta.
3. **Aprender conteúdo:** botão que abre o cartão do tema.
4. **Retomada:** o item errado volta de 3 a 5 perguntas depois, para o jogador recuperar a resposta da memória logo após o feedback. Reler a explicação não substitui tentar de novo.

O acerto também mostra o porquê, em tamanho menor, com o botão recolhido.

| Matéria | O "por quê" mostra | Aprender conteúdo mostra |
| --- | --- | --- |
| História | Por que o fato ocorreu naquele período, o contexto e a data correta | Resumo curto, linha do tempo do tema e eventos relacionados |
| Geografia | Onde fica, com destaque no mapa, e o que difere dos países confundidos | Mapa com destaque, dados básicos e vizinhos |
| Matemática | Resolução passo a passo guardada pelo gerador | A regra ou o conceito por trás, com um exemplo resolvido |
| Química | O cálculo ou a regra aplicada, com unidades | Resumo do conceito e o elemento destacado na tabela periódica |
| Ciências gerais | O mecanismo ou a regularidade que explica a resposta | Resumo, hierarquia taxonômica ou comparação entre corpos do Sistema Solar |
| Inglês | A regra do tempo verbal, com a linha do tempo da frase | Resumo do tempo verbal e exemplos |
| Computação | Passo a passo da conta ou da execução | Resumo do conceito e um diagrama quando houver |

### Aprender conteúdo

Um cartão curto, aberto sobre a tela de resultado. Ele só aparece depois da tentativa, não dá XP e não conta como revisão: o item continua na fila para ser recuperado depois.

- **Resumo:** de 4 a 6 linhas, direto ao ponto.
- **Linha do tempo:** aparece quando o tema é temporal, como um evento histórico ou uma descoberta científica, com o fato em destaque entre os vizinhos no tempo.
- **Visual da matéria:** mapa, tabela periódica, hierarquia de seres vivos ou diagrama, conforme o tema.
- **Conecta com:** três temas relacionados.
- **Fonte e ação:** link para a fonte e o botão "Praticar este tema", que põe na fila itens relacionados.

O conteúdo vem em camadas:

1. O campo `explanation` e os dados estruturados do próprio item, vindos do gerador ou da curadoria.
2. O resumo da Wikipédia em português e as datas do Wikidata, guardados em cache.
3. Opcional, em lote: o Haiku reescreve o resumo do cartão **a partir do texto da fonte recuperada**, sem acrescentar fatos. O cartão guarda `generated_by` e o link da fonte.

Vários itens podem apontar para o mesmo cartão (`learn_card_id`). Sem fonte confiável, o cartão não é criado e o jogador vê só a explicação curta.

### Calibração de confiança

- **Mecânica:** antes de confirmar, o jogador escolhe "chuto", "acho" ou "tenho certeza". Aparece em quizzes, matemática, história e computação, e não em jogos de letras ou de mapa, onde a escolha não faz sentido.
- **Rating:** a confiança não altera o Elo. É um dado à parte, guardado em `attempt.confidence`.
- **Perfil:** um gráfico mostra o acerto real em cada nível de confiança, para o jogador ver onde acha que sabe e não sabe.
- **Erro com certeza:** sobe na fila de revisão e abre o Aprender conteúdo já expandido.
- **Configuração:** pode ser desligada.

### Caderno de erros

- **Entrada:** cada erro vira uma nota com a pergunta, a resposta dada, a correta e a explicação.
- **Reescrita:** na revisão, antes de ver a explicação, o jogador escreve em uma ou duas frases por que a resposta certa é aquela. Depois compara lado a lado e se autoavalia: sim, parcial ou não. Não há correção automática.
- **Dominada:** a nota sai da lista de pendências após 2 acertos seguidos, em dias diferentes, com o item na caixa 3 ou acima. O item continua na revisão espaçada.
- **Filtros:** por matéria, por tipo de erro e por erros de alta confiança.

### Prova-surpresa semanal

- **Montagem:** uma vez por semana, 20 itens vistos há pelo menos 3 dias, misturando matérias. Sem feedback até o final e com tempo opcional.
- **Resultado:** compara a retenção real com a esperada pelo motor e com o desempenho nas sessões normais. A diferença mostra o quanto o desempenho do dia a dia superestima o que ficou na memória.
- **Depois:** os erros vão para o caderno e voltam para a caixa 1.

### Importar apostilas

1. O jogador escolhe um PDF, texto ou Markdown e a matéria, existente ou nova, como "Minhas apostilas".
2. O backend extrai o texto e divide em seções.
3. O Claude (Haiku, em lote) gera perguntas por seção, em múltipla escolha, resposta digitada e verdadeiro ou falso, cada uma com o trecho exato da apostila que a sustenta.
4. Validação automática: a pergunta só passa se o trecho citado existe de fato no texto.
5. O jogador revisa a lista e aprova, edita ou descarta cada pergunta.
6. As aprovadas entram na fila com rating inicial provisório de 1300, e o Aprender conteúdo mostra o trecho original.

O texto da apostila é enviado à API do Claude, e o app avisa isso antes de cada importação. Os arquivos ficam no computador do jogador. Estimativa minha de custo, para uma apostila de 40 páginas (cerca de 30 mil tokens de entrada) e 100 perguntas (cerca de 20 mil de saída): uns US$ 0,013 no Haiku 5.5 e uns US$ 0,26 no Sonnet 5.5.

## Jogos de geografia e linha do tempo

Todos seguem o mesmo contrato: o motor entrega um item com rating, o jogo devolve `S` entre 0 e 1, e uma explicação curta aparece depois da resposta.

### Flagle (bandeira)

- **Mecânica:** a bandeira aparece coberta por blocos. Cada erro revela mais blocos, até 6 tentativas. O jogador digita o país, com autocompletar em português.
- **Dificuldade:** o rating do país depende do reconhecimento da bandeira. Em níveis altos, entram bandeiras parecidas e menos blocos por tentativa.
- **Aprendizado:** ao final, mostra capital, continente e bandeiras semelhantes, para agrupar padrões (chunking).
- **Fonte:** `world-countries`, com SVG das bandeiras.

### País pelo contorno

- **Mecânica:** a silhueta do país aparece. A cada chute errado, o app mostra a distância até o país certo e uma seta de direção animada.
- **Cálculo:** distância entre centroides com `d3.geoDistance` e direção pelo azimute inicial.
- **Dificuldade:** países grandes e de forma marcante são fáceis; ilhas e microestados, difíceis. No nível alto, a silhueta aparece girada.
- **Fonte:** TopoJSON do Natural Earth.

### Clique no mapa

- **Mecânica:** o app mostra o nome de um país e o jogador clica onde ele fica.
- **Pontuação:** `S` cai com a distância do clique até o país. Acerto exato vale 1.
- **Dificuldade:** começa em um continente, com fronteiras desenhadas, e evolui até o mundo inteiro, sem rótulos e sem fronteiras.

### Quiz de geografia

- **Tipos de pergunta:** capital de um país, país de uma capital, bandeira e país, continente, vizinhos, população e rios.
- **Formato:** múltipla escolha nos níveis iniciais, com opções erradas da mesma região para exigir discriminação. Resposta digitada nos níveis altos.
- **Fonte:** dataset de países e consultas ao Wikidata guardadas em cache.

### Maior ou menor

- **Mecânica:** dois itens aparecem e o jogador diz qual tem o maior valor: população ou área de países; massa atômica ou ponto de fusão de elementos.
- **Dificuldade:** quanto mais próximos os dois valores, maior o rating da pergunta.
- **Variante:** depois de acertar, o jogador estima a ordem de grandeza, para treinar escala.

### Linha do tempo

- **Mecânica:** de 4 a 6 cartas de eventos históricos, descobertas e invenções científicas para ordenar por data, arrastando.
- **Pontuação:** `S` é a fração de pares de cartas na ordem certa.
- **Dificuldade:** mais cartas e datas mais próximas aumentam o rating.
- **Fonte:** lista curada em arquivo no projeto, ampliada com consultas ao Wikidata.

## Jogos de matemática e química

Matemática não usa API: um gerador cria questões infinitas e o rating de cada nível é conhecido de antemão. O backend valida respostas com SymPy, o que aceita formas equivalentes (por exemplo, `2/4` e `1/2`).

### Níveis do gerador de matemática

| Nível | Rating | Conteúdo | Exemplo |
| --- | --- | --- | --- |
| 1 | 950 | Soma e subtração com 2 dígitos | 47 + 38 |
| 2 | 1100 | Multiplicação e tabuada | 12 × 7 |
| 3 | 1250 | Divisão e frações | 3/4 + 1/6 |
| 4 | 1400 | Porcentagem e proporção | 15% de 240 |
| 5 | 1550 | Equações do 1º grau | 3x − 7 = 11 |
| 6 | 1700 | Potências, raízes e equações do 2º grau | x² − 5x + 6 = 0 |
| 7 | 1850 | Funções, logaritmos e trigonometria | log₂ 32 |
| 8 | 2000 | Sistemas lineares e matrizes | 2x + y = 7 e x − y = 2 |
| 9 | 2150 | Derivadas | d/dx (x³ sen x) |
| 10 | 2300 | Integrais e séries | ∫ x eˣ dx |

### Contra o relógio

- **Mecânica:** 60 segundos de cálculo mental, com a dificuldade subindo a cada acerto. Resposta digitada.
- **Pontuação:** `S` considera acerto e tempo. O rating de matemática só muda por acerto e erro, e o tempo vira métrica separada de fluência.

### Nerdle (equações)

- **Mecânica:** adivinhar uma conta de 8 símbolos, como `12+35=47`, em 6 tentativas. As cores seguem o mesmo código do Termo.
- **Gerador:** monta equações válidas por força bruta e exige que o lado esquerdo resulte exatamente no lado direito.
- **Dificuldade:** mais símbolos de multiplicação e divisão e menos pistas repetidas elevam o rating.

### Elementle (elemento químico)

- **Mecânica:** adivinhar o elemento em 6 tentativas. Cada chute mostra se o número atômico, a massa, o grupo e o período do segredo são maiores, menores ou iguais.
- **Aprendizado:** o jogador percebe a lógica da tabela periódica (blocos de elementos) em vez de decorar símbolos.
- **Fonte:** tabela periódica do PubChem, em cache.
- **Dificuldade:** elementos conhecidos primeiro; raros e sintéticos nos níveis altos.

### Quiz de química

| Tipo | Exemplo de pergunta | Nível inicial |
| --- | --- | --- |
| Símbolo e nome | Qual elemento tem símbolo Na? | 1000 |
| Grupo e período | Em que grupo está o cloro? | 1300 |
| Massa molar | Qual a massa molar do CO₂? | 1500 |
| Mol e número de Avogadro | Quantos mols há em 36 g de água? | 1600 |
| Balanceamento | Balancear H₂ + O₂ → H₂O | 1700 |
| Configuração eletrônica e número de oxidação | Distribuição do Fe³⁺ | 1900 |

Os tipos com cálculo são gerados por código, com massas atômicas da tabela do PubChem. As respostas numéricas aceitam uma tolerância pequena de arredondamento.

## Jogos de história e ciências gerais

Duas matérias entram no mesmo motor: **História** e **Ciências gerais** (biologia, astronomia e áreas próximas). Cada uma tem rating próprio no perfil, cor própria e usa o mesmo contrato de item e a mesma revisão espaçada. Todos os jogos abaixo entram na Fase 2.

### Quiz de história

- **Tipos de pergunta:** em que ano ou século, quem foi, o que aconteceu, o que veio antes e causa e consequência. Nos níveis altos, a resposta é digitada.
- **Dificuldade:** temas muito conhecidos primeiro; depois eventos e pessoas de menor visibilidade. Os níveis altos pedem contexto e relação entre fatos, não só datas.
- **Rating inicial (sugestão):** estimado pela notoriedade do tema, como o número de idiomas em que o item existe no Wikidata, e recalibrado pelas respostas reais.
- **Cuidado editorial:** só entram itens com fato e data bem estabelecidos. Temas contestados ficam de fora ou aparecem atribuídos a uma fonte. Cada item guarda fonte e data de coleta, e o quiz não cobre eventos atuais.

### Que século foi?

- **Mecânica:** aparece um evento e o jogador arrasta um marcador numa régua do tempo até o século ou a década que acha certo.
- **Pontuação:** `S` cai com a distância entre o chute e a data real.
- **Dificuldade:** a tolerância diminui: primeiro século, depois meio século, depois década.
- **Aprendizado:** o jogador monta uma linha do tempo mental por eras, que serve de estrutura para encaixar fatos novos.

### Linha do tempo (ampliada)

O jogo já descrito na seção de geografia passa a aceitar cartas de história e de ciências, em baralhos separados ou misturados. A mistura é o padrão.

### Quiz de ciências gerais

- **Áreas:** biologia (célula, genética, ecologia, evolução), astronomia (Sistema Solar, estrelas, galáxias) e noções de física e Terra.
- **Formato:** múltipla escolha nos níveis iniciais e resposta digitada nos altos. A explicação vem depois, com um resumo da Wikipédia em português.
- **Fonte:** Open Trivia DB traduzido, Wikidata e geradores. Perguntas geradas por IA em lote entram só quando nenhuma fonte cobre o tema, com validação.

### Astrodle (corpo do Sistema Solar)

- **Mecânica:** adivinhar um planeta, planeta-anão ou lua em 6 tentativas. Cada chute mostra se raio, massa, gravidade e distância ao Sol do segredo são maiores, menores ou iguais.
- **Dificuldade:** planetas primeiro; luas e planetas-anões depois.
- **Aprendizado:** ordem de grandeza e padrões, como a diferença entre planetas rochosos e gasosos.
- **Fonte:** Solar System OpenData, guardado em cache.

### Classifique o ser vivo

- **Mecânica:** aparece o nome popular de um animal ou planta e o jogador o encaixa na hierarquia, escolhendo em cada nível: reino, filo, classe, ordem e família.
- **Dificuldade:** o nível taxonômico exigido vai ficando mais fino e os organismos, menos familiares.
- **Aprendizado:** a hierarquia funciona como um conjunto de blocos de memória (chunks) que organiza o que o jogador já sabe.
- **Fonte:** GBIF para taxonomia e nomes populares, com Wikidata para nomes em português quando o GBIF não tiver.

### Maior ou menor (novas categorias)

O jogo passa a comparar propriedades de planetas (massa, raio e gravidade) e de seres vivos (massa e tempo de vida, quando houver dado confiável). A dificuldade continua sendo a proximidade entre os dois valores.

### Fontes novas

- [Wikipédia, API REST de páginas](https://www.mediawiki.org/wiki/API:REST_API/Pages)
- [GBIF, referência da API](https://techdocs.gbif.org/en/openapi/)
- [Solar System OpenData](https://api.le-systeme-solaire.net/en/)

## Jogos de computação e engenharia

Computação é uma matéria nova, com rating próprio e cor lima. Os jogos entram na Fase 5, usam geradores por código, sem API, e o Aprender conteúdo usa resumos da Wikipédia.

### Bits e bases

- **Mecânica:** converter um número entre decimal, binário e hexadecimal, com resposta digitada.
- **Dificuldade:** de 8 para 16 e 32 bits, depois números negativos em complemento de dois, overflow e operações bit a bit (AND, OR, XOR e deslocamento).
- **Validação:** comparação exata, feita pelo backend.
- **Explicação:** a conversão passo a passo, por divisões sucessivas ou por potências de 2.

### Porta lógica

- **Mecânica:** dada uma tabela-verdade, o jogador monta o circuito arrastando portas AND, OR, NOT, XOR, NAND e NOR e ligando os fios.
- **Pontuação:** o app simula o circuito e `S` é a fração das linhas da tabela que saíram certas.
- **Dificuldade:** de 2 entradas até meio somador, somador completo e multiplexador.
- **Explicação:** a tabela-verdade de cada porta e a expressão booleana do circuito.

### Qual é o resultado?

- **Mecânica:** aparece um trecho curto de código, em pseudocódigo ou Python, e o jogador digita o que ele imprime. A previsão vem antes de ver a execução.
- **Gerador:** modelos próprios de trechos (laços, índices, condições e recursão simples), executados pelo backend para obter a resposta. O app nunca executa código escrito pelo jogador.
- **Dificuldade:** cresce com o número de variáveis e de passos.
- **Explicação:** uma tabela de rastreio com o valor de cada variável a cada passo.

### Quiz de arquitetura e backend

- **Temas:** hierarquia de memória e cache, pipeline, conjunto de instruções, complexidade de algoritmos (notação Big O), HTTP e códigos de status, SQL e índices.
- **Cálculos por gerador.** Um exemplo é o tempo médio de acesso à memória:

```latex
AMAT = t_{acerto} + m \cdot t_{penalidade}
```

Com tempo de acerto de 1 ns, taxa de falha `m` de 5% e penalidade de 100 ns, o tempo médio é de 6 ns.

- **Formato:** múltipla escolha e resposta digitada.
- **Conteúdo:** uma lista inicial curada em arquivo no projeto, ampliada pelo próprio jogador conforme estuda.
- **Rating:** os geradores seguem a escala da matemática, 800 + 150 × nível.

## Conexões

Jogo de agrupar que serve a qualquer matéria. Entra na Fase 5.

- **Mecânica:** 16 itens na tela, formando 4 grupos de 4 com uma regra em comum. O jogador seleciona 4 itens e confirma. São permitidos 4 erros.
- **Conteúdo:** países por continente ou bloco, elementos por família, planetas por tipo, tempos verbais por ideia, eventos por século e portas lógicas por tipo.
- **Dificuldade:** grupos com intrusos que parecem caber em dois lugares, e regras que exigem raciocínio em vez de reconhecimento direto.
- **Pontuação:** `S` é a fração de grupos achados, com um pequeno desconto por tentativa errada.
- **Aprendizado:** o jogo treina agrupamento (chunks). No final, mostra a regra de cada grupo e oferece o Aprender conteúdo sobre ela.
- **Fonte:** listas curadas e classes do Wikidata ("instância de"). O gerador confere que cada item pertence a um único grupo.

## Módulo de inglês

O módulo tem três frentes: Termo em inglês, vocabulário com repetição espaçada e um trilho de tempos verbais. Os tempos verbais são ensinados por uma ideia visual única, a linha do tempo, em vez de tabelas de regras.

### A linha do tempo verbal

Toda frase é desenhada sobre uma linha com três regiões: passado, agora e futuro. O mesmo vocabulário visual aparece em todos os jogos do trilho, para o jogador internalizar o padrão:

- **Ponto:** ação completa, como no simple.
- **Barra:** ação em andamento, como no continuous.
- **Seta ligando dois momentos:** ligação entre um momento e outro, como no perfect.

| Nível | Tempo | Ideia visual | Exemplo |
| --- | --- | --- | --- |
| 1 | Present simple | Vários pontos repetidos | She works every day. |
| 2 | Present continuous | Barra em volta do agora | She is working now. |
| 3 | Past simple | Um ponto fechado no passado | She worked yesterday. |
| 4 | Futuro (will e going to) | Ponto à frente do agora | She will work tomorrow. |
| 5 | Present perfect | Seta do passado até o agora | She has worked here since 2019. |
| 6 | Past continuous | Barra em volta de um ponto do passado | She was working when I called. |
| 7 | Past perfect | Dois pontos no passado, um antes do outro | She had worked before I arrived. |
| 8 | Future perfect | Seta até um ponto no futuro | She will have finished by Friday. |
| 9 | Condicionais | Um "se" que liga duas linhas | If it rains, we stay home. |
| 10 | Voz passiva e discurso indireto | Quem faz a ação muda de lugar | The report was written by Ana. |

### Jogos do trilho

1. **Onde na linha?** Aparece uma frase e o jogador arrasta o ponto, a barra ou a seta para o lugar certo da linha. O app mostra se o desenho bate com o tempo usado.
2. **Qual frase combina?** Aparece um desenho na linha e o jogador digita a frase no tempo correto, com o verbo dado no infinitivo. O jogador produz a resposta, não só reconhece.
3. **Complete a frase.** Lacuna com sinais de tempo variados (`yesterday`, `since 2019`, `right now`, `by the time`). O gerador mistura tempos na mesma sessão, o que evita decorar "palavra-pista igual a tempo".
4. **Detetive de erros.** Uma frase com um tempo errado para o contexto. O jogador aponta o erro e escreve a correção.
5. **Transforme.** Converter uma frase para negativa ou interrogativa no mesmo tempo.

### Gerador de frases

- **Insumos:** lista dos verbos mais frequentes (regulares e irregulares), sujeitos, objetos, marcadores de tempo e modelos de frase por tempo.
- **Conjugador próprio:** tabela de verbos irregulares e regras de forma, com validação por regra. Contrações são aceitas (`isn't`, `she's`).
- **Rating do item:** nasce do nível do tempo, da irregularidade do verbo e do tamanho da frase.
- **Sem IA para corrigir:** a correção é determinística. Isso evita erro de gabarito e custo por resposta.
- **Feedback em português,** curto e ligado à linha: "Há `since 2019`: a ação começou no passado e continua até agora, então usa-se present perfect."

### Termo EN

- **Mecânica:** igual ao Termo em português, com palavras de 5 letras em inglês.
- **Listas:** respostas vindas de palavras comuns, e uma lista maior de palavras aceitas como chute.
- **Aprendizado:** ao fim, mostra a tradução em português, uma definição curta e uma frase de exemplo. A palavra entra na fila de revisão espaçada de vocabulário.
- **Dificuldade:** pela frequência da palavra e pela quantidade de letras repetidas.

### Vocabulário EN-PT

- **Direções:** do inglês para o português e o contrário, sempre com resposta digitada nos níveis altos.
- **Tradução:** DeepL Free ou LibreTranslate, uma única vez por palavra, guardada no banco com a marca `machine_translated`. O jogador pode marcar uma tradução como errada e o item sai de circulação até revisão.
- **Fonte das palavras:** listas de frequência de inglês, ordenadas das mais comuns para as mais raras.

## Perfil e gamificação

O perfil mostra onde o Arthur está forte e onde deve treinar. A gamificação premia o hábito e a revisão, não o volume de partidas.

| Elemento | Como funciona |
| --- | --- |
| Painel "Hoje" | Mostra quantas revisões estão vencidas e sugere a sessão do dia, já misturando matérias |
| Radar de matérias | Gráfico animado com o rating de cada matéria |
| Pontos fracos | As matérias e os tipos de item com menor taxa de acerto nas últimas semanas |
| XP e nível global | XP maior para revisões e itens no alvo de 70%. Partidas repetidas em itens fáceis rendem pouco |
| Sequência (streak) | Dias seguidos com pelo menos uma sessão curta. Um "dia de descanso" por semana não quebra a sequência |
| Conquistas | Marcos como "10 países de ilhas acertados", "Present perfect dominado" e "30 dias de revisão" |
| Histórico | Lista de sessões com matéria, acerto e variação de rating |
| Estatísticas | Curva de rating por matéria, calendário de prática e itens que mais erra |
| Perfil editável | Nome, avatar e meta diária de minutos |

Regras de design da gamificação:

- O XP nunca aparece antes da resposta, para não influenciar a tentativa.
- A tela de resultado mostra primeiro o que aprendeu e depois a recompensa.
- Nenhuma mecânica pune faltar um dia além de zerar a sequência, e nada bloqueia conteúdo.

## Design system e animações

A identidade é um tema escuro com superfícies de vidro, brilho discreto e movimento em toda interação. O movimento tem função: confirma a ação, guia o olhar e dá feedback do resultado.

### Cores

| Token | Valor | Uso |
| --- | --- | --- |
| `bg` | #0B0E14 | Fundo do app |
| `surface` | #121826 | Cartões e painéis |
| `elevated` | #1A2233 | Modais e itens em foco |
| `border` | branco a 8% | Contornos de vidro |
| `text` | #E8ECF5 | Texto principal |
| `text-muted` | #9AA4B8 | Texto de apoio |
| `accent` | #7C5CFF | Ação principal e foco |
| `correct` | #2FBF71 | Letra certa, acerto |
| `present` | #F2B134 | Letra no lugar errado, quase certo |
| `absent` | #3A4256 | Letra ausente |
| `wrong` | #F0566A | Erro |

Cada matéria tem uma cor de destaque para identificar o jogo e as barras do perfil: geografia em azul-turquesa (#22C7C0), matemática em violeta (#9B7BFF), química em verde (#5BD67A), inglês em âmbar (#FFB547), português em rosa (#FF7AA8), história em terracota (#E0875A), ciências gerais em azul (#5AA2FF) e computação em lima (#C5E04A). Todo texto mantém contraste mínimo de 4,5:1 sobre o fundo.

### Tipografia e espaçamento

- **Títulos:** Space Grotesk. **Texto:** Inter. **Equações e código:** JetBrains Mono.
- **Escala:** 12, 14, 16, 20, 28 e 40 px.
- **Espaçamento:** múltiplos de 4 px. **Raios:** 12 px em cartões e 999 px em botões pílula.

### Movimento

| Token | Valor | Uso |
| --- | --- | --- |
| `fast` | 120 ms | Hover, press e foco |
| `base` | 220 ms | Troca de estado e tooltips |
| `slow` | 420 ms | Entrada de telas e revelações |
| `ease-out` | cubic-bezier(0.22, 1, 0.36, 1) | Padrão para entradas |
| `spring` | rigidez 260, amortecimento 24 | Arrastar, cartas e elementos que "pousam" |

### Efeitos por momento

- **Hub:** fundo em degradê lento e animado, cartões dos jogos que inclinam ao passar o mouse, e transição em que o cartão clicado cresce até virar a tela do jogo (`layoutId` do Framer Motion).
- **Termo e jogos de letras:** giro das casas ao revelar, com atraso em cascata; tremida curta quando a palavra é inválida.
- **Mapas:** o país escolhido se destaca com brilho e a câmera dá zoom até ele; a seta de direção gira até o ponto certo.
- **Acerto:** confete e contagem animada do XP. **Erro:** pulso vermelho discreto e a explicação entrando por baixo.
- **Perfil:** o gráfico radar e as barras crescem a partir do valor anterior para o novo rating.
- **Carregamento:** esqueletos com brilho em vez de roda girando.

### Regras

1. Animar só `transform` e `opacity`, para manter 60 quadros por segundo no Electron.
2. Respeitar `prefers-reduced-motion`, trocando movimento por fade simples.
3. Nenhuma animação bloqueia a próxima ação por mais de 400 ms.
4. Teclado completo em todos os jogos: Enter confirma, Esc volta e setas navegam.
5. Sons opcionais e desligados por padrão.

## Modelo de dados e endpoints

O banco já nasce com `player_id` em cada tabela, mesmo com um único jogador. Isso permite hospedar o backend depois sem refazer o esquema.

### Tabelas

| Tabela | Campos principais |
| --- | --- |
| `player` | `id`, `name`, `avatar`, `daily_goal_min`, `created_at` |
| `player_rating` | `player_id`, `subject`, `rating`, `answers_count`, `updated_at` |
| `item` | `id`, `game_type`, `subject`, `payload` (JSON), `answer` (JSON), `rating`, `answers_count`, `source`, `license`, `lang`, `machine_translated`, `active`, `fetched_at` |
| `session` | `id`, `player_id`, `mode` (misto, matéria, diário), `started_at`, `ended_at` |
| `attempt` | `id`, `player_id`, `item_id`, `session_id`, `score` (0 a 1), `time_ms`, `rating_before`, `rating_after`, `created_at` |
| `review_state` | `player_id`, `item_id`, `box` (1 a 5), `due_at`, `last_result` |
| `achievement` e `player_achievement` | Código, descrição e data de desbloqueio |
| `daily_streak` | `player_id`, `date`, `minutes`, `rest_day` |
| `translation_cache` | `source_text`, `source_lang`, `target_lang`, `translated`, `engine`, `created_at` |
| `sync_job` | `provider`, `status`, `last_run_at`, `error` |
| item (campos novos) | learn\_card\_id, explanation (explicação curta mostrada após a resposta) |
| attempt (campo novo) | confidence (chuto, acho ou certeza) |
| learn\_card | id, topic, summary, timeline (JSON), source\_url, lang, generated\_by, fetched\_at |
| error\_note | player\_id, item\_id, attempt\_id, own\_explanation, self\_check (sim, parcial, não), mastered |
| weekly\_exam | id, player\_id, taken\_at, item\_ids, score, expected\_score |
| import\_doc | id, title, subject, status, pages, created\_at |

### Endpoints

| Rota | Uso |
| --- | --- |
| `POST /sessions` | Inicia uma sessão (modo e matéria opcional) |
| `GET /sessions/{id}/next` | Devolve o próximo item, escolhido pelo motor |
| `POST /attempts` | Registra o resultado, atualiza Elo e caixa de revisão, devolve a explicação |
| `GET /reviews/due` | Revisões vencidas, por matéria |
| `GET /daily/{date}` | Desafio diário, igual para a mesma data |
| `GET /profile` | Perfil, ratings, XP e sequência |
| `GET /profile/stats` | Séries para os gráficos do perfil |
| `POST /items/{id}/report` | Marca um item como errado ou mal traduzido |
| `GET /content/status` | Estado das fontes e do cache |
| `POST /content/sync` | Força a sincronização de um provedor |
| GET /items/{id}/learn | Devolve o cartão de Aprender conteúdo do item |
| GET /errors | Lista o caderno de erros |
| POST /errors/{id}/note | Salva a explicação do jogador e a autoavaliação |
| GET /exams/weekly | Monta ou devolve a prova-surpresa da semana |
| POST /imports | Envia uma apostila e inicia a geração de perguntas |
| GET /imports/{id} | Estado da importação e perguntas para aprovar |

### Contrato de um item

O jogo recebe `{ id, game_type, subject, rating, payload }` e devolve `{ item_id, score, time_ms, answer_given }`. A resposta correta nunca viaja junto com o item até depois da tentativa, para evitar trapaça por inspeção.

## Custo de IA, tradução e riscos

Usar a API do Claude para gerar perguntas custa centavos por mil perguntas, desde que a geração rode em lote, uma vez, e o resultado fique guardado no banco. A API é cobrada à parte da assinatura do Claude, com chave própria no Console.

### Preços por milhão de tokens

| Modelo | Entrada | Saída | Em lote (Batch API) |
| --- | --- | --- | --- |
| Claude Haiku 5.5 (prompts até 100 mil tokens) | US$ 0,10 | US$ 0,50 | US$ 0,05 e US$ 0,25 |
| Claude Sonnet 5.5 | US$ 2 | US$ 10 | US$ 1 e US$ 5 |
| Claude Opus 5.5 | US$ 4 | US$ 20 | metade dos valores |

Fontes: [página de preços da Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) e as reportagens [Mixed](https://mixed-news.com/en/?p=35955) e [Morph](https://www.morphllm.com/anthropic-claude-api-pricing), de outubro e novembro de 2026. Conferir a página oficial antes de contratar. O tokenizador do Haiku 5.5 gera cerca de 30% mais tokens para o mesmo texto do que o do Haiku 4.5.

### Estimativas para o app

Cálculo meu, com tamanhos assumidos: gerar uma pergunta usa cerca de 300 tokens de entrada e 200 de saída; uma explicação de erro usa cerca de 400 de entrada e 150 de saída.

| Cenário | Haiku 5.5 | Sonnet 5.5 |
| --- | --- | --- |
| Gerar 1.000 perguntas | US$ 0,13 | US$ 2,60 |
| Gerar 1.000 perguntas em lote | US$ 0,07 | US$ 1,30 |
| 1.000 explicações de erro sob demanda | US$ 0,12 | US$ 2,30 |

Para uso pessoal, o custo mensal fica em poucos dólares, mesmo no Sonnet. Mesmo assim, defina um limite de gasto mensal no Console.

### Recomendação

1. **Camada 1 antes de IA.** Matemática, tempos verbais, bandeiras e mapas não precisam de modelo.
2. **IA em lote, nunca durante o jogo.** Um job gera perguntas de temas que nenhuma fonte cobre, valida e salva.
3. **Haiku 5.5 como padrão,** com Sonnet para temas em que a qualidade factual pesa mais.
4. **Validação antes de entrar na fila:** checagem de formato, cruzamento com datasets quando possível e rating provisório até haver respostas reais.
5. **A chave da API fica só no backend,** nunca no front.

### Tradução

O Open Trivia DB tem mais de 4.000 perguntas. A 250 caracteres por pergunta com respostas, a base inteira soma cerca de 1 milhão de caracteres (estimativa minha), ou seja, cerca de dois meses na camada gratuita de 500.000 caracteres do DeepL. Como cada item é traduzido uma única vez e guardado, o custo recorrente é zero. O LibreTranslate hospedado em casa elimina até essa cota, com qualidade menor.

### Riscos e mitigações

| Risco | Mitigação |
| --- | --- |
| Pergunta gerada por IA com erro factual | Validação cruzada, botão de reportar e rating provisório |
| Tradução automática ruim | Marca `machine_translated`, denúncia pelo jogador e revisão |
| API muda limite, cota ou formato | Cache em banco e datasets embutidos no app |
| Licenças com atribuição ou compartilhamento igual (ODbL, CC BY-SA) | Tela "Sobre" com créditos e checagem antes de distribuir o app |
| Elo mal calibrado | Registrar cada tentativa, simular o motor em testes e ajustar `K` com dados reais |
| Lista de palavras com termos obscuros | Filtrar respostas por frequência e manter uma lista de chutes aceitos maior |
| Escopo grande demais | Fases com critério de saída e MVP enxuto |
