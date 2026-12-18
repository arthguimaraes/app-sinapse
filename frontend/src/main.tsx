import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// No app instalado (Electron), a barra de título é do próprio app.
const inApp = navigator.userAgent.includes('Electron')
document.documentElement.classList.toggle('in-app', inApp)

createRoot(document.getElementById('root')!).render(<App />)
