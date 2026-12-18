// Gera backend/app/data a partir de world-countries, world-atlas, CLDR (Intl) e Wikidata.
// Uso, na raiz do projeto:
//   npm install --no-save world-countries world-atlas d3-geo topojson-client
//   node backend/scripts/build_countries.mjs
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoDistance, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'

const require = createRequire(import.meta.url)
const source = dirname(require.resolve('world-countries/package.json'))
const target = join(import.meta.dirname, '..', 'app', 'data')

// Capital contestada, dupla ou em mudança: o país não entra nas perguntas de capital.
const UNCLEAR_CAPITAL = ['BOL', 'GNQ', 'ISR', 'LKA', 'SWZ', 'YEM', 'ZAF']
const NAMES = { COD: 'República Democrática do Congo', MMR: 'Mianmar' }

const query = `
SELECT ?country ?iso ?links ?population ?capitalPt ?capitalBr ?capitalEn WHERE {
  # O código NLD está no Reino dos Países Baixos, pouco conhecido: inclui também o país (Q55).
  { ?country wdt:P298 ?iso } UNION { BIND(wd:Q55 AS ?country) BIND("NLD" AS ?iso) }
  ?country wikibase:sitelinks ?links; p:P36 ?statement.
  ?statement ps:P36 ?capital; a wikibase:BestRank.
  FILTER NOT EXISTS { ?statement pq:P582 ?end }
  FILTER NOT EXISTS { ?country wdt:P576 ?dissolved }
  OPTIONAL { ?country wdt:P1082 ?population }
  OPTIONAL { ?capital rdfs:label ?capitalPt FILTER(LANG(?capitalPt) = "pt") }
  OPTIONAL { ?capital rdfs:label ?capitalBr FILTER(LANG(?capitalBr) = "pt-br") }
  OPTIONAL { ?capital rdfs:label ?capitalEn FILTER(LANG(?capitalEn) = "en") }
}`
const response = await fetch('https://query.wikidata.org/sparql', {
  method: 'POST',
  headers: {
    Accept: 'application/sparql-results+json',
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'SinapseCountryBuilder/0.1 (script offline de uso unico)',
  },
  body: new URLSearchParams({ query }),
})
if (!response.ok) throw new Error(`Wikidata: HTTP ${response.status}`)

const wikidata = new Map()
for (const row of (await response.json()).results.bindings) {
  const links = Number(row.links.value)
  const known = wikidata.get(row.iso.value)
  // O mesmo código aparece no reino e no país (Dinamarca, Países Baixos): vale o mais conhecido.
  if (known && known.links > links) continue
  const entry = known?.links === links ? known : { links, capitals: [], population: 0 }
  const population = Number(row.population?.value ?? 0)
  // Duas populações preferidas no Wikidata repetem a linha da mesma capital.
  entry.population = Math.max(entry.population, population)
  if (entry.capitals.some(({ en }) => en === row.capitalEn?.value)) continue
  entry.capitals.push({
    en: row.capitalEn?.value,
    names: [row.capitalBr?.value, row.capitalPt?.value].filter(Boolean),
  })
  wikidata.set(row.iso.value, entry)
}

const brazilian = new Intl.DisplayNames(['pt-BR'], { type: 'region' })
const countries = JSON.parse(readFileSync(join(source, 'dist', 'countries.json'), 'utf8'))
  .filter((c) => c.unMember || c.cca3 === 'VAT')
  .map((c) => {
    const { links, capitals, population } = wikidata.get(c.cca3)
    const [capital] =
      capitals.length === 1 ? capitals : capitals.filter(({ en }) => en === c.capital[0])
    if (!capital && !UNCLEAR_CAPITAL.includes(c.cca3)) throw new Error(`${c.cca3}: sem capital`)
    const name = NAMES[c.cca3] ?? brazilian.of(c.cca2)
    return {
      code: c.cca3,
      names: [...new Set([name, c.translations.por.common])],
      capitals: UNCLEAR_CAPITAL.includes(c.cca3)
        ? []
        : [...new Set([...capital.names, c.capital[0]])],
      region: c.region,
      subregion: c.subregion,
      borders: c.borders,
      latlng: c.latlng,
      area: c.area,
      population,
      links,
    }
  })
  .sort((a, b) => a.code.localeCompare(b.code))

writeFileSync(
  join(target, 'countries.json'),
  `[\n${countries.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`,
)
mkdirSync(join(target, 'flags'), { recursive: true })
for (const { code } of countries)
  copyFileSync(
    join(source, 'data', `${code.toLowerCase()}.svg`),
    join(target, 'flags', `${code}.svg`),
  )

// --- Contornos ---
const EARTH_KM = 6371
const atlas = (file) => {
  const topology = require(`world-atlas/${file}`)
  return feature(topology, topology.objects.countries).features
}
const detailed = atlas('countries-10m.json')
const light = atlas('countries-50m.json')
const numeric = new Map(require('world-countries').map((c) => [c.cca3, c.ccn3]))

/** Tira territórios distantes (Guiana Francesa, Açores), que encolheriam a silhueta. */
function mainland({ geometry }) {
  const parts = (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
    .map((coordinates) => ({ type: 'Polygon', coordinates }))
    .map((polygon) => ({ polygon, area: geoArea(polygon), center: geoCentroid(polygon) }))
    .sort((a, b) => b.area - a.area)
  const [main] = parts
  const kept = parts.filter(({ area, center }) => {
    const distance = geoDistance(center, main.center)
    if (distance * EARTH_KM > 5000) return false
    return area > main.area * 0.1 || distance < 2 * Math.sqrt(main.area)
  })
  return { type: 'MultiPolygon', coordinates: kept.map(({ polygon }) => polygon.coordinates) }
}

rmSync(join(target, 'shapes'), { recursive: true, force: true })
mkdirSync(join(target, 'shapes'))
const invisible = []
for (const { code, area } of countries) {
  const [country] = (area < 100_000 ? detailed : light)
    .filter((f) => f.id === numeric.get(code))
    .sort((a, b) => geoArea(b) - geoArea(a))
  if (!country) throw new Error(`${code}: sem contorno`)
  const shape = mainland(country)
  const [lng, lat] = geoCentroid(shape)
  const projection = geoAzimuthalEqualArea()
    .rotate([-lng, -lat])
    .fitExtent([[10, 10], [490, 490]], shape)
  const path = geoPath(projection).digits(1)
  // Arquipélagos de ilhas minúsculas: sobrariam só pontos na tela.
  if (!(path.area(shape) > 0.01 * 500 * 500)) {
    invisible.push(code)
    continue
  }
  writeFileSync(
    join(target, 'shapes', `${code}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><path fill="#e8ecf5" d="${path(shape)}"/></svg>\n`,
  )
}
console.log(`${countries.length} países; sem contorno jogável: ${invisible.join(', ')}`)
