// Gera o relevo (relief.jpg) e os rios (rivers.json) do Globo, em frontend/src, a partir do Natural Earth.
// Baixe e descompacte, em qualquer pasta:
//   https://naciscdn.org/naturalearth/50m/raster/SR_50M.zip
//   https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson
// Uso, na raiz do projeto (o Electron grava o JPEG):
//   npx electron backend/scripts/build_relief.cjs <SR_50M.tif> <rios.geojson>
const { app, nativeImage } = require('electron')
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const out = join(__dirname, '..', '..', 'frontend', 'src')
const [tif, geojson] = process.argv.slice(-2)
const [WIDTH, HEIGHT] = [4096, 2048]

/** shortcut: só lê o formato desta imagem (1 byte por pixel, sem compressão), trocar se a fonte mudar. */
function relief(file) {
  const tags = {}
  const start = file.readUInt32LE(4)
  for (let i = 0; i < file.readUInt16LE(start); i++) {
    const at = start + 2 + 12 * i
    tags[file.readUInt16LE(at)] = file.readUInt16LE(at + 2) === 3 ? file.readUInt16LE(at + 8) : file.readUInt32LE(at + 8)
  }
  const { 256: wide, 257: high, 258: bits, 259: compression, 273: offsets, 277: samples, 278: rows } = tags
  if (bits !== 8 || compression !== 1 || samples !== 1 || rows !== 1) throw new Error('Formato de TIFF inesperado')
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 4, 255)
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      // Média dos pixels da imagem grande que caem neste.
      let [sum, count] = [0, 0]
      for (let row = Math.floor((y * high) / HEIGHT); row < ((y + 1) * high) / HEIGHT; row++) {
        const line = file.readUInt32LE(offsets + 4 * row)
        for (let column = Math.floor((x * wide) / WIDTH); column < ((x + 1) * wide) / WIDTH; column++) {
          sum += file[line + column]
          count++
        }
      }
      pixels.fill(Math.round(sum / count), (y * WIDTH + x) * 4, (y * WIDTH + x) * 4 + 3)
    }
  return nativeImage.createFromBitmap(pixels, { width: WIDTH, height: HEIGHT }).toJPEG(82)
}

/** Um traço por importância (1 é o maior), em "Mx,y,x,y…", como em map.json. */
function rivers({ features }) {
  const ranks = {}
  for (const { properties, geometry } of features)
    for (const line of geometry.coordinates) {
      const points = line.map(([lng, lat]) => `${+lng.toFixed(1)},${+(-lat).toFixed(1)}`)
      const kept = points.filter((point, i) => point !== points[i - 1])
      if (kept.length > 1) ranks[properties.scalerank] = (ranks[properties.scalerank] ?? '') + `M${kept.join(',')}`
    }
  return ranks
}

try {
  writeFileSync(join(out, 'relief.jpg'), relief(readFileSync(tif)))
  writeFileSync(join(out, 'rivers.json'), JSON.stringify(rivers(JSON.parse(readFileSync(geojson, 'utf8')))))
  console.log('pronto')
} catch (error) {
  console.error(error)
}
app.quit()
