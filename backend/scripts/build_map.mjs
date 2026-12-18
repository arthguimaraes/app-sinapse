// Gera backend/app/data/map.json, o mapa-múndi do Clique no mapa, a partir de world-atlas.
// Uso, na raiz do projeto:
//   npm install --no-save world-countries world-atlas topojson-client
//   node backend/scripts/build_map.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { feature } from 'topojson-client'

const require = createRequire(import.meta.url)
const data = join(import.meta.dirname, '..', 'app', 'data')
const codes = new Set(JSON.parse(readFileSync(join(data, 'countries.json'), 'utf8')).map((c) => c.code))
const byNumber = new Map(require('world-countries').map((c) => [c.ccn3, c.cca3]))
const topology = require('world-atlas/countries-50m.json')

/** Anel em "Mx,y,x,y…Z": x é a longitude e y, a latitude com sinal trocado, como no SVG. */
function ring(points, country) {
  const kept = []
  // Rússia e Fiji passam dos 180°: sem somar a volta, o contorno cruzaria o mapa inteiro.
  const crosses = country && points.some(([lng], i) => i > 0 && Math.abs(lng - points[i - 1][0]) > 180)
  for (const [lng, lat] of points) {
    const point = `${+(crosses && lng < 0 ? lng + 360 : lng).toFixed(2)},${+(-lat).toFixed(2)}`
    if (kept.at(-1) !== point) kept.push(point)
  }
  return kept.length > 3 ? `M${kept.join(',')}Z` : ''
}

const paths = {}
for (const { id, geometry } of feature(topology, topology.objects.countries).features) {
  const code = byNumber.get(id)
  const key = codes.has(code) ? code : 'other' // Groenlândia, Antártida e territórios
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  paths[key] = (paths[key] ?? '') + polygons.flat().map((points) => ring(points, key !== 'other')).join('')
}
writeFileSync(join(data, 'map.json'), JSON.stringify(paths))
console.log(Object.keys(paths).length, 'áreas')
