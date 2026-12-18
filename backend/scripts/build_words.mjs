// Gera backend/app/data/words.json: respostas e palpites aceitos no Termo, Dueto e Quarteto.
// Uso, na raiz do projeto:
//   npm install --no-save nspell dictionary-pt
//   node backend/scripts/build_words.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import dictionary from 'dictionary-pt'
import nspell from 'nspell'

const MAX_ICF = 13.2 // ICF alto = palavra rara
// Sobras conferidas à mão: sobrenomes, estrangeirismos, grafias antigas ou de Portugal.
const EXCLUDED = new Set(
  `abreu aedes anglo angra apart babel bangu betão buggy cairo carte celta clean close coach cover
  cuido cusco dante derby drink drive dunga facto fezes front gnome green grill guaçu ibero jeová
  jóias jumbo laura light loiça logar luzia match milão mixer moura multi nobel novel nunes paper
  póvoa prime recta rolim rouge round seios short silva souto staff stand still strip swing tesão
  tesla timer trans tróia weber`.split(/\s+/),
)
const SOURCE = 'https://raw.githubusercontent.com/fserb/pt-br/master'
const lines = async (file) => {
  const response = await fetch(`${SOURCE}/${encodeURI(file)}`)
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
  return (await response.text()).split('\n').map((line) => line.trim())
}
const plain = (word) => word.normalize('NFD').replace(/\p{M}/gu, '')
const playable = (word) => /^[a-z]{5}$/.test(plain(word))

const lexicon = (await lines('lexico')).filter(playable)
const conjugated = (await lines('conjugações')).filter(playable)
const offensive = new Set((await lines('listas/negativas')).map(plain))
const icf = new Map(
  (await lines('icf')).map((line) => line.split(',')).map(([word, value]) => [word, Number(value)]),
)
const rarity = (word) => icf.get(word) ?? Infinity

// O dicionário ortográfico só filtra: separa plurais válidos de nomes próprios e estrangeirismos.
// Raízes longas não geram palavras de 5 letras, e o nspell não suporta o dicionário inteiro.
const entries = dictionary.dic.toString('utf8').split('\n').map((line) => line.trim())
const root = (entry) => entry.split(/[/\s]/)[0]
const short = entries.slice(1).filter((entry) => root(entry).length <= 6)
const spell = nspell({ aff: dictionary.aff, dic: [short.length, ...short].join('\n') })
const plurals = [...icf.keys()].filter((word) => playable(word) && spell.correct(word))

// Palpite é digitado sem acento; entre "terço" e "terco", vale a forma mais comum.
const guesses = {}
for (const word of [...lexicon, ...conjugated, ...plurals]) {
  const key = plain(word)
  if (!(key in guesses) || rarity(word) < rarity(guesses[key])) guesses[key] = word
}

// Nomes próprios ficam fora das respostas, mesmo quando também são palavras comuns.
const query = `SELECT DISTINCT ?label WHERE {
  VALUES ?kind { wd:Q12308941 wd:Q11879590 wd:Q3409032 }
  ?name wdt:P31 ?kind; rdfs:label ?label.
  FILTER(LANG(?label) = "pt" && STRLEN(?label) = 5)
}`
const response = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
  headers: {
    Accept: 'application/sparql-results+json',
    'User-Agent': 'SinapseDataBuilder/0.1 (script offline de uso unico)',
  },
})
if (!response.ok) throw new Error(`Wikidata: HTTP ${response.status}`)
const people = (await response.json()).results.bindings.map(({ label }) => label.value)
const places = [
  ...(await lines('listas/municipios-br')),
  ...(await lines('listas/paises')),
  ...(await lines('listas/estados-br')),
]
const proper = new Set([...people, ...places].map((name) => plain(name.toLowerCase())))

const answers = [...new Set(lexicon)]
  .filter((word) => guesses[plain(word)] === word && rarity(word) <= MAX_ICF)
  .filter((word) => !proper.has(plain(word)) && !EXCLUDED.has(word) && !offensive.has(plain(word)))
  .sort((a, b) => rarity(a) - rarity(b))

const target = join(import.meta.dirname, '..', 'app', 'data', 'words.json')
const sorted = Object.fromEntries(Object.entries(guesses).sort())
writeFileSync(target, `${JSON.stringify({ answers, guesses: sorted })}\n`)
console.log(`${answers.length} respostas, ${Object.keys(sorted).length} palpites aceitos`)
