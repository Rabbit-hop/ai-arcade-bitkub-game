import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { MOCK } from './lib/api'
import { WalletProvider } from './web3'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {MOCK ? <App /> : <WalletProvider><App /></WalletProvider>}
  </StrictMode>,
)
