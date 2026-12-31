import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './index.css'
import { startSending } from './tracking/sender.ts'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

startSending()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
