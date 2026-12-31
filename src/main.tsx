import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/instrument-sans/wght.css'
import './design/tokens.css'
import './design/base.css'
import { registerServiceWorker } from './app/install'
import { NoticeProvider } from './app/notices'
import { Root } from './app/Root'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NoticeProvider>
      <Root />
    </NoticeProvider>
  </StrictMode>,
)
registerServiceWorker()
