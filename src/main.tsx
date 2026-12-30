import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/instrument-sans/wght.css'
import './design/tokens.css'
import './design/base.css'
import { App } from './app/App'
import { WardrobeProvider } from './app/WardrobeProvider'
import { localStore } from './data/localStore'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WardrobeProvider store={localStore}>
      <App />
    </WardrobeProvider>
  </StrictMode>,
)
