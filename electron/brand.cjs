// Gera as imagens do instalador (ícone, faixa lateral e cabeçalho), nas cores do app.
// Uso: npx electron electron/brand.cjs
const { app, BrowserWindow } = require('electron')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')

const out = join(__dirname, 'brand')
const LOGO = `<svg viewBox="0 0 48 48"><g fill="none" stroke="#e9b44c" stroke-width="3" stroke-linecap="round"><path d="M12 12h24v24H12z"/><path d="M12 12l24 24"/></g>
<g fill="#0e0d0b" stroke="#e9b44c" stroke-width="3"><circle cx="12" cy="12" r="6"/><circle cx="36" cy="12" r="6"/><circle cx="36" cy="36" r="6"/><circle cx="12" cy="36" r="6" fill="#e9b44c"/></g></svg>`
const BASE = `*{margin:0;box-sizing:border-box}body{overflow:hidden;font-family:Georgia,serif;color:#f3ead8;
background:radial-gradient(circle at 30% 20%,#3a2c12,#0e0d0b 70%)}`
const PAGES = {
  icon: [256, 256, `<body style="background:transparent"><div style="width:256px;height:256px;border-radius:56px;display:grid;place-items:center;
    background:radial-gradient(circle at 35% 25%,#3a2c12,#0e0d0b 75%);box-shadow:inset 0 0 0 6px #e9b44c55">
    <div style="width:170px;filter:drop-shadow(0 0 14px #e9b44caa)">${LOGO}</div></div>`],
  sidebar: [164, 314, `<body style="padding:26px 18px;display:flex;flex-direction:column;justify-content:space-between;height:314px">
    <div style="width:64px;filter:drop-shadow(0 0 10px #e9b44c99)">${LOGO}</div>
    <div><div style="font:italic 600 30px Georgia;color:#e9b44c">Sinapse</div>
    <div style="font:13px Segoe UI;color:#a99f8b;margin-top:6px;line-height:1.4">Minijogos que se adaptam a você.</div>
    <div style="height:2px;width:60px;margin-top:14px;background:linear-gradient(90deg,#e9b44c,transparent)"></div></div>`],
  header: [150, 57, `<body style="display:flex;align-items:center;gap:8px;padding-left:10px;height:57px;background:linear-gradient(90deg,#0e0d0b,#2a2112)">
    <div style="width:30px">${LOGO}</div><div style="font:italic 600 19px Georgia;color:#e9b44c">Sinapse</div>`],
}

/** BMP de 24 bits, de baixo para cima, como o NSIS pede. */
function bmp({ width, height, data }) {
  const row = Math.ceil((width * 3) / 4) * 4
  const file = Buffer.alloc(54 + row * height)
  file.write('BM'); file.writeUInt32LE(file.length, 2); file.writeUInt32LE(54, 10)
  file.writeUInt32LE(40, 14); file.writeInt32LE(width, 18); file.writeInt32LE(height, 22)
  file.writeUInt16LE(1, 26); file.writeUInt16LE(24, 28); file.writeUInt32LE(row * height, 34)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4, to = 54 + (height - 1 - y) * row + x * 3
      file[to] = data[from]; file[to + 1] = data[from + 1]; file[to + 2] = data[from + 2] // já vem em BGRA
    }
  return file
}

/** ICO com um PNG de 256 px dentro (o Windows aceita desde o Vista). */
function ico(png) {
  const head = Buffer.alloc(22)
  head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4)
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18)
  return Buffer.concat([head, png])
}

app.on("window-all-closed", () => {}) // fechar uma janela não encerra: ainda há imagens a gerar
process.on("unhandledRejection", (e) => { console.error("ERRO", e); app.quit() })
app.whenReady().then(async () => {
  for (const [name, [width, height, html]] of Object.entries(PAGES)) {
    const window = new BrowserWindow({ width, height, show: false, frame: false, transparent: name === 'icon', useContentSize: true, webPreferences: { offscreen: true } })
    // Arquivo em vez de data: URL, que falhava a partir da segunda janela.
    const page = join(require('node:os').tmpdir(), `sinapse-${name}.html`)
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${BASE}</style>${html}`)
    await window.loadFile(page)
    await new Promise((resolve) => setTimeout(resolve, 400))
    const image = (await window.capturePage()).resize({ width, height })
    if (name === 'icon') {
      writeFileSync(join(out, 'icon.png'), image.toPNG())
      writeFileSync(join(out, 'icon.ico'), ico(image.toPNG()))
    } else {
      writeFileSync(join(out, `${name}.bmp`), bmp({ width, height, data: image.toBitmap() }))
      writeFileSync(join(out, `${name}.png`), image.toPNG()) // só para conferir
    }
    window.destroy()
  }
  app.quit()
})
