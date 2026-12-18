// Gera backend/app/data/elements.json a partir do PubChem e do Wikidata (nomes e notoriedade).
// Uso: node backend/scripts/build_elements.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const get = async (url) => {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'SinapseDataBuilder/0.1 (script offline de uso unico)',
    },
  })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return response.json()
}

const query = `SELECT ?n ?br ?pt ?links WHERE {
  ?e wdt:P31 wd:Q11344; wdt:P1086 ?n; wikibase:sitelinks ?links.
  OPTIONAL { ?e rdfs:label ?br FILTER(LANG(?br) = "pt-br") }
  OPTIONAL { ?e rdfs:label ?pt FILTER(LANG(?pt) = "pt") }
}`
const wikidata = await get(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`)
const names = new Map(wikidata.results.bindings.map((row) => [row.n.value, row]))

const { Table } = await get('https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON')
const column = (name) => Table.Columns.Column.indexOf(name)
const elements = Table.Row.map(({ Cell }) => {
  const number = Cell[column('AtomicNumber')]
  const { br, pt, links } = names.get(number)
  const configuration = Cell[column('ElectronConfiguration')]
  return {
    number: Number(number),
    symbol: Cell[column('Symbol')],
    names: [...new Set([br?.value, pt?.value].filter(Boolean))],
    // O PubChem arredonda o lítio para 7,0; o valor convencional da IUPAC é 6,94.
    mass: number === '3' ? 6.94 : Number(Cell[column('AtomicWeight')]),
    melting: Number(Cell[column('MeltingPoint')]) || null, // em kelvin
    configuration: /predicted|calculated/.test(configuration) ? null : configuration,
    links: Number(links.value),
  }
})
writeFileSync(
  join(import.meta.dirname, '..', 'app', 'data', 'elements.json'),
  `[\n${elements.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`,
)
console.log(`${elements.length} elementos`)
