const { app, BrowserWindow, dialog, shell } = require('electron')
const { spawn, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')

// npm start: a API serve as telas já compiladas, sem Vite (bem mais rápido num HD).
// Instalado (pacote do electron-builder): sempre o modo pronto, com o servidor empacotado.
const READY = app.isPackaged || process.argv.includes('--pronto')
const BACKEND_URL = `http://127.0.0.1:8765${READY ? '/api' : ''}/health`
const FRONTEND_URL = READY ? 'http://127.0.0.1:8765/' : 'http://127.0.0.1:5173'
// A primeira abertura lê milhares de arquivos: num HD passa fácil de 30 s.
const START_TIMEOUT_MS = 180_000
// A logo do app (a mesma do cabeçalho): as ligações se desenham e um sinal corre entre os nós.
const OPENING = `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><title>Sinapse</title><style>
body{margin:0;height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;background:radial-gradient(circle at 50% 45%,#2a2112,#0e0d0b 60%);color:#f3ead8;font:italic 600 17px Georgia,serif;overflow:hidden}
svg{width:132px;overflow:visible;filter:drop-shadow(0 0 18px #e9b44c88)}
.l{fill:none;stroke:#e9b44c;stroke-width:3;stroke-linecap:round;stroke-dasharray:100;animation:draw 2.4s ease-in-out infinite}
.n{fill:#0e0d0b;stroke:#e9b44c;stroke-width:3;transform-box:fill-box;transform-origin:center;animation:fire 2.4s ease-in-out infinite}
.s{fill:#fff;filter:drop-shadow(0 0 4px #ffe2a8);offset-path:path('M12 12L36 36L36 12L12 12L12 36L36 36');animation:run 2.4s linear infinite}
p{margin:0;color:#9aa4b8;letter-spacing:.04em}p:after{content:'';animation:dots 1.2s steps(4) infinite}
@keyframes draw{0%{stroke-dashoffset:100}45%,70%{stroke-dashoffset:0}100%{stroke-dashoffset:-100}}
@keyframes fire{0%,100%{transform:scale(1);fill:#0e0d0b}15%{transform:scale(1.35);fill:#e9b44c}35%{transform:scale(1)}}
@keyframes run{to{offset-distance:100%}}
@keyframes dots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.l{stroke-dasharray:none}}
</style><svg viewBox="0 0 48 48" role="img" aria-label="Sinapse">
<path class="l" pathLength="100" d="M12 12h24v24H12z"/><path class="l" pathLength="100" d="M12 12l24 24" style="animation-delay:.3s"/>
<circle class="n" cx="12" cy="12" r="6"/><circle class="n" cx="36" cy="12" r="6" style="animation-delay:.6s"/>
<circle class="n" cx="36" cy="36" r="6" style="animation-delay:1.2s"/><circle class="n" cx="12" cy="36" r="6" style="animation-delay:1.8s"/>
<circle class="s" r="2.2"/></svg><p role="status">Abrindo o Sinapse</p>`)}`

const children = []
let quitting = false

function fail(message) {
  if (quitting) return
  quitting = true
  dialog.showErrorBox('Sinapse não abriu', message)
  app.quit()
}

function start(name, command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit', windowsHide: true })
  child.on('error', (error) => fail(`${name}: ${error.message}. Rode "npm run setup".`))
  child.on('exit', (code) => fail(`${name} parou (código ${code}). Veja o erro no terminal.`))
  children.push(child)
}

async function waitFor(url) {
  const deadline = Date.now() + START_TIMEOUT_MS
  while (!quitting) {
    try {
      if ((await fetch(url)).ok) return
    } catch {}
    if (Date.now() > deadline) throw new Error(`${url} não respondeu a tempo.`)
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

// O Chromium guarda cache aqui: separado do banco, que fica em %APPDATA%/Sinapse.
app.setPath('userData', path.join(app.getPath('appData'), 'Sinapse', 'electron'))

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows()
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })

  app.on('window-all-closed', () => app.quit())

  app.on('will-quit', () => {
    quitting = true
    // No Windows, o python do venv cria um filho: /T encerra a árvore toda.
    for (const { pid } of children) {
      if (pid) spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'])
    }
  })

  app.whenReady().then(async () => {
    const backend = path.join(ROOT, 'backend')
    const frontend = path.join(ROOT, 'frontend')
    const python = path.join(backend, '.venv', 'Scripts', 'python.exe')
    // shortcut: só desenvolvimento, servir o build e embutir o Python quando houver instalador
    if (READY && !app.isPackaged && !fs.existsSync(path.join(frontend, 'dist', 'index.html'))) return fail('Telas não compiladas. Rode "npm run build" e depois "npm start".')
    if (app.isPackaged) {
      const server = path.join(process.resourcesPath, 'server')
      start('Backend', path.join(server, 'sinapse-server.exe'), [], server)
    } else start('Backend', python, ['-m', 'uvicorn', READY ? 'app.site:site' : 'app.main:app', '--port', '8765'], backend)
    if (!READY) start('Front', 'node', [path.join('node_modules', 'vite', 'bin', 'vite.js')], frontend)
    try {
      const window = new BrowserWindow({
        width: 1280,
        height: 840,
        minWidth: 380,
        minHeight: 560,
        backgroundColor: '#0e0d0b',
        icon: path.join(__dirname, 'brand', 'icon.png'),
        autoHideMenuBar: true,
        // Sem a barra cinza do Windows: o app desenha a sua, e os três botões ficam por cima, nas cores do app.
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: '#0e0d0b', symbolColor: '#a99f8b', height: 36 },
      })
      // Link de fonte abre no navegador do usuário, nunca dentro do app.
      window.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('https://')) shell.openExternal(url)
        return { action: 'deny' }
      })
      // Fechar no meio da carga faz o loadURL rejeitar: é saída normal, não erro.
      window.on('close', () => (quitting = true))
      await window.loadURL(OPENING)
      await Promise.all([waitFor(BACKEND_URL), waitFor(FRONTEND_URL)])
      if (quitting) return
      await window.loadURL(FRONTEND_URL)
    } catch (error) {
      fail(error.message)
    }
  })
} else {
  app.quit()
}
