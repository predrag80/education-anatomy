import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sofia-sans/wght.css'
import '@fontsource-variable/sofia-sans/wght-italic.css'
import '@fontsource-variable/sofia-sans-condensed/wght.css'
import './index.css'
import App from './App'
import { Granica, NestoNijeURedu } from './delovi/Granica'

createRoot(document.getElementById('root')!).render(<StrictMode><Granica umesto={<NestoNijeURedu />}><App /></Granica></StrictMode>)
