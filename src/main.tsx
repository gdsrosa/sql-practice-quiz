import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { clearExpiredConsent } from './consent/consent.ts'
import './index.css'
import { startSending } from './tracking/sender.ts'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

clearExpiredConsent()
startSending()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
