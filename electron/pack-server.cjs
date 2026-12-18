// Empacota o servidor Python (PyInstaller) e põe as telas compiladas ao lado, para o instalador.
const { spawnSync } = require('node:child_process')
const { cpSync, rmSync } = require('node:fs')
const { join } = require('node:path')

const root = join(__dirname, '..')
const backend = join(root, 'backend')
const out = join(root, 'build', 'server')
const run = spawnSync(
  join(backend, '.venv', 'Scripts', 'python.exe'),
  ['-m', 'PyInstaller', '--noconfirm', '--clean', '--noconsole', '--name', 'sinapse-server',
   '--distpath', out, '--workpath', join(root, 'build', 'work'), '--specpath', join(root, 'build'),
   '--add-data', `${join(backend, 'app', 'data')};app/data`, '--add-data', `${join(backend, 'alembic')};alembic`,
   '--add-data', `${join(backend, 'alembic.ini')};.`, '--collect-submodules', 'uvicorn', '--collect-submodules', 'app',
   'server.py'],
  { cwd: backend, stdio: 'inherit' },
)
if (run.status !== 0) process.exit(run.status ?? 1)
// site.py procura as telas em <servidor>/frontend/dist.
const dist = join(out, 'sinapse-server', 'frontend', 'dist')
rmSync(dist, { recursive: true, force: true })
cpSync(join(root, 'frontend', 'dist'), dist, { recursive: true })
